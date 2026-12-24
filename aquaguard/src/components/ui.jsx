// Small reusable building blocks.
import { useEffect, useState } from 'react';
import { Droplets, X } from 'lucide-react';
import { signedUrls } from '../services/api';
import { label } from '../utils/format';

export const Logo = () => (
  <span className="logo"><span className="logo-mark"><Droplets size={20} /></span>AquaGuard</span>
);

export const Badge = ({ value, children }) => (
  <span className={`badge badge-${value}`}>{children || label(value)}</span>
);

export const PageHeader = ({ title, subtitle, children }) => (
  <header className="page-header">
    <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
    <div className="actions">{children}</div>
  </header>
);

export const StatCard = ({ icon: Icon, title, value, tone = 'blue', hint }) => (
  <div className="card stat">
    <span className={`stat-icon tone-${tone}`}><Icon size={22} /></span>
    <div><small>{title}</small><strong>{value ?? '—'}</strong>{hint && <em>{hint}</em>}</div>
  </div>
);

export const Card = ({ title, action, children, className = '' }) => (
  <section className={`card ${className}`}>
    {(title || action) && <div className="card-head"><h2>{title}</h2>{action}</div>}
    {children}
  </section>
);

export const Notice = ({ kind = 'info', children }) =>
  children ? <div className={`notice notice-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{children}</div> : null;

export const Loading = () => <div className="loading"><span className="spinner" />Loading…</div>;
export const Empty = ({ children }) => <p className="empty">{children}</p>;

export const Field = ({ label: text, children }) => (
  <label className="field"><span>{text}</span>{children}</label>
);

export const Table = ({ columns, rows, empty = 'No records found.' }) =>
  rows.length === 0 ? <Empty>{empty}</Empty> : (
    <div className="table-wrap">
      <table>
        <thead><tr>{columns.map((c) => <th key={c.title}>{c.title}</th>)}</tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>{columns.map((c) => <td key={c.title} data-label={c.title}>{c.render(row)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal card" role="dialog" aria-modal="true" aria-label={title}>
        <div className="card-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

// Private images need short-lived signed links.
export function Photos({ paths }) {
  const [urls, setUrls] = useState([]);
  const key = paths.join(',');
  useEffect(() => {
    let alive = true;
    if (key) signedUrls(key.split(',')).then((list) => alive && setUrls(list)).catch(() => alive && setUrls([]));
    return () => { alive = false; };
  }, [key]);
  if (!key) return null;
  return (
    <div className="photos">
      {urls.filter((u) => u.signedUrl).map((u) => (
        <a key={u.path} href={u.signedUrl} target="_blank" rel="noreferrer"><img src={u.signedUrl} alt="Report attachment" /></a>
      ))}
    </div>
  );
}

export function SearchBar({ search, onSearch, options, filter, onFilter }) {
  return (
    <div className="toolbar">
      <input type="search" placeholder="Search…" value={search} onChange={(e) => onSearch(e.target.value)} />
      {options && (
        <select value={filter} onChange={(e) => onFilter(e.target.value)} aria-label="Filter">
          <option value="">All</option>
          {options.map((o) => <option key={o} value={o}>{label(o)}</option>)}
        </select>
      )}
    </div>
  );
}

export const matches = (search, ...values) =>
  values.join(' ').toLowerCase().includes(search.trim().toLowerCase());
