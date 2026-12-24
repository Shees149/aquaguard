import { useMemo, useState } from 'react';
import { useLive } from './useLive';
import { getPublicFloodPoints, getZones } from '../services/api';
import { getWeather } from '../services/weather';
import { assessZone, DEMO_STORM } from '../utils/riskRules';

// Weather + streets + citizen reports -> estimated risk per street.
export function useFloodRisk() {
  const [simulate, setSimulate] = useState(false);
  const weather = useLive(getWeather, [], [], 10 * 60 * 1000);
  const zones = useLive(getZones, ['flood_zones']);
  const reports = useLive(getPublicFloodPoints, [], [], 30000);

  const rain = simulate ? DEMO_STORM : weather.data?.rain ?? null;
  const assessed = useMemo(
    () => (zones.data || []).filter((z) => z.is_active).map((z) => assessZone(z, rain, reports.data || [])),
    [zones.data, reports.data, rain],
  );

  return {
    weather, zones, reports, assessed, simulate, setSimulate, rain,
    loading: zones.loading || weather.loading,
    error: zones.error || reports.error,
  };
}
