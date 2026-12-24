// All database and storage calls live here, so pages stay simple.
import { supabase } from '../supabase/client';
import { MESSAGES } from '../utils/riskRules';

// Turns Supabase's { data, error } into "return data or throw".
export async function run(query) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

const newest = (table, columns = '*') =>
  supabase.from(table).select(columns).order('created_at', { ascending: false }).limit(500);

/* ---- public ---- */
export const getStats = () => run(supabase.rpc('public_stats'));
export const getPublicTankers = () => run(supabase.rpc('public_tankers'));
export const getPublicLeaks = () => run(supabase.rpc('public_leak_points'));
export const getPublicFloodPoints = () => run(supabase.rpc('public_flood_points'));
export const getZones = () => run(supabase.from('flood_zones').select('*').order('name'));
export const getAlerts = () => run(newest('flood_alerts', '*, zone:flood_zones(name, area)'));

/* ---- tankers ---- */
export const getTankers = () => run(supabase.from('tankers').select('*').order('code'));
export const getRequests = (userId) => {
  let q = newest(
    'tanker_requests',
    '*, tanker:tankers(code, driver_name, driver_phone, lat, lng, location_source, location_updated_at), owner:profiles(full_name, phone)',
  );
  if (userId) q = q.eq('user_id', userId);
  return run(q);
};
export const createRequest = (row) => run(supabase.from('tanker_requests').insert(row).select().single());
export const cancelRequest = (id) => run(supabase.rpc('cancel_request', { p_request: id }));

/* ---- driver ---- */
export const sendLocation = (tankerId, lat, lng) =>
  run(supabase.rpc('driver_update_location', { p_tanker: tankerId, p_lat: lat, p_lng: lng }));
export const driverStatus = (id, status) =>
  run(supabase.rpc('driver_update_status', { p_request: id, p_status: status }));

/* ---- images ---- */
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export function checkImages(files, max) {
  if (files.length > max) return `Choose at most ${max} image(s).`;
  if (files.some((f) => !TYPES[f.type])) return 'Only JPG, PNG or WEBP images are allowed.';
  if (files.some((f) => f.size > 5 * 1024 * 1024)) return 'Each image must be 5 MB or smaller.';
  return '';
}

async function uploadImages(userId, files) {
  const paths = [];
  try {
    for (const file of files) {
      const path = `${userId}/${crypto.randomUUID()}.${TYPES[file.type]}`;
      await run(supabase.storage.from('report-images').upload(path, file));
      paths.push(path);
    }
  } catch (error) {
    if (paths.length) await supabase.storage.from('report-images').remove(paths);
    throw error;
  }
  return paths;
}

export const signedUrls = (paths) =>
  run(supabase.storage.from('report-images').createSignedUrls(paths, 600));

// Upload first, then save the row; remove the files again if saving fails.
async function insertWithImages(table, row, files, userId, toColumns) {
  const paths = await uploadImages(userId, files);
  try {
    return await run(supabase.from(table).insert({ ...row, user_id: userId, ...toColumns(paths) }).select().single());
  } catch (error) {
    if (paths.length) await supabase.storage.from('report-images').remove(paths);
    throw error;
  }
}

/* ---- leaks and flood reports ---- */
export const getLeaks = (userId) => {
  let q = newest('leak_reports', '*, owner:profiles(full_name, phone)');
  if (userId) q = q.eq('user_id', userId);
  return run(q);
};
export const createLeak = (row, files, userId) =>
  insertWithImages('leak_reports', row, files, userId, (paths) => ({ image_paths: paths }));

export const getFloodReports = (userId) => {
  let q = newest('flood_reports', '*, owner:profiles(full_name, phone)');
  if (userId) q = q.eq('user_id', userId);
  return run(q);
};
export const createFloodReport = (row, files, userId) =>
  insertWithImages('flood_reports', row, files, userId, (paths) => ({ image_path: paths[0] || null }));

/* ---- notifications ---- */
export const getNotifications = () => run(newest('notifications'));
export const markRead = (ids) => run(supabase.from('notifications').update({ is_read: true }).in('id', ids));

/* ---- admin (the database rejects these for non-admins) ---- */
export const insertRow = (table, row) => run(supabase.from(table).insert(row).select().single());
export const updateRow = (table, id, row) => run(supabase.from(table).update(row).eq('id', id).select().single());
export const deleteRow = (table, id) => run(supabase.from(table).delete().eq('id', id).select().single());
export const getProfiles = () => run(newest('profiles'));
export const setUser = (id, role, suspended) =>
  run(supabase.rpc('admin_set_user', { p_user: id, p_role: role, p_suspended: suspended }));
export const sendNotification = (userId, type, title, message) =>
  run(supabase.rpc('admin_send_notification', { p_user: userId, p_type: type, p_title: title, p_message: message }));

export const endAlert = (id) =>
  updateRow('flood_alerts', id, { is_active: false, ended_at: new Date().toISOString() });

// Save the calculated risk for every street and open / close rule-based alerts.
export async function publishAssessment(assessed, simulated, userId) {
  const active = (await getAlerts()).filter((a) => a.is_active);
  let issued = 0;
  for (const zone of assessed.filter((z) => z.is_active && z.level !== 'unknown')) {
    if (!simulated) { // simulated rain is never stored as a street's real risk
      await updateRow('flood_zones', zone.id, {
        risk_level: zone.level, risk_score: zone.score, assessed_at: new Date().toISOString(),
      });
    }
    const current = active.find((a) => a.zone_id === zone.id);
    if (current?.source === 'admin') continue; // never override a manual alert
    if (current && current.risk_level === zone.level && current.is_simulated === simulated) continue;
    if (current) await endAlert(current.id);
    if (zone.level !== 'low') {
      await insertRow('flood_alerts', {
        zone_id: zone.id,
        risk_level: zone.level,
        title: `${zone.level.toUpperCase()} flood risk: ${zone.name}`,
        message: MESSAGES[zone.level],
        source: 'rules',
        data_basis: zone.basis,
        is_simulated: simulated,
        created_by: userId,
      });
      issued += 1;
    }
  }
  return issued;
}
