import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLive } from '../../hooks/useLive';
import { useAction } from '../../hooks/useAction';
import { getProfiles, setUser } from '../../services/api';
import { Badge, Card, Loading, matches, Notice, PageHeader, SearchBar, Table } from '../../components/ui';
import { dateTime } from '../../utils/format';

export default function Users() {
  const { user } = useAuth();
  const users = useLive(getProfiles);
  const { message, busy, act } = useAction();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');

  const change = async (u, role, suspended) => {
    if (!window.confirm(`Change access for ${u.full_name || 'this user'}?`)) return;
    await act(() => setUser(u.id, role, suspended), 'User updated.');
    users.reload();
  };

  if (users.loading) return <Loading />;
  const rows = (users.data || []).filter((u) => matches(search, u.full_name, u.phone) && (!filter || u.role === filter));

  return (
    <>
      <PageHeader title="Manage users" subtitle="Assign roles or suspend accounts." />
      <Notice kind={message.kind}>{message.text}</Notice>
      <Notice kind="error">{users.error}</Notice>
      <Card>
        <SearchBar search={search} onSearch={setSearch} options={['citizen', 'driver', 'admin']} filter={filter} onFilter={setFilter} />
        <Table rows={rows} columns={[
          { title: 'Name', render: (u) => u.full_name || '—' },
          { title: 'Phone', render: (u) => u.phone || '—' },
          { title: 'Joined', render: (u) => dateTime(u.created_at) },
          { title: 'Role', render: (u) => (
            <select value={u.role} disabled={busy || u.id === user.id} onChange={(e) => change(u, e.target.value, u.is_suspended)}>
              <option value="citizen">Citizen</option><option value="driver">Driver</option><option value="admin">Admin</option>
            </select>
          ) },
          { title: 'State', render: (u) => <Badge value={u.is_suspended ? 'cancelled' : 'available'}>{u.is_suspended ? 'Suspended' : 'Active'}</Badge> },
          { title: 'Action', render: (u) => (u.id === user.id ? 'You' : (
            <button className="btn btn-sm btn-ghost" disabled={busy} onClick={() => change(u, u.role, !u.is_suspended)}>{u.is_suspended ? 'Restore' : 'Suspend'}</button>
          )) },
        ]} />
      </Card>
    </>
  );
}
