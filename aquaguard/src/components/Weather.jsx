import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CloudRain } from 'lucide-react';
import { Card, Loading, Notice } from './ui';
import { CITY } from '../utils/config';

export default function WeatherCard({ weather, chart = false }) {
  const w = weather.data;
  return (
    <Card title={`Rainfall & weather · ${CITY.name}`} action={<CloudRain color="#087EAD" />}>
      {weather.loading && <Loading />}
      {weather.error && <Notice kind="warn">{weather.error}. No rainfall figures are shown.</Notice>}
      {w && (
        <>
          <div className="metrics">
            <div><strong>{w.rain.intensity.toFixed(1)}</strong><small>mm/h now</small></div>
            <div><strong>{w.rain.past24.toFixed(1)}</strong><small>mm past 24 h</small></div>
            <div><strong>{w.rain.next6.toFixed(1)}</strong><small>mm next 6 h</small></div>
            <div><strong>{Math.round(w.temperature)}°C</strong><small>{w.humidity}% humidity</small></div>
            <div><strong>{Math.round(w.wind)}</strong><small>km/h wind</small></div>
          </div>
          {chart && (
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={w.chart}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="hour" fontSize={12} />
                <YAxis fontSize={12} unit=" mm" width={55} />
                <Tooltip />
                <Area dataKey="mm" name="Rain" stroke="#087EAD" fill="#38BDF8" fillOpacity={0.3} />
              </AreaChart>
            </ResponsiveContainer>
          )}
          <small className="muted">Weather-model data from Open-Meteo, updated {w.updated.toLocaleTimeString()}. Not a street sensor.</small>
        </>
      )}
    </Card>
  );
}
