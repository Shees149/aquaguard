import { useState } from 'react';
import { useLive } from '../../hooks/useLive';
import { useAction } from '../../hooks/useAction';
import { getRequests, getTankers, updateRow } from '../../services/api';
import { Badge, Card, Loading, matches, Notice, PageHeader, SearchBar, Table } from '../../components/ui';
import { dateTime, label, REQUEST_STATUSES } from '../../utils/format';
import { distanceMetres } from '../../utils/riskRules';

export default function Requests() {
  const requests = useLive(() => getRequests(), ['tanker_requests']);
  const tankers = useLive(getTankers, ['tankers']);
  const { message, busy, act } = useAction();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');

  const update = async (row, changes) => {
    await act(() => updateRow('tanker_requests', row.id, changes), `${row.request_code} updated.`);
    requests.reload();
    tankers.reload();
  };

  if (requests.loading || tankers.loading) return <Loading />;
  const rows = (requests.data || []).filter((r) =>
    matches(search, r.request_code, r.delivery_address, r.owner?.full_name, r.tanker?.code) && (!filter || r.status === filter));

  // Available tankers big enough for the order, nearest first.
  const choices = (r) => (tankers.data || [])
    .filter((t) => t.status === 'available' && t.capacity_litres >= r.litres)
    .map((t) => ({ ...t, km: t.lat == null ? Infinity : distanceMetres(t, { lat: r.delivery_lat, lng: r.delivery_lng }) / 1000 }))
    .sort((a, b) => a.km - b.km);

  return (
    <>
      <PageHeader title="Tanker bookings" subtitle="Assign tankers and update delivery status." />
      <Notice kind={message.kind}>{message.text}</Notice>
      <Notice kind="error">{requests.error || tankers.error}</Notice>
      <Card>
        <SearchBar search={search} onSearch={setSearch} options={REQUEST_STATUSES} filter={filter} onFilter={setFilter} />
        <Table rows={rows} columns={[
          { title: 'Request', render: (r) => <><b>{r.request_code}</b><small>{dateTime(r.created_at)}</small></> },
          { title: 'Customer', render: (r) => <>{r.owner?.full_name}<small>{r.owner?.phone}</small></> },
          { title: 'Delivery', render: (r) => <>{r.delivery_address}<small>{r.litres.toLocaleString()} L {r.pickup_address && `· from ${r.pickup_address}`} {r.notes && `· ${r.notes}`}</small></> },
          { title: 'Tanker', render: (r) => (['requested', 'assigned'].includes(r.status) ? (
            <select value="" disabled={busy} onChange={(e) => update(r, { tanker_id: e.target.value, status: 'assigned' })}>
              <option value="">{r.tanker?.code || 'Assign…'}</option>
              {choices(r).map((t) => <option key={t.id} value={t.id}>{t.code} · {t.capacity_litres} L{t.km !== Infinity && ` · ${t.km.toFixed(1)} km`}</option>)}
            </select>
          ) : r.tanker?.code || '—') },
          { title: 'Status', render: (r) => <Badge value={r.status} /> },
          { title: 'Update', render: (r) => {
            const next = { requested: ['cancelled'], assigned: ['on_the_way', 'cancelled'], on_the_way: ['delivered', 'cancelled'] }[r.status];
            return next ? (
              <div className="actions">
                {next.map((s) => (
                  <button key={s} className={s === 'cancelled' ? 'btn btn-sm btn-danger' : 'btn btn-sm'} disabled={busy}
                    onClick={() => (s !== 'cancelled' || window.confirm('Cancel this booking?')) && update(r, { status: s })}>{label(s)}</button>
                ))}
              </div>
            ) : 'Closed';
          } },
        ]} />
      </Card>
    </>
  );
}
