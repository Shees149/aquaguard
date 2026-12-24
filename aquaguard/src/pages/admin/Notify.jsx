import { useLive } from '../../hooks/useLive';
import { useAction } from '../../hooks/useAction';
import { getProfiles, sendNotification } from '../../services/api';
import { Card, Field, Notice, PageHeader } from '../../components/ui';

export default function Notify() {
  const users = useLive(getProfiles);
  const { message, busy, act } = useAction();

  const send = async (event) => {
    event.preventDefault();
    const element = event.target;
    const f = Object.fromEntries(new FormData(element));
    const ok = await act(() => sendNotification(f.user || null, f.type, f.title.trim(), f.message.trim()), (n) => `Sent to ${n} user(s).`);
    if (ok) element.reset();
  };

  return (
    <>
      <PageHeader title="Send notifications" subtitle="Message one user or everyone." />
      <Card className="narrow">
        <form onSubmit={send}>
          <Field label="Recipient">
            <select name="user"><option value="">Everyone</option>{(users.data || []).map((u) => <option key={u.id} value={u.id}>{u.full_name || u.id} ({u.role})</option>)}</select>
          </Field>
          <Field label="Type">
            <select name="type"><option value="system">General</option><option value="rain">Rainfall warning</option><option value="flood">Flood warning</option><option value="tanker">Tanker</option><option value="leak">Leak</option></select>
          </Field>
          <Field label="Title"><input name="title" required maxLength={100} /></Field>
          <Field label="Message"><textarea name="message" rows={4} required maxLength={500} /></Field>
          <Notice kind={message.kind}>{message.text}</Notice>
          <Notice kind="error">{users.error}</Notice>
          <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Send notification'}</button>
        </form>
      </Card>
    </>
  );
}
