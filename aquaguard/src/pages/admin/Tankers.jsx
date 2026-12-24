import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useLive } from '../../hooks/useLive';
import { useAction } from '../../hooks/useAction';
import { deleteRow, getProfiles, getTankers, insertRow, updateRow } from '../../services/api';
import LocationPicker from '../../components/LocationPicker';
import { Badge, Card, Field, Loading, matches, Modal, Notice, PageHeader, SearchBar, Table } from '../../components/ui';
import { label } from '../../utils/format';

function TankerForm({ tanker, drivers, onSave, onClose, message, busy }) {
  const start = tanker.lat != null ? { lat: tanker.lat, lng: tanker.lng } : null;
  const [point, setPoint] = useState(start);
  const onJob = ['assigned', 'on_the_way'].includes(tanker.status);

  const submit = (event) => {
    event.preventDefault();
    const f = Object.fromEntries(new FormData(event.target));
    const row = {
      code: f.code.trim().toUpperCase(), plate_no: f.plate_no.trim(), driver_name: f.driver_name.trim(),
      driver_phone: f.driver_phone.trim(), capacity_litres: Number(f.capacity), driver_id: f.driver_id || null,
    };
    if (!onJob) row.status = f.status;
    // Only overwrite the location if the admin actually moved the pin.
    if (point && point !== start) Object.assign(row, { ...point, location_source: 'manual', location_updated_at: new Date().toISOString() });
    onSave(row);
  };

  return (
    <Modal title={tanker.id ? `Edit ${tanker.code}` : 'Add tanker'} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="grid grid-2 tight">
          <Field label="Tanker ID *"><input name="code" required defaultValue={tanker.code} placeholder="TKR-006" /></Field>
          <Field label="Plate number"><input name="plate_no" defaultValue={tanker.plate_no} /></Field>
          <Field label="Driver name *"><input name="driver_name" required defaultValue={tanker.driver_name} /></Field>
          <Field label="Driver phone"><input name="driver_phone" defaultValue={tanker.driver_phone} /></Field>
          <Field label="Capacity (litres) *"><input name="capacity" type="number" min={500} required defaultValue={tanker.capacity_litres || 5000} /></Field>
          <Field label="Status">
            <select name="status" defaultValue={tanker.status || 'available'} disabled={onJob}>
              <option value="available">Available</option><option value="maintenance">Maintenance</option>
              {onJob && <option value={tanker.status}>{label(tanker.status)}</option>}
            </select>
          </Field>
        </div>
        <Field label="Driver account (for live GPS)">
          <select name="driver_id" defaultValue={tanker.driver_id || ''}>
            <option value="">Not linked</option>
            {drivers.map((d) => <option key={d.id} value={d.id}>{d.full_name || d.id}</option>)}
          </select>
        </Field>
        <LocationPicker value={point} onChange={setPoint} />
        <Notice kind={message.kind}>{message.text}</Notice>
        <button className="btn btn-block" disabled={busy}>Save tanker</button>
      </form>
    </Modal>
  );
}

export default function Tankers() {
  const tankers = useLive(getTankers, ['tankers']);
  const users = useLive(getProfiles);
  const { message, busy, act } = useAction();
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');

  const save = async (row) => {
    const ok = await act(() => (editing.id ? updateRow('tankers', editing.id, row) : insertRow('tankers', row)), 'Tanker saved.');
    if (ok) { setEditing(null); tankers.reload(); }
  };
  const remove = async (t) => {
    if (!window.confirm(`Delete ${t.code}? Past bookings will lose the tanker link.`)) return;
    await act(() => deleteRow('tankers', t.id), 'Tanker deleted.');
    tankers.reload();
  };

  if (tankers.loading) return <Loading />;
  const rows = (tankers.data || []).filter((t) => matches(search, t.code, t.driver_name, t.plate_no) && (!filter || t.status === filter));

  return (
    <>
      <PageHeader title="Manage tankers">
        <button className="btn" onClick={() => setEditing({})}><Plus size={18} />Add tanker</button>
      </PageHeader>
      {!editing && <Notice kind={message.kind}>{message.text}</Notice>}
      <Notice kind="error">{tankers.error}</Notice>
      <Card>
        <SearchBar search={search} onSearch={setSearch} options={['available', 'assigned', 'on_the_way', 'maintenance']} filter={filter} onFilter={setFilter} />
        <Table rows={rows} columns={[
          { title: 'ID', render: (t) => <><b>{t.code}</b> {t.is_demo && <Badge value="demo" />}</> },
          { title: 'Driver', render: (t) => <>{t.driver_name}<small>{t.driver_phone}</small></> },
          { title: 'Capacity', render: (t) => `${t.capacity_litres.toLocaleString()} L` },
          { title: 'Location', render: (t) => t.location_source },
          { title: 'Status', render: (t) => <Badge value={t.status} /> },
          { title: 'Actions', render: (t) => (
            <div className="actions">
              <button className="btn btn-sm" onClick={() => setEditing(t)}>Edit</button>
              <button className="btn btn-sm btn-danger" disabled={['assigned', 'on_the_way'].includes(t.status)} onClick={() => remove(t)}>Delete</button>
            </div>
          ) },
        ]} />
      </Card>
      {editing && <TankerForm tanker={editing} busy={busy} message={message} onSave={save} onClose={() => setEditing(null)}
        drivers={(users.data || []).filter((u) => u.role === 'driver' && !u.is_suspended)} />}
    </>
  );
}
