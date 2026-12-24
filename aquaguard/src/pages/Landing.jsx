import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, CloudRain, Droplet, Map, Truck } from 'lucide-react';
import hero from '../assets/hero-city.svg';
import { useLive } from '../hooks/useLive';
import { getAlerts, getStats } from '../services/api';
import { getWeather } from '../services/weather';
import WeatherCard from '../components/Weather';
import { Badge, Card, Empty, Notice, StatCard } from '../components/ui';
import { dateTime } from '../utils/format';

const services = [
  [Truck, 'Track water tankers', 'See availability on a map, book a delivery and follow its progress.', '/tankers'],
  [Droplet, 'Report water leaks', 'Pin the spot, attach photos and follow your complaint to resolution.', '/leaks'],
  [CloudRain, 'Street flood warnings', 'Risk estimates from rainfall forecasts and neighbours’ reports.', '/flood'],
  [Map, 'Live city map', 'Tankers, leaks, flood-prone streets and waterlogging in one view.', '/map'],
];
const steps = [
  ['Create an account', 'Sign up with your email in under a minute.'],
  ['Request or report', 'Book a tanker, report a leak or flag standing water.'],
  ['Teams respond', 'Operators assign tankers and repair crews.'],
  ['Stay informed', 'Get notifications as statuses and risks change.'],
];

export default function Landing() {
  const stats = useLive(getStats, [], [], 60000);
  const alerts = useLive(getAlerts, ['flood_alerts']);
  const weather = useLive(getWeather);
  const active = (alerts.data || []).filter((a) => a.is_active).slice(0, 4);
  const s = stats.data || {};

  return (
    <>
      <section className="hero">
        <div className="rain" aria-hidden="true" />
        <div className="hero-text">
          <span className="eyebrow">Water &amp; rain management platform</span>
          <h1>Smarter Water Management. <span>Safer Streets.</span></h1>
          <p>AquaGuard helps citizens and city teams track water tankers, fix leaks faster and warn streets before they flood.</p>
          <div className="actions">
            <Link className="btn btn-sky" to="/tankers"><Truck size={18} />Track tankers</Link>
            <Link className="btn btn-teal" to="/leaks"><Droplet size={18} />Report a leak</Link>
            <Link className="btn btn-outline" to="/flood"><AlertTriangle size={18} />Flood alerts</Link>
          </div>
        </div>
        <img src={hero} alt="A water tanker driving through a rainy city" />
      </section>

      <section className="section">
        <h2>Live platform statistics</h2>
        <Notice kind="warn">{stats.error}</Notice>
        <div className="grid grid-4">
          <StatCard icon={Truck} title="Available tankers" value={s.available} hint={s.tankers != null ? `of ${s.tankers}` : ''} />
          <StatCard icon={CheckCircle2} title="Deliveries completed" value={s.delivered} tone="teal" />
          <StatCard icon={Droplet} title="Leaks reported" value={s.leaks} tone="sky" hint={s.resolved != null ? `${s.resolved} resolved` : ''} />
          <StatCard icon={AlertTriangle} title="Active flood alerts" value={s.alerts} tone="amber" hint={s.streets != null ? `${s.streets} streets watched` : ''} />
        </div>
        <small className="muted">Counts come from this app’s database and may include demo records.</small>
      </section>

      <section className="section">
        <h2>Main services</h2>
        <div className="grid grid-4">
          {services.map(([Icon, title, text, to]) => (
            <Link key={title} to={to} className="card service">
              <span className="stat-icon tone-blue"><Icon /></span><h3>{title}</h3><p>{text}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="section">
        <h2>How it works</h2>
        <ol className="steps">
          {steps.map(([title, text], i) => <li key={title} className="card"><b>{i + 1}</b><h3>{title}</h3><p>{text}</p></li>)}
        </ol>
      </section>

      <section className="section">
        <h2>Latest water &amp; rainfall updates</h2>
        <div className="grid grid-2">
          <WeatherCard weather={weather} />
          <Card title="Active flood alerts" action={<Link to="/flood">View all</Link>}>
            {active.length === 0 && <Empty>No active alerts right now.</Empty>}
            {active.map((a) => (
              <div className="row" key={a.id}>
                <div><strong>{a.zone?.name}</strong><small>{dateTime(a.created_at)}{a.is_simulated && ' · SIMULATED'}</small></div>
                <Badge value={a.risk_level} />
              </div>
            ))}
          </Card>
        </div>
      </section>
    </>
  );
}
