import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ClipboardList, CloudRain, Droplet, Truck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLive } from '../hooks/useLive';
import { getAlerts, getLeaks, getRequests } from '../services/api';
import { getWeather } from '../services/weather';
import WeatherCard from '../components/Weather';
import { Badge, Card, Empty, Loading, Notice, PageHeader, StatCard } from '../components/ui';
import { dateTime, LEAK_CATEGORIES } from '../utils/format';

export default function Dashboard() {
  const { user, profile } = useAuth();
  const requests = useLive(() => getRequests(user.id), ['tanker_requests'], [user.id]);
  const leaks = useLive(() => getLeaks(user.id), ['leak_reports'], [user.id]);
  const alerts = useLive(getAlerts, ['flood_alerts']);
  const weather = useLive(getWeather);

  if (requests.loading || leaks.loading) return <Loading />;
  const r = requests.data || [];
  const l = leaks.data || [];
  const active = (alerts.data || []).filter((a) => a.is_active);

  const activity = [
    ...r.map((x) => ({ id: x.id, at: x.updated_at, title: `${x.request_code} · ${x.litres.toLocaleString()} L tanker`, status: x.status, to: '/tankers' })),
    ...l.map((x) => ({ id: x.id, at: x.updated_at, title: `${x.report_code} · ${LEAK_CATEGORIES[x.category]}`, status: x.status, to: '/leaks' })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);

  return (
    <>
      <PageHeader title={`Hello, ${profile.full_name || 'there'}`} subtitle="Your water services at a glance.">
        <Link className="btn" to="/tankers"><Truck size={18} />Request tanker</Link>
        <Link className="btn btn-teal" to="/leaks"><Droplet size={18} />Report leak</Link>
        <Link className="btn btn-ghost" to="/flood"><CloudRain size={18} />Report flooding</Link>
      </PageHeader>
      <Notice kind="error">{requests.error || leaks.error || alerts.error}</Notice>
      <div className="grid grid-4">
        <StatCard icon={ClipboardList} title="Tanker requests" value={r.length} />
        <StatCard icon={Truck} title="Active deliveries" value={r.filter((x) => ['assigned', 'on_the_way'].includes(x.status)).length} tone="sky" />
        <StatCard icon={Droplet} title="Leaks reported" value={l.length} tone="amber" />
        <StatCard icon={CheckCircle2} title="Resolved complaints" value={l.filter((x) => x.status === 'resolved').length} tone="teal" />
      </div>
      <div className="grid grid-2">
        <WeatherCard weather={weather} chart />
        <Card title="Flood alerts" action={<Link to="/flood">Open monitor</Link>}>
          {active.length === 0 && <Empty>No active flood alerts.</Empty>}
          {active.map((a) => (
            <div className="row" key={a.id}>
              <div><strong><AlertTriangle size={14} /> {a.zone?.name}</strong><small>{a.message}{a.is_simulated && ' (SIMULATED)'}</small></div>
              <Badge value={a.risk_level} />
            </div>
          ))}
        </Card>
      </div>
      <Card title="Recent activity">
        {activity.length === 0 && <Empty>Nothing yet. Use the buttons above to get started.</Empty>}
        {activity.map((x) => (
          <Link className="row" key={x.id} to={x.to}>
            <div><strong>{x.title}</strong><small>{dateTime(x.at)}</small></div>
            <Badge value={x.status} />
          </Link>
        ))}
      </Card>
    </>
  );
}
