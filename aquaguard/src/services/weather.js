// Real weather-model data from Open-Meteo (https://open-meteo.com). No API key.
// The free service is for non-commercial use; a real client needs a paid plan.
import { CITY } from '../utils/config';

let cache = { time: 0, promise: null };

export function getWeather() {
  if (cache.promise && Date.now() - cache.time < 10 * 60 * 1000) return cache.promise;
  cache = { time: Date.now(), promise: load() };
  cache.promise.catch(() => { cache = { time: 0, promise: null }; });
  return cache.promise;
}

async function load() {
  const query = new URLSearchParams({
    latitude: CITY.center[0],
    longitude: CITY.center[1],
    current: 'temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m',
    hourly: 'precipitation',
    past_days: 1,
    forecast_days: 2,
    timeformat: 'unixtime',
    timezone: 'auto',
  });
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`);
  if (!response.ok) throw new Error('Weather service is unavailable');
  const data = await response.json();

  const now = data.current.time;
  const hours = data.hourly.time.map((time, i) => ({ time, mm: data.hourly.precipitation[i] || 0 }));
  const sum = (list) => list.reduce((total, h) => total + h.mm, 0);
  const past = hours.filter((h) => h.time <= now).slice(-24);
  const next = hours.filter((h) => h.time > now).slice(0, 6);

  return {
    temperature: data.current.temperature_2m,
    humidity: data.current.relative_humidity_2m,
    wind: data.current.wind_speed_10m,
    updated: new Date(now * 1000),
    rain: {
      // "current.precipitation" covers `interval` seconds; convert to mm per hour.
      intensity: (data.current.precipitation * 3600) / (data.current.interval || 3600),
      past24: sum(past),
      next6: sum(next),
    },
    chart: [...past.slice(-12), ...next].map((h) => ({
      hour: new Date(h.time * 1000).toLocaleTimeString([], { hour: 'numeric' }),
      mm: h.mm,
    })),
  };
}
