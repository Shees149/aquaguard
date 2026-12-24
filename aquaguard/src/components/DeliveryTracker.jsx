import { useEffect, useState } from 'react';
import { Play, Square } from 'lucide-react';
import MapView from './MapView';
import { Badge, Modal, Notice } from './ui';
import { dateTime } from '../utils/format';
import { distanceMetres } from '../utils/riskRules';

const STEPS = ['requested', 'assigned', 'on_the_way', 'delivered'];

// GPS counts as "live" only if the driver's phone reported in the last 2 minutes.
export const isLiveGps = (tanker) =>
  tanker?.location_source === 'gps' && Date.now() - new Date(tanker.location_updated_at).getTime() < 120000;

export default function DeliveryTracker({ request, onClose }) {
  const { tanker } = request;
  const [progress, setProgress] = useState(null); // null = simulation off
  const running = progress !== null && progress < 1;

  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => setProgress((p) => Math.min(1, p + 0.01)), 200);
    return () => clearInterval(timer);
  }, [running]);

  const home = { lat: request.delivery_lat, lng: request.delivery_lng };
  const start = tanker?.lat != null ? { lat: tanker.lat, lng: tanker.lng } : null;
  const live = isLiveGps(tanker);
  const position = start && progress !== null
    ? { lat: start.lat + (home.lat - start.lat) * progress, lng: start.lng + (home.lng - start.lng) * progress }
    : start;
  const open = ['assigned', 'on_the_way'].includes(request.status);

  return (
    <Modal title={`Tracking ${request.request_code}`} onClose={onClose}>
      {request.status === 'cancelled' ? <Notice kind="warn">This request was cancelled.</Notice> : (
        <ol className="timeline">
          {STEPS.map((s, i) => (
            <li key={s} className={i <= STEPS.indexOf(request.status) ? 'done' : ''}><Badge value={s} /></li>
          ))}
        </ol>
      )}
      {progress !== null
        ? <Notice kind="warn"><b>SIMULATED movement</b> for demonstration. This is not the tanker’s real position.</Notice>
        : live ? <Notice kind="success"><b>Live GPS</b> from the driver’s phone, {dateTime(tanker.location_updated_at)}.</Notice>
          : start && <Notice>Last recorded location ({tanker.location_source === 'demo' ? 'demo data' : tanker.location_source}). The driver is not sharing live GPS.</Notice>}
      <MapView height={300} focus={position || home} markers={[
        { id: 'home', type: 'home', ...home, popup: request.delivery_address },
        ...(position && open ? [{ id: 'tanker', type: 'tanker', ...position, popup: tanker.code }] : []),
      ]} />
      <p>
        {tanker ? <>Tanker <b>{tanker.code}</b> · {tanker.driver_name} · {tanker.driver_phone}</> : 'No tanker assigned yet.'}
        {position && open && <><br />About {(distanceMetres(position, home) / 1000).toFixed(1)} km away in a straight line.</>}
      </p>
      {open && start && !live && (
        <button className="btn btn-ghost" onClick={() => setProgress(running ? null : 0)}>
          {running ? <><Square size={16} />Stop simulation</> : <><Play size={16} />Run demo simulation</>}
        </button>
      )}
    </Modal>
  );
}
