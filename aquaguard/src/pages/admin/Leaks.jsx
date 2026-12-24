import { useState } from 'react';
import { useLive } from '../../hooks/useLive';
import { useAction } from '../../hooks/useAction';
import { deleteRow, getLeaks, updateRow } from '../../services/api';
import MapView from '../../components/MapView';
import { Badge, Card, Field, Loading, matches, Modal, Notice, PageHeader, Photos, SearchBar, Table } from '../../components/ui';
import { dateTime, label, LEAK_CATEGORIES, LEAK_STATUSES } from '../../utils/format';

export default function Leaks() {
  const leaks = useLive(() => getLeaks(), ['leak_reports']);
  const { message, busy, act } = useAction();
  const [open, setOpen] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');

  if (leaks.loading) return <Loading />;
  const rows = (leaks.data || []).filter((r) =>
    matches(search, r.report_code, r.street, r.area, r.description, r.owner?.full_name) && (!filter || r.status === filter));
  const current = (leaks.data || []).find((r) => r.id === open);

  const save = async (event) => {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.target));
    const ok = await act(() => updateRow('leak_reports', current.id, { status: form.status, admin_note: form.note.trim() }), 'Complaint updated; the reporter is notified when the status changes.');
    if (ok) { setOpen(null); leaks.reload(); }
  };
  const remove = async () => {
    if (!window.confirm('Delete this complaint permanently (for spam)?')) return;
    const ok = await act(() => deleteRow('leak_reports', current.id), 'Complaint deleted.');
    if (ok) { setOpen(null); leaks.reload(); }
  };

  return (
    <>
      <PageHeader title="Leak complaints" subtitle="Review, assign and resolve." />
      {!current && <Notice kind={message.kind}>{message.text}</Notice>}
      <Notice kind="error">{leaks.error}</Notice>
      <Card>
        <SearchBar search={search} onSearch={setSearch} options={LEAK_STATUSES} filter={filter} onFilter={setFilter} />
        <Table rows={rows} columns={[
          { title: 'Report', render: (r) => <><b>{r.report_code}</b><small>{dateTime(r.created_at)}</small></> },
          { title: 'Type', render: (r) => LEAK_CATEGORIES[r.category] },
          { title: 'Where', render: (r) => <>{r.street}<small>{r.area}</small></> },
          { title: 'Reporter', render: (r) => r.owner?.full_name },
          { title: 'Status', render: (r) => <Badge value={r.status} /> },
          { title: 'Action', render: (r) => <button className="btn btn-sm" onClick={() => setOpen(r.id)}>Review</button> },
        ]} />
      </Card>
      {current && (
        <Modal title={`${current.report_code} · ${LEAK_CATEGORIES[current.category]}`} onClose={() => setOpen(null)}>
          <p>{current.description}</p>
          <p><small>{current.street}, {current.area} · {current.owner?.full_name} {current.owner?.phone}</small></p>
          <Photos paths={current.image_paths} />
          <MapView height={220} focus={current} markers={[{ id: current.id, type: 'leak', lat: current.lat, lng: current.lng }]} />
          <form onSubmit={save} key={current.id}>
            <Field label="Status">
              <select name="status" defaultValue={current.status}>{LEAK_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
            </Field>
            <Field label="Note visible to the reporter"><textarea name="note" rows={2} maxLength={500} defaultValue={current.admin_note} /></Field>
            <Notice kind={message.kind}>{message.text}</Notice>
            <div className="actions">
              <button className="btn" disabled={busy}>Save</button>
              <button type="button" className="btn btn-danger" disabled={busy} onClick={remove}>Delete</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
