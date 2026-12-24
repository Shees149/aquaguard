// Real GPS tracking: the driver opens this page on a phone and shares location.
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLive } from '../hooks/useLive';
import { driverStatus, getRequests, getTankers, sendLocation } from '../services/api';
import { Badge, Card, Empty, Loading, Notice, PageHeader } from '../components/ui';

export default function Driver() {
  const { user } = useAuth();
  const tankers = useLive(async () => (await getTankers()).filter((t) => t.driver_id === user.id), ['tankers'], [user.id]);
  const jobs = useLive(() => getRequests(), ['tanker_requests'], [user.id]);
  const [sharing, setSharing] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const lastSent = useRef(0);
  const tanker = tankers.data?.[0];

  useEffect(() => {
    if (!sharing || !tanker) return undefined;
    if (!navigator.geolocation) { setError('This browser has no GPS support.'); setSharing(false); return undefined; }
    lastSent.current = 0;
    const watch = navigator.geolocation.watchPosition(
      async ({ coords }) => {
        if (Date.now() - lastSent.current < 10000) return; // at most every 10 s
        lastSent.current = Date.now();
        try {
          await sendLocation(tanker.id, coords.latitude, coords.longitude);
          setStatus(`Location sent at ${new Date().toLocaleTimeString()}`);
          setError('');
        } catch (e) { setError(e.message); }
      },
      (e) => { setError(`GPS error: ${e.message}`); setSharing(false); },
      { enableHighAccuracy: true },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [sharing, tanker?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const move = async (id, next) => {
    try { await driverStatus(id, next); setError(''); jobs.reload(); } catch (e) { setError(e.message); }
  };

  if (tankers.loading || jobs.loading) return <Loading />;
  const mine = (jobs.data || []).filter((j) => j.tanker_id === tanker?.id && ['assigned', 'on_the_way'].includes(j.status));

  return (
    <>
      <PageHeader title="Driver console" subtitle={tanker ? `Tanker ${tanker.code}` : 'No tanker linked yet'} />
      <Notice kind="error">{error || tankers.error || jobs.error}</Notice>
      {!tanker ? <Empty>Ask an administrator to link your account to a tanker.</Empty> : (
        <>
          <Card title="GPS sharing">
            <p>Keep this page open with the screen on while driving. Phone browsers pause GPS in the background.</p>
            <button className={sharing ? 'btn btn-danger' : 'btn btn-teal'} onClick={() => { setSharing(!sharing); setStatus(''); }}>
              {sharing ? 'Stop sharing' : 'Start sharing my location'}
            </button>
            {sharing && <Notice kind="success">{status || 'Waiting for GPS…'}</Notice>}
          </Card>
          <Card title="My deliveries">
            {mine.length === 0 && <Empty>No open deliveries.</Empty>}
            {mine.map((j) => (
              <div className="row" key={j.id}>
                <div>
                  <strong>{j.request_code} · {j.litres.toLocaleString()} L</strong>
                  <small>{j.delivery_address} · {j.notes}</small>
                  <a href={`https://www.openstreetmap.org/?mlat=${j.delivery_lat}&mlon=${j.delivery_lng}#map=17/${j.delivery_lat}/${j.delivery_lng}`} target="_blank" rel="noreferrer">Open location</a>
                </div>
                <Badge value={j.status} />
                {j.status === 'assigned'
                  ? <button className="btn btn-sm" onClick={() => move(j.id, 'on_the_way')}>Start trip</button>
                  : <button className="btn btn-sm btn-teal" onClick={() => move(j.id, 'delivered')}>Mark delivered</button>}
              </div>
            ))}
          </Card>
        </>
      )}
    </>
  );
}
