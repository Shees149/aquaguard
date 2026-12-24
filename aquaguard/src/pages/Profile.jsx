import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { updateRow } from '../services/api';
import { Card, Field, Notice, PageHeader } from '../components/ui';

export default function Profile() {
  const { user, profile, refreshProfile } = useAuth();
  const [message, setMessage] = useState({ kind: '', text: '' });

  const save = async (event) => {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.target));
    try {
      await updateRow('profiles', user.id, { full_name: form.full_name.trim(), phone: form.phone.trim() });
      await refreshProfile();
      setMessage({ kind: 'success', text: 'Profile saved.' });
    } catch (error) {
      setMessage({ kind: 'error', text: error.message });
    }
  };

  return (
    <>
      <PageHeader title="My profile" subtitle={user.email} />
      <Card className="narrow">
        <form onSubmit={save}>
          <Field label="Full name"><input name="full_name" defaultValue={profile.full_name} required maxLength={100} /></Field>
          <Field label="Phone"><input name="phone" defaultValue={profile.phone} maxLength={30} /></Field>
          <Notice kind={message.kind}>{message.text}</Notice>
          <button className="btn">Save changes</button>
        </form>
      </Card>
    </>
  );
}
