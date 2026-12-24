export const label = (value = '') =>
  value.replaceAll('_', ' ').replace(/^\w/, (c) => c.toUpperCase());

export const dateTime = (value) =>
  value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export const LEAK_CATEGORIES = {
  leakage: 'Water leakage',
  broken_pipeline: 'Broken pipeline',
  overflow: 'Overflowing water',
  wastage: 'Water wastage',
};
export const LEAK_STATUSES = ['pending', 'under_review', 'team_assigned', 'in_progress', 'resolved'];
export const REQUEST_STATUSES = ['requested', 'assigned', 'on_the_way', 'delivered', 'cancelled'];
export const DEPTHS = { ankle: 'Ankle deep', knee: 'Knee deep', waist: 'Waist deep or more' };

// Download rows as a spreadsheet file. Cells starting with = + - @ are
// prefixed so that user text can never run as a spreadsheet formula.
export function downloadCsv(filename, rows) {
  if (!rows.length) return;
  const keys = Object.keys(rows[0]);
  const cell = (v) => {
    let s = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replaceAll('"', '""')}"`;
  };
  const csv = [keys, ...rows.map((r) => keys.map((k) => r[k]))]
    .map((line) => line.map(cell).join(','))
    .join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}
