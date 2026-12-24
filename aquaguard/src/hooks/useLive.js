import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../supabase/client';

/**
 * Loads data, then reloads it whenever one of `tables` changes (Supabase Realtime).
 * `every` (ms) adds polling for data that signed-out visitors cannot subscribe to.
 */
export function useLive(loader, tables = [], deps = [], every = 0) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const latest = useRef(loader);
  latest.current = loader;
  const sequence = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++sequence.current; // ignore answers that arrive out of order
    try {
      const data = await latest.current();
      if (mine === sequence.current) setState({ data, error: '', loading: false });
    } catch (error) {
      if (mine === sequence.current) setState((s) => ({ ...s, error: error.message, loading: false }));
    }
  }, []);

  useEffect(() => {
    reload();
    let channel;
    if (tables.length) {
      channel = supabase.channel(`live-${Math.random().toString(36).slice(2)}`);
      tables.forEach((table) =>
        channel.on('postgres_changes', { event: '*', schema: 'public', table }, reload));
      channel.subscribe();
    }
    const timer = every ? setInterval(reload, every) : null;
    return () => {
      if (channel) supabase.removeChannel(channel);
      if (timer) clearInterval(timer);
    };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  return { ...state, reload };
}
