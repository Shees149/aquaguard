const env = import.meta.env;

export const CITY = {
  name: env.VITE_CITY_NAME || 'Karachi',
  center: [Number(env.VITE_CITY_LAT) || 24.8607, Number(env.VITE_CITY_LNG) || 67.06],
};
