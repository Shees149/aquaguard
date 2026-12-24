import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLive } from '../hooks/useLive';
import { useFloodRisk } from '../hooks/useFloodRisk';
import { checkImages, createFloodReport, getAlerts, getFloodReports } from '../services/api';
import MapView from '../components/MapView';
import LocationPicker from '../components/LocationPicker';
import WeatherCard from '../components/Weather';
import { Badge, Card, Empty, Field, Loading, matches, Notice, PageHeader, SearchBar, Table } from '../components/ui';
import { dateTime, DEPTHS } from '../utils/format';
import { MESSAGES } from '../utils/riskRules';

function ReportForm({ zones, onSaved }) {
  const { user } = useAuth();
  const [point, setPoint] = useState(null);
  const [state, setState] = useState({ busy: false, error: '', done: '' });
  const mine = useLive(() => getFloodReports(user.id), [], [user.id], 30000);

  const submit = async (event) => {
    event.preventDefault();
    const element = event.target;
    const data = new FormData(element);
    const files = data.getAll('image').filter((f) => f.size > 0);
    const problem = !point ? 'Choose the location on the map.' : checkImages(files, 1);
    if (problem) return setState({ busy: false, error: problem, done: '' });
    setState({ busy: true, error: '', done: '' });
    try {
      await createFloodReport({
        zone_id: data.get('zone') || null,
        street: data.get('street').trim(),
        area: data.get('area').trim(),
        water_depth: data.get('depth'),
        description: data.get('description').trim(),
        lat: point.lat,
        lng: point.lng,
      }, files, user.id);
      element.reset();
      setPoint(null);
      setState({ busy: false, error: '', done: 'Thank you. Your report now counts as unverified until a team checks it.' });
      mine.reload();
      onSaved();
    } catch (error) {
      setState({ busy: false, error: error.message, done: '' });
    }
  };

  return (
    <Card title="Report water accumulation">
      <form onSubmit={submit}>
        <Field label="Monitored street (optional)">
          <select name="zone"><option value="">Other street</option>{zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}</select>
        </Field>
        <div className="grid grid-2 tight">
          <Field label="Street *"><input name="street" required minLength={2} maxLength={150} /></Field>
          <Field label="Area *"><input name="area" required minLength={2} maxLength={150} /></Field>
        </div>
        <Field label="Water depth">
          <select name="depth">{Object.entries(DEPTHS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </Field>
        <LocationPicker value={point} onChange={setPoint} />
        <Field label="Details"><textarea name="description" rows={2} maxLength={500} /></Field>
        <Field label="Photo (optional)"><input name="image" type="file" accept="image/jpeg,image/png,image/webp" /></Field>
        <Notice kind="error">{state.error}</Notice>
        <Notice kind="success">{state.done}</Notice>
        <button className="btn btn-block" disabled={state.busy}>{state.busy ? 'Sending…' : 'Send report'}</button>
      </form>
      {(mine.data || []).slice(0, 5).map((r) => (
        <div className="row" key={r.id}>
          <div><strong>{r.street}</strong><small>{DEPTHS[r.water_depth]} · {dateTime(r.created_at)}</small></div>
          <Badge value={r.status} />
        </div>
      ))}
    </Card>
  );
}

export default function Flood() {
  const { user } = useAuth();
  const risk = useFloodRisk();
  const alerts = useLive(getAlerts, ['flood_alerts']);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [focus, setFocus] = useState(null);

  if (risk.loading) return <div className="page-pad"><Loading /></div>;
  const zones = risk.assessed
    .filter((z) => matches(search, z.name, z.area) && (!filter || z.level === filter))
    .sort((a, b) => b.score - a.score);
  const count = (level) => risk.assessed.filter((z) => z.level === level).length;

  return (
    <div className="page-pad">
      <PageHeader title="Flood monitoring & early warning" subtitle="Estimated street risk from forecast rainfall and citizen reports.">
        <label className="switch">
          <input type="checkbox" checked={risk.simulate} onChange={(e) => risk.setSimulate(e.target.checked)} />
          Simulate heavy rain (demo)
        </label>
      </PageHeader>
      {risk.simulate && <Notice kind="warn"><b>SIMULATION ON.</b> The risk levels below use invented rainfall ({risk.rain.intensity} mm/h now, {risk.rain.next6} mm expected). Nobody else sees this.</Notice>}
      <Notice kind="error">{risk.error || alerts.error}</Notice>

      <div className="grid grid-3">
        {['high', 'medium', 'low'].map((level) => (
          <button type="button" key={level} className={`card risk risk-${level}`} onClick={() => setFilter(filter === level ? '' : level)}>
            <strong>{count(level)}</strong><span>{level} risk streets</span>
          </button>
        ))}
      </div>

      <div className="grid grid-wide">
        <Card title="City risk map">
          <MapView focus={focus}
            circles={zones.map((z) => ({ id: z.id, lat: z.lat, lng: z.lng, radius: z.radius_m, level: z.level }))}
            markers={[
              ...zones.map((z) => ({ id: z.id, type: 'street', lat: z.lat, lng: z.lng, tone: z.level, popup: <><b>{z.name}</b><br />{MESSAGES[z.level]}<br />{z.basis}{z.is_demo && <><br />DEMO street record</>}</> })),
              ...(risk.reports.data || []).map((r) => ({ id: r.id, type: 'water', lat: r.lat, lng: r.lng, popup: <><b>{r.street}</b><br />{DEPTHS[r.water_depth]}<br />{r.status === 'verified' ? 'Verified report' : 'Unverified citizen report'}</> })),
            ]} />
        </Card>
        <Card title="Street warnings">
          <SearchBar search={search} onSearch={setSearch} options={['high', 'medium', 'low', 'unknown']} filter={filter} onFilter={setFilter} />
          <div className="scroll">
            {zones.length === 0 && <Empty>No streets match.</Empty>}
            {zones.map((z) => (
              <button type="button" key={z.id} className={`warning warning-${z.level}`} onClick={() => setFocus({ lat: z.lat, lng: z.lng })}>
                <strong>{z.name} <Badge value={z.level}>{z.score}/100</Badge></strong>
                <span>{MESSAGES[z.level]}</span>
                <small>{z.basis}</small>
              </button>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid grid-2">
        <WeatherCard weather={risk.weather} chart />
        {user ? <ReportForm zones={risk.assessed} onSaved={risk.reports.reload} />
          : <Card title="Seen water on your street?"><p>Sign in to report it and warn your neighbours.</p><Link className="btn" to="/login" state={{ from: '/flood' }}>Sign in to report</Link></Card>}
      </div>

      <Card title="Alert history">
        <Table empty="No alerts have been issued yet." rows={alerts.data || []} columns={[
          { title: 'Street', render: (a) => a.zone?.name },
          { title: 'Risk', render: (a) => <Badge value={a.risk_level} /> },
          { title: 'Message', render: (a) => <>{a.message}<small>{a.data_basis}</small></> },
          { title: 'Source', render: (a) => <>{a.source === 'rules' ? 'Risk rules' : 'Operator'} {a.is_simulated && <Badge value="demo">Simulated</Badge>}</> },
          { title: 'Issued', render: (a) => dateTime(a.created_at) },
          { title: 'State', render: (a) => (a.is_active ? <Badge value="high">Active</Badge> : `Ended ${dateTime(a.ended_at)}`) },
        ]} />
      </Card>
      <small className="muted">Estimates only. There are no street water sensors. Always follow official emergency instructions.</small>
    </div>
  );
}
