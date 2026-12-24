import { useState } from 'react';
import { AlertTriangle, Bell, CheckCheck, CloudRain, Droplet, Truck } from 'lucide-react';
import { useLive } from '../hooks/useLive';
import { getNotifications, markRead } from '../services/api';
import { Card, Empty, Loading, Notice, PageHeader } from '../components/ui';
import { dateTime, label } from '../utils/format';

const ICONS = { flood: AlertTriangle, rain: CloudRain, tanker: Truck, leak: Droplet, system: Bell };

export default function Notifications() {
  const notes = useLive(getNotifications, ['notifications']);
  const [type, setType] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [error, setError] = useState('');

  const all = notes.data || [];
  const unread = all.filter((n) => !n.is_read).map((n) => n.id);
  const list = all.filter((n) => (!type || n.type === type) && (!unreadOnly || !n.is_read));

  const read = async (ids) => {
    try { await markRead(ids); setError(''); notes.reload(); } catch (e) { setError(e.message); }
  };

  return (
    <>
      <PageHeader title="Notifications & alerts" subtitle={`${unread.length} unread`}>
        <button className="btn" disabled={!unread.length} onClick={() => read(unread)}><CheckCheck size={18} />Mark all read</button>
      </PageHeader>
      <Notice kind="error">{error || notes.error}</Notice>
      <Card>
        <div className="chips">
          {['', ...Object.keys(ICONS)].map((t) => (
            <button type="button" key={t} className={type === t ? 'chip on' : 'chip'} onClick={() => setType(t)}>{t ? label(t) : 'All'}</button>
          ))}
          <label className="switch"><input type="checkbox" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} />Unread only</label>
        </div>
        {notes.loading && <Loading />}
        {!notes.loading && list.length === 0 && <Empty>No notifications.</Empty>}
        {list.map((n) => {
          const Icon = ICONS[n.type];
          return (
            <div className={n.is_read ? 'row' : 'row unread'} key={n.id}>
              <span className="stat-icon tone-blue"><Icon size={18} /></span>
              <div><strong>{n.title}</strong><p>{n.message}</p><small>{dateTime(n.created_at)}</small></div>
              {!n.is_read && <button className="btn btn-sm btn-ghost" onClick={() => read([n.id])}>Mark read</button>}
            </div>
          );
        })}
      </Card>
    </>
  );
}
