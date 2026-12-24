import { useEffect } from 'react';
import L from 'leaflet';
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { CITY } from '../utils/config';

const ICONS = {
  tanker: '🚚', leak: '💧', street: '🌧️', water: '🌊', emergency: '🚨', pin: '📍', home: '🏠',
};

// Emoji markers avoid Leaflet's missing-image problem in bundled apps.
const icon = (type, tone = '') =>
  L.divIcon({
    className: '',
    html: `<span class="pin pin-${type} ${tone}">${ICONS[type]}</span>`,
    iconSize: [34, 34], iconAnchor: [17, 17], popupAnchor: [0, -18],
  });

const RISK_COLOR = { high: '#dc2626', medium: '#d97706', low: '#0F9D91', unknown: '#64748b' };

function Picker({ onPick }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

function FlyTo({ target }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.setView([target.lat, target.lng], Math.max(map.getZoom(), 14));
  }, [target?.lat, target?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/**
 * markers: [{ id, type, lat, lng, tone, popup }]   circles: [{ id, lat, lng, radius, level }]
 * onPick: called with {lat,lng} when the map is clicked.
 */
export default function MapView({ markers = [], circles = [], onPick, focus, height = 420 }) {
  return (
    <div className="map" style={{ height }}>
      <MapContainer center={CITY.center} zoom={11} scrollWheelZoom style={{ height: '100%' }}>
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        {circles.map((c) => (
          <Circle key={c.id} center={[c.lat, c.lng]} radius={c.radius} interactive={false}
            pathOptions={{ color: RISK_COLOR[c.level], fillOpacity: 0.18, weight: 2 }} />
        ))}
        {markers.filter((m) => m.lat != null && m.lng != null).map((m) => (
          <Marker key={m.id} position={[Number(m.lat), Number(m.lng)]} icon={icon(m.type, m.tone)}>
            {m.popup && <Popup>{m.popup}</Popup>}
          </Marker>
        ))}
        {onPick && <Picker onPick={onPick} />}
        <FlyTo target={focus} />
      </MapContainer>
    </div>
  );
}
