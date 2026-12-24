import { useState } from 'react';
import { LocateFixed } from 'lucide-react';
import MapView from './MapView';

export default function LocationPicker({ value, onChange }) {
  const [message, setMessage] = useState('');

  const useMine = () => {
    if (!navigator.geolocation) return setMessage('Your browser cannot share location. Click the map instead.');
    setMessage('Finding you…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setMessage(''); onChange({ lat: coords.latitude, lng: coords.longitude }); },
      () => setMessage('Location permission was refused. Click the map instead.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div className="picker">
      <div className="picker-bar">
        <span>{value ? `📍 ${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}` : 'Click the map to set the location *'}</span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={useMine}><LocateFixed size={16} />Use my location</button>
      </div>
      {message && <small>{message}</small>}
      <MapView height={260} onPick={onChange} focus={value}
        markers={value ? [{ id: 'picked', type: 'pin', ...value }] : []} />
    </div>
  );
}
