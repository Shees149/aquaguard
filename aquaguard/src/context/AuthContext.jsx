import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '../supabase/client';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined); // undefined = still checking
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    // Do not call Supabase inside this callback (it can deadlock); just store the session.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user?.id;

  const refreshProfile = useCallback(async () => {
    if (!userId) return setProfile(null);
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
    setProfile(data);
    setProfileError(error ? error.message : '');
  }, [userId]);

  useEffect(() => { refreshProfile(); }, [refreshProfile]);

  const value = {
    user: session?.user ?? null,
    profile: profile?.id === userId ? profile : null,
    profileError,
    loading: session === undefined || (Boolean(userId) && profile?.id !== userId && !profileError),
    refreshProfile,
    signOut: () => supabase.auth.signOut(),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
