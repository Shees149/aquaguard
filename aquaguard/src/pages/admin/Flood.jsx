import { useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLive } from '../../hooks/useLive';
import { useAction } from '../../hooks/useAction';
import { useFloodRisk } from '../../hooks/useFloodRisk';
import {
  deleteRow, endAlert, getAlerts, getFloodReports, insertRow, publishAssessment, sendNotification, updateRow,
} from '../../services/api';
import LocationPicker from '../../components/LocationPicker';
import { Badge, Card, Field, Loading, matches, Modal, Notice, PageHeader, Photos, SearchBar, Table } from '../../components/ui';
import { dateTime, DEPTHS } from '../../utils/format';
import { MESSAGES } from '../../utils/riskRules';

function ZoneForm({ zone, onSave, onClose, message, busy }) {
  const [point, setPoint] = useState(zone.lat != null ? { lat: zone.lat, lng: zone.lng } : null);
  const [missing, setMissing] = useState('');
  const submit = (event) => {
    event.preventDefault();
    if (!point) return setMissing('Choose the street location on the map.');
    const f = Object.fromEntries(new FormData(event.target));
    return onSave({
      name: f.name.trim(), area: f.area.trim(), radius_m: Number(f.radius),
      susceptibility: f.susceptibility, is_active: f.active === 'on', ...point,
    });
  };
  return (
    <Modal title={zone.id ? `Edit ${zone.name}` : 'Add flood-prone street'} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Street name *"><input name="name" required defaultValue={zone.name} /></Field>
        <Field label="Area"><input name="area" defaultValue={zone.area} /></Field>
        <div className="grid grid-2 tight">
          <Field label="Radius (m)"><input name="radius" type="number" min={50} max={5000} defaultValue={zone.radius_m || 500} /></Field>
          <Field label="Susceptibility">
            <select name="susceptibility" defaultValue={zone.susceptibility || 'medium'}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select>
          </Field>
        </div>
        <label className="switch"><input type="checkbox" name="active" defaultChecked={zone.is_active ?? true} />Monitor this street</label>
        <LocationPicker value={point} onChange={setPoint} />
        <Notice kind="error">{missing}</Notice>
        <Notice kind={message.kind}>{message.text}</Notice>
        <button className="btn btn-block" disabled={busy}>Save street</button>
      </form>
    </Modal>
  );
}

export default function Flood() {
  const { user } = useAuth();
  const risk = useFloodRisk();
  const alerts = useLive(getAlerts, ['flood_alerts']);
  const reports = useLive(() => getFloodReports(), [], [], 20000);
  const { message, busy, act } = useAction();
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState('');

  if (risk.loading || alerts.loading || reports.loading) return <Loading />;
  const refresh = () => { alerts.reload(); risk.zones.reload(); risk.reports.reload(); reports.reload(); };

  const publish = async () => {
    const note = risk.simulate ? 'This uses SIMULATED rain. Users will be notified with a [SIMULATED] label. Continue?' : 'Publish alerts and notify users?';
    if (!window.confirm(note)) return;
    await act(async () => {
      const issued = await publishAssessment(risk.assessed, risk.simulate, user.id);
      const rain = risk.rain;
      if (issued && rain && (rain.next6 >= 20 || rain.intensity >= 7.6)) {
        await sendNotification(null, 'rain', `${risk.simulate ? '[SIMULATED] ' : ''}Heavy rainfall warning`,
          `About ${rain.next6.toFixed(0)} mm of rain is forecast in the next 6 hours.`);
      }
      return issued;
    }, (n) => `Assessment published. ${n} new alert(s).`);
    refresh();
  };

  const manualAlert = async (event) => {
    event.preventDefault();
    const element = event.target;
    const f = Object.fromEntries(new FormData(element));
    const zone = risk.assessed.find((z) => z.id === f.zone);
    const ok = await act(async () => {
      const old = alerts.data.find((a) => a.is_active && a.zone_id === f.zone);
      if (old) await endAlert(old.id);
      await insertRow('flood_alerts', {
        zone_id: f.zone, risk_level: f.level, title: `${f.level.toUpperCase()} flood risk: ${zone.name}`,
        message: f.message.trim() || MESSAGES[f.level], source: 'admin', data_basis: 'Issued by an operator', created_by: user.id,
      });
    }, 'Alert issued.');
    if (ok) element.reset();
    refresh();
  };

  const run = async (action, text) => { await act(action, text); refresh(); };
  const saveZone = async (row) => {
    const ok = await act(() => (editing.id ? updateRow('flood_zones', editing.id, row) : insertRow('flood_zones', row)), 'Street saved.');
    if (ok) { setEditing(null); refresh(); }
  };

  const zones = (risk.zones.data || []).filter((z) => matches(search, z.name, z.area));

  return (
    <>
      <PageHeader title="Flood control" subtitle="Verify reports, assess risk and publish warnings.">
        <label className="switch"><input type="checkbox" checked={risk.simulate} onChange={(e) => risk.setSimulate(e.target.checked)} />Simulated rain</label>
        <button className="btn" disabled={busy || !risk.rain} onClick={publish}><RefreshCw size={16} />Run assessment &amp; publish</button>
      </PageHeader>
      {!risk.rain && <Notice kind="warn">Weather data is unavailable, so automatic assessment is paused.</Notice>}
      {!editing && <Notice kind={message.kind}>{message.text}</Notice>}
      <Notice kind="error">{risk.error || alerts.error || reports.error}</Notice>

      <Card title="Citizen water reports">
        <Table rows={reports.data || []} empty="No water reports yet." columns={[
          { title: 'Street', render: (r) => <>{r.street}<small>{r.area} · {r.owner?.full_name}</small></> },
          { title: 'Depth', render: (r) => <>{DEPTHS[r.water_depth]}<small>{r.description}</small></> },
          { title: 'Photo', render: (r) => <Photos paths={r.image_path ? [r.image_path] : []} /> },
          { title: 'Time', render: (r) => dateTime(r.created_at) },
          { title: 'Status', render: (r) => <Badge value={r.status} /> },
          { title: 'Actions', render: (r) => (
            <div className="actions">
              {['verified', 'rejected', 'cleared'].filter((s) => s !== r.status).map((s) => (
                <button key={s} className="btn btn-sm btn-ghost" disabled={busy} onClick={() => run(() => updateRow('flood_reports', r.id, { status: s }), 'Report updated.')}>
                  {s === 'verified' ? 'Verify' : s === 'rejected' ? 'Reject' : 'Cleared'}
                </button>
              ))}
            </div>
          ) },
        ]} />
      </Card>

      <div className="grid grid-2">
        <Card title="Active alerts">
          {alerts.data.filter((a) => a.is_active).map((a) => (
            <div className="row" key={a.id}>
              <div><strong>{a.zone?.name}</strong><small>{a.message} {a.is_simulated && '(SIMULATED)'} · {dateTime(a.created_at)}</small></div>
              <Badge value={a.risk_level} />
              <button className="btn btn-sm btn-ghost" disabled={busy} onClick={() => run(() => endAlert(a.id), 'Alert ended.')}>End</button>
            </div>
          ))}
          {!alerts.data.some((a) => a.is_active) && <p className="empty">No active alerts.</p>}
        </Card>
        <Card title="Issue a manual alert">
          <form onSubmit={manualAlert}>
            <Field label="Street"><select name="zone" required>{risk.assessed.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}</select></Field>
            <Field label="Level"><select name="level"><option value="high">High</option><option value="medium">Medium</option><option value="low">Low (no push)</option></select></Field>
            <Field label="Message (optional)"><textarea name="message" rows={2} maxLength={300} /></Field>
            <button className="btn" disabled={busy || !risk.assessed.length}>Issue alert</button>
          </form>
        </Card>
      </div>

      <Card title="Flood-prone streets" action={<button className="btn btn-sm" onClick={() => setEditing({})}><Plus size={16} />Add street</button>}>
        <SearchBar search={search} onSearch={setSearch} />
        <Table rows={zones} columns={[
          { title: 'Street', render: (z) => <><b>{z.name}</b> {z.is_demo && <Badge value="demo" />}<small>{z.area}</small></> },
          { title: 'Susceptibility', render: (z) => z.susceptibility },
          { title: 'Live estimate', render: (z) => { const a = risk.assessed.find((x) => x.id === z.id); return a ? <Badge value={a.level}>{a.level} {a.score}</Badge> : 'Not monitored'; } },
          { title: 'Published', render: (z) => (z.assessed_at ? <>{z.risk_level}<small>{dateTime(z.assessed_at)}</small></> : 'Never') },
          { title: 'Actions', render: (z) => (
            <div className="actions">
              <button className="btn btn-sm" onClick={() => setEditing(z)}>Edit</button>
              <button className="btn btn-sm btn-danger" disabled={busy} onClick={() => window.confirm(`Delete ${z.name} and its alert history?`) && run(() => deleteRow('flood_zones', z.id), 'Street deleted.')}>Delete</button>
            </div>
          ) },
        ]} />
      </Card>
      {editing && <ZoneForm zone={editing} message={message} busy={busy} onSave={saveZone} onClose={() => setEditing(null)} />}
    </>
  );
}
