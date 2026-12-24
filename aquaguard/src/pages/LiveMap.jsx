import { useState } from 'react';
import { useLive } from '../hooks/useLive';
import { useFloodRisk } from '../hooks/useFloodRisk';
import { getPublicLeaks, getPublicTankers } from '../services/api';
import MapView from '../components/MapView';
import { Card, Notice, PageHeader } from '../components/ui';
import { dateTime, DEPTHS, label, LEAK_CATEGORIES } from '../utils/format';
import { MESSAGES } from '../utils/riskRules';

const LAYERS = {
  tanker: '🚚 Tankers', leak: '💧 Leaks', street: '🌧️ Flood-prone streets',
  water: '🌊 Water reports', emergency: '🚨 Emergencies',
};

export default function LiveMap() {
  const tankers = useLive(getPublicTankers, [], [], 10000);
  const leaks = useLive(getPublicLeaks, [], [], 30000);
  const risk = useFloodRisk();
  const [shown, setShown] = useState(Object.keys(LAYERS));

  const water = risk.reports.data || [];
  // An "emergency" = a high-risk street, or water reported waist deep.
  const emergencies = [
    ...risk.assessed.filter((z) => z.level === 'high').map((z) => ({ id: `e-${z.id}`, lat: z.lat + 0.001, lng: z.lng, text: `${z.name}: ${MESSAGES.high}` })),
    ...water.filter((r) => r.water_depth === 'waist').map((r) => ({ id: `e-${r.id}`, lat: Number(r.lat) + 0.001, lng: Number(r.lng), text: `${r.street}: waist-deep water (${r.status})` })),
  ];

  const layers = {
    tanker: (tankers.data || []).map((t) => ({ ...t, type: 'tanker', tone: t.status, popup: <><b>{t.code}</b><br />{label(t.status)} · {t.capacity_litres.toLocaleString()} L<br />Location: {t.location_source}{t.is_demo && ' · DEMO'}</> })),
    leak: (leaks.data || []).map((l) => ({ ...l, type: 'leak', popup: <><b>{LEAK_CATEGORIES[l.category]}</b><br />{l.area} · {label(l.status)}<br />User report, {dateTime(l.created_at)}</> })),
    street: risk.assessed.map((z) => ({ id: z.id, lat: z.lat, lng: z.lng, type: 'street', tone: z.level, popup: <><b>{z.name}</b><br />{MESSAGES[z.level]}{z.is_demo && <><br />DEMO street record</>}</> })),
    water: water.map((r) => ({ ...r, type: 'water', popup: <><b>{r.street}</b><br />{DEPTHS[r.water_depth]} · {r.status}<br />{dateTime(r.created_at)}</> })),
    emergency: emergencies.map((e) => ({ ...e, type: 'emergency', popup: e.text })),
  };
  const toggle = (key) => setShown((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]));

  return (
    <div className="page-pad">
      <PageHeader title="Live city map" subtitle="Refreshes automatically. Report locations are approximate to protect privacy." />
      <Notice kind="error">{tankers.error || leaks.error || risk.error}</Notice>
      <Card>
        <div className="chips">
          {Object.entries(LAYERS).map(([key, text]) => (
            <button type="button" key={key} aria-pressed={shown.includes(key)} className={shown.includes(key) ? 'chip on' : 'chip'} onClick={() => toggle(key)}>
              {text} ({layers[key].length})
            </button>
          ))}
        </div>
        <MapView height="68vh"
          markers={shown.flatMap((k) => layers[k].map((m) => ({ ...m, id: `${k}-${m.id}` })))}
          circles={shown.includes('street') ? risk.assessed.map((z) => ({ id: z.id, lat: z.lat, lng: z.lng, radius: z.radius_m, level: z.level })) : []} />
      </Card>
    </div>
  );
}
