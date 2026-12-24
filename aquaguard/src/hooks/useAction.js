import { useState } from 'react';

// Runs an admin action and records a success or error message.
export function useAction() {
  const [message, setMessage] = useState({ kind: '', text: '' });
  const [busy, setBusy] = useState(false);

  const act = async (action, success = 'Saved.') => {
    setBusy(true);
    setMessage({ kind: '', text: '' });
    try {
      const result = await action();
      setMessage({ kind: 'success', text: typeof success === 'function' ? success(result) : success });
      return true;
    } catch (error) {
      setMessage({ kind: 'error', text: error.message });
      return false;
    } finally {
      setBusy(false);
    }
  };

  return { message, busy, act };
}
