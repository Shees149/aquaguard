import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, CheckCircle2, Clock, Download, Droplet, MapPin, Truck, Users, Activity } from 'lucide-react';
import { useLive } from '../../hooks/useLive';
import { getAlerts, getLeaks, getProfiles, getRequests, getTankers, getZones } from '../../services/api';
import { Card, Loading, Notice, PageHeader, StatCard } from '../../components/ui';
import { downloadCsv, label, LEAK_CATEGORIES, REQUEST_STATUSES } from '../../utils/format';

const COLORS = ['#087EAD', '#38BDF8', '#0F9D91', '#0B1F33'];

async function loadAll() {
  const [users, tankers, requests, leaks, alerts, zones] = await Promise.all(
    [getProfiles(), getTankers(), getRequests(), getLeaks(), getAlerts(), getZones()]);
  return { users, tankers, requests, leaks, alerts, zones };
}

export default function Overview() {
  const { data, loading, error } = useLive(loadAll, ['tanker_requests', 'leak_reports', 'flood_alerts', 'tankers']);
  if (loading) return <Loading />;
  if (!data) return <Notice kind="error">{error}</Notice>;
  const { users, tankers, requests, leaks, alerts, zones } = data;

  const byStatus = REQUEST_STATUSES.map((s) => ({ name: label(s), count: requests.filter((r) => r.status === s).length }));
  const byCategory = Object.entries(LEAK_CATEGORIES).map(([k, name]) => ({ name, value: leaks.filter((l) => l.category === k).length }));
  const days = Array.from({ length: 14 }, (_, i) => {
    const day = new Date();
    day.setDate(day.getDate() - 13 + i);
    return {
      name: day.toLocaleDateString([], { month: 'short', day: 'numeric' }),
      count: leaks.filter((l) => new Date(l.created_at).toDateString() === day.toDateString()).length,
    };
  });

  return (
    <>
      <PageHeader title="Admin overview" subtitle="Operations across the city (latest 500 records per list).">
        <button className="btn btn-ghost" disabled={!leaks.length} onClick={() => downloadCsv('complaints.csv', leaks.map(({ report_code, category, street, area, status, created_at, resolved_at }) => ({ report_code, category, street, area, status, created_at, resolved_at })))}><Download size={16} />Complaints CSV</button>
        <button className="btn btn-ghost" disabled={!requests.length} onClick={() => downloadCsv('bookings.csv', requests.map(({ request_code, delivery_address, litres, status, created_at, delivered_at }) => ({ request_code, delivery_address, litres, status, created_at, delivered_at })))}><Download size={16} />Bookings CSV</button>
      </PageHeader>
      <div className="grid grid-4">
        <StatCard icon={Users} title="Total users" value={users.length} />
        <StatCard icon={Truck} title="Total tankers" value={tankers.length} tone="sky" />
        <StatCard icon={Activity} title="Active requests" value={requests.filter((r) => ['requested', 'assigned', 'on_the_way'].includes(r.status)).length} tone="teal" />
        <StatCard icon={Droplet} title="Leak complaints" value={leaks.length} />
        <StatCard icon={Clock} title="Pending complaints" value={leaks.filter((l) => l.status === 'pending').length} tone="amber" />
        <StatCard icon={CheckCircle2} title="Resolved complaints" value={leaks.filter((l) => l.status === 'resolved').length} tone="teal" />
        <StatCard icon={AlertTriangle} title="Active flood alerts" value={alerts.filter((a) => a.is_active).length} tone="amber" />
        <StatCard icon={MapPin} title="High-risk streets" value={zones.filter((z) => z.risk_level === 'high').length} tone="amber" hint="at last assessment" />
      </div>
      <div className="grid grid-2">
        <Card title="Bookings by status">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={byStatus}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" fontSize={11} /><YAxis allowDecimals={false} width={30} /><Tooltip /><Bar dataKey="count" fill="#087EAD" radius={[6, 6, 0, 0]} /></BarChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Complaints by type">
          <ResponsiveContainer width="100%" height={220}>
            <PieChart><Pie data={byCategory} dataKey="value" innerRadius={55} outerRadius={90}>{byCategory.map((c, i) => <Cell key={c.name} fill={COLORS[i]} />)}</Pie><Tooltip /></PieChart>
          </ResponsiveContainer>
          <div className="legend">{byCategory.map((c, i) => <span key={c.name}><i style={{ background: COLORS[i] }} />{c.name} ({c.value})</span>)}</div>
        </Card>
      </div>
      <Card title="New complaints, last 14 days">
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={days}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" fontSize={11} /><YAxis allowDecimals={false} width={30} /><Tooltip /><Line dataKey="count" stroke="#0F9D91" strokeWidth={3} /></LineChart>
        </ResponsiveContainer>
      </Card>
    </>
  );
}
