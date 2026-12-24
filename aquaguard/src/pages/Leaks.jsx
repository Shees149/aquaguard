import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLive } from '../hooks/useLive';
import { checkImages, createLeak, getLeaks } from '../services/api';
import LocationPicker from '../components/LocationPicker';
import { Badge, Card, Empty, Field, Loading, matches, Notice, PageHeader, Photos, SearchBar } from '../components/ui';
import { dateTime, label, LEAK_CATEGORIES, LEAK_STATUSES } from '../utils/format';

export default function Leaks() {
  const { user } = useAuth();
  const reports = useLive(() => getLeaks(user.id), ['leak_reports'], [user.id]);
  const [point, setPoint] = useState(null);
  const [state, setState] = useState({ busy: false, error: '', done: '' });
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    const element = event.target;
    const data = new FormData(element);
    const files = data.getAll('images').filter((f) => f.size > 0);
    const problem = !point ? 'Choose the location on the map.' : checkImages(files, 3);
    if (problem) return setState({ busy: false, error: problem, done: '' });

    setState({ busy: true, error: '', done: '' });
    try {
      const saved = await createLeak({
        category: data.get('category'),
        street: data.get('street').trim(),
        area: data.get('area').trim(),
        description: data.get('description').trim(),
        lat: point.lat,
        lng: point.lng,
      }, files, user.id);
      element.reset();
      setPoint(null);
      setState({ busy: false, error: '', done: `Complaint submitted. Your report ID is ${saved.report_code}.` });
      reports.reload();
    } catch (error) {
      setState({ busy: false, error: error.message, done: '' });
    }
  };

  const list = (reports.data || []).filter((r) =>
    matches(search, r.report_code, r.street, r.area, r.description) && (!filter || r.status === filter));

  return (
    <>
      <PageHeader title="Report water leaks" subtitle="Report leakage, broken pipes, overflow or wastage." />
      <div className="grid grid-2">
        <Card title="New complaint">
          <form onSubmit={submit}>
            <Field label="Problem type">
              <select name="category">{Object.entries(LEAK_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </Field>
            <div className="grid grid-2 tight">
              <Field label="Street *"><input name="street" required minLength={2} maxLength={150} /></Field>
              <Field label="Area *"><input name="area" required minLength={2} maxLength={150} /></Field>
            </div>
            <LocationPicker value={point} onChange={setPoint} />
            <Field label="Description * (at least 10 characters)"><textarea name="description" rows={3} required minLength={10} maxLength={1000} /></Field>
            <Field label="Photos (up to 3, 5 MB each)"><input name="images" type="file" multiple accept="image/jpeg,image/png,image/webp" /></Field>
            <Notice kind="error">{state.error}</Notice>
            <Notice kind="success">{state.done}</Notice>
            <button className="btn btn-block" disabled={state.busy}>{state.busy ? 'Submitting…' : 'Submit complaint'}</button>
          </form>
        </Card>

        <Card title="My complaint history">
          <SearchBar search={search} onSearch={setSearch} options={LEAK_STATUSES} filter={filter} onFilter={setFilter} />
          {reports.loading && <Loading />}
          <Notice kind="error">{reports.error}</Notice>
          {!reports.loading && list.length === 0 && <Empty>No complaints to show.</Empty>}
          {list.map((r) => (
            <article className="item" key={r.id}>
              <div className="card-head"><strong>{r.report_code} · {LEAK_CATEGORIES[r.category]}</strong><Badge value={r.status} /></div>
              <small>{r.street}, {r.area} · {dateTime(r.created_at)}</small>
              <p>{r.description}</p>
              <div className="progress" title={label(r.status)}>
                {LEAK_STATUSES.map((s, i) => <span key={s} className={i <= LEAK_STATUSES.indexOf(r.status) ? 'on' : ''} />)}
              </div>
              {r.admin_note && <Notice>Team note: {r.admin_note}</Notice>}
              <Photos paths={r.image_paths} />
            </article>
          ))}
        </Card>
      </div>
    </>
  );
}
