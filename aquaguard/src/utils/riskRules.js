// FLOOD RISK RULES — the only place where risk is calculated.
// This is an ESTIMATE from a weather model + citizen reports, not a sensor reading
// or a hydrological model. Tune the numbers with local engineers before real use.

export const RADIUS_DEFAULT = 500;
const SUSCEPTIBILITY = { low: 0.8, medium: 1.0, high: 1.25 };

// Made-up storm used only when the user switches on "Simulate heavy rain".
export const DEMO_STORM = { intensity: 18, past24: 35, next6: 45 };

// First matching [minimum, points] pair wins.
const points = (value, table) => (table.find(([min]) => value >= min) || [0, 0])[1];

export function distanceMetres(a, b) {
  const rad = Math.PI / 180;
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  const y = (b.lat - a.lat) * rad;
  return Math.hypot(x, y) * 6371000;
}

export const levelFor = (score) => (score >= 60 ? 'high' : score >= 30 ? 'medium' : 'low');

export const MESSAGES = {
  high: 'HIGH RISK: Flooding risk detected in this street.',
  medium: 'MEDIUM RISK: Heavy rainfall may cause water accumulation.',
  low: 'LOW RISK: Normal conditions.',
  unknown: 'UNKNOWN: Weather data is unavailable, so risk cannot be estimated.',
};

/**
 * @param zone     flood_zones row
 * @param rain     { intensity (mm/h), past24 (mm), next6 (mm) } or null
 * @param reports  flood reports from the last 6 hours
 */
export function assessZone(zone, rain, reports = []) {
  const nearby = reports.filter(
    (r) =>
      ['pending', 'verified'].includes(r.status) &&
      (r.zone_id === zone.id ||
        distanceMetres(zone, { lat: Number(r.lat), lng: Number(r.lng) }) <= (zone.radius_m || RADIUS_DEFAULT)),
  );
  const verified = nearby.filter((r) => r.status === 'verified').length;
  const pending = nearby.length - verified;
  const reportPoints = Math.min(verified * 20, 40) + Math.min(pending * 5, 10);

  let rainPoints = 0;
  if (rain) {
    rainPoints =
      points(rain.next6, [[40, 45], [20, 30], [7.5, 15]]) +
      points(rain.past24, [[60, 30], [30, 20], [10, 10]]) +
      points(rain.intensity, [[15, 25], [7.6, 15], [2.5, 5]]);
  }
  // Susceptibility only scales rain: a low-lying street is not "at risk" on a dry day.
  const score = Math.min(100, Math.round(rainPoints * SUSCEPTIBILITY[zone.susceptibility] + reportPoints));
  // Without weather data we may raise an alarm from reports, but never claim "normal".
  const level = !rain && score < 30 ? 'unknown' : levelFor(score);

  const basis = [
    rain
      ? `Rain: ${rain.intensity.toFixed(1)} mm/h now, ${rain.past24.toFixed(1)} mm past 24 h, ${rain.next6.toFixed(1)} mm forecast next 6 h`
      : 'Weather data unavailable',
    `Citizen reports (6 h): ${verified} verified, ${pending} unverified`,
    `Street susceptibility: ${zone.susceptibility}`,
  ].join('. ');

  return { ...zone, score, level, basis, verified, pending };
}
