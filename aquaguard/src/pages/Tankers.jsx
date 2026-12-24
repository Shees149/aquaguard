import { useState } from 'react';
import { Navigation, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLive } from '../hooks/useLive';
import { cancelRequest, createRequest, getRequests, getTankers } from '../services/api';
import MapView from '../components/MapView';
import LocationPicker from '../components/LocationPicker';
import DeliveryTracker from '../components/DeliveryTracker';
import { Badge, Card, Field, Loading, matches, Modal, Notice, PageHeader, SearchBar, Table } from '../components/ui';
import { dateTime, label, REQUEST_STATUSES } from '../utils/format';

function RequestForm({ onClose, onDone }) {
  const { user } = useAuth();
  const [point, setPoint] = useState(null);
  const [state, setState] = useState({ busy: false, error: '' });

  const submit = async (event) => {
    event.preventDefault();
    if (!point) return setState({ busy: false, error: 'Choose the delivery point on the map.' });
    const form = Object.fromEntries(new FormData(event.target));
    setState({ busy: true, error: '' });
    try {
      const saved = await createRequest({
        user_id: user.id,
        pickup_address: form.pickup.trim(),
        delivery_address: form.address.trim(),
        delivery_lat: point.lat,
        delivery_lng: point.lng,
        litres: Number(form.litres),
        notes: form.notes.trim(),
      });
      onDone(`Booking confirmed. Your request ID is ${saved.request_code}. An operator will assign a tanker.`);
    } catch (error) {
      setState({ busy: false, error: error.message });
    }
  };

  return (
    <Modal title="Request a water tanker" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Water needed">
          <select name="litres" defaultValue="5000">
            {[1000, 3000, 5000, 8000, 10000, 12000].map((n) => <option key={n} value={n}>{n.toLocaleString()} litres</option>)}
          </select>
        </Field>
        <Field label="Pickup / filling point (optional)"><input name="pickup" maxLength={200} placeholder="e.g. nearest hydrant" /></Field>
        <Field label="Delivery address *"><input name="address" required minLength={3} maxLength={300} /></Field>
        <LocationPicker value={point} onChange={setPoint} />
        <Field label="Notes"><textarea name="notes" maxLength={500} rows={2} /></Field>
        <Notice kind="error">{state.error}</Notice>
        <button className="btn btn-block" disabled={state.busy}>{state.busy ? 'Booking…' : 'Confirm booking'}</button>
      </form>
    </Modal>
  );
}

export default function Tankers() {
  const { user } = useAuth();
  const tankers = useLive(getTankers, ['tankers']);
  const requests = useLive(() => getRequests(user.id), ['tanker_requests', 'tankers'], [user.id], 15000);
  const [form, setForm] = useState(false);
  const [tracking, setTracking] = useState(null);
  const [message, setMessage] = useState({ kind: '', text: '' });
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [focus, setFocus] = useState(null);

  if (tankers.loading || requests.loading) return <Loading />;
  const list = (tankers.data || []).filter((t) => matches(search, t.code, t.driver_name) && (!filter || t.status === filter));
  const tracked = (requests.data || []).find((r) => r.id === tracking);

  const cancel = async (row) => {
    if (!window.confirm(`Cancel ${row.request_code}?`)) return;
    try {
      await cancelRequest(row.id);
      setMessage({ kind: 'success', text: 'Request cancelled.' });
      requests.reload();
    } catch (error) {
      setMessage({ kind: 'error', text: error.message });
    }
  };

  return (
    <>
      <PageHeader title="Water tankers" subtitle="Find tankers, book a delivery and follow it.">
        <button className="btn" onClick={() => setForm(true)}><Plus size={18} />Request a tanker</button>
      </PageHeader>
      <Notice kind={message.kind}>{message.text}</Notice>
      <Notice kind="error">{tankers.error || requests.error}</Notice>

      <div className="grid grid-wide">
        <Card title="Tanker locations">
          <MapView focus={focus} markers={list.map((t) => ({
            id: t.id, type: 'tanker', lat: t.lat, lng: t.lng, tone: t.status,
            popup: <><b>{t.code}</b><br />{label(t.status)} · {t.capacity_litres.toLocaleString()} L<br />{t.driver_name} {t.driver_phone}<br />Location: {t.location_source}{t.is_demo && ' · DEMO'}</>,
          }))} />
        </Card>
        <Card title="Fleet">
          <SearchBar search={search} onSearch={setSearch} options={['available', 'assigned', 'on_the_way', 'maintenance']} filter={filter} onFilter={setFilter} />
          <div className="scroll">
            {list.map((t) => (
              <button type="button" className="row" key={t.id} onClick={() => t.lat != null && setFocus({ lat: t.lat, lng: t.lng })}>
                <div>
                  <strong>{t.code} · {t.capacity_litres.toLocaleString()} L {t.is_demo && <Badge value="demo" />}</strong>
                  <small>{t.driver_name} · {t.driver_phone}</small>
                </div>
                <Badge value={t.status} />
              </button>
            ))}
            {list.length === 0 && <p className="empty">No tankers match.</p>}
          </div>
        </Card>
      </div>

      <Card title="My requests & delivery history">
        <Table empty="You have not requested a tanker yet." rows={requests.data || []} columns={[
          { title: 'Request', render: (r) => <b>{r.request_code}</b> },
          { title: 'Delivery to', render: (r) => r.delivery_address },
          { title: 'Litres', render: (r) => r.litres.toLocaleString() },
          { title: 'Tanker', render: (r) => r.tanker?.code || '—' },
          { title: 'Status', render: (r) => <Badge value={r.status} /> },
          { title: 'Requested', render: (r) => dateTime(r.created_at) },
          { title: 'Actions', render: (r) => (
            <div className="actions">
              <button className="btn btn-sm" onClick={() => setTracking(r.id)}><Navigation size={14} />Track</button>
              {['requested', 'assigned'].includes(r.status) && <button className="btn btn-sm btn-danger" onClick={() => cancel(r)}>Cancel</button>}
            </div>
          ) },
        ]} />
        <small className="muted">Statuses: {REQUEST_STATUSES.map(label).join(' → ')}</small>
      </Card>

      {form && <RequestForm onClose={() => setForm(false)} onDone={(text) => { setForm(false); setMessage({ kind: 'success', text }); requests.reload(); }} />}
      {tracked && <DeliveryTracker request={tracked} onClose={() => setTracking(null)} />}
    </>
  );
}
