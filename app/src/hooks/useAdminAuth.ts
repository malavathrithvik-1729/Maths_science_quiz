import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export function useAdminAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;

    const verifyAdmin = async (nextSession: Session | null) => {
      if (!nextSession?.user) {
        if (mounted) {
          setSession(null);
          setIsAdmin(false);
          setLoading(false);
        }
        return;
      }

      const { data, error } = await supabase
        .from('admin_users')
        .select('user_id')
        .eq('user_id', nextSession.user.id)
        .maybeSingle();

      if (!mounted) return;
      setSession(nextSession);
      if (error || !data) {
        setIsAdmin(false);
      } else {
        setIsAdmin(true);
      }
      setLoading(false);
    };

    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        // Clear stale/invalid refresh token from local storage so it doesn't loop 400s
        void supabase.auth.signOut({ scope: 'local' });
        void verifyAdmin(null);
        return;
      }
      void verifyAdmin(data.session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'SIGNED_OUT') {
        void verifyAdmin(null);
        return;
      }
      void verifyAdmin(nextSession);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    setAuthError(null);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setAuthError(error.message);
      return false;
    }
    if (data.user) {
      const { data: adminRow } = await supabase
        .from('admin_users')
        .select('user_id')
        .eq('user_id', data.user.id)
        .maybeSingle();
      if (!adminRow) {
        setAuthError('This account is not authorized as a Quiz Administrator.');
        await supabase.auth.signOut();
        return false;
      }
      setIsAdmin(true);
    }
    return true;
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setIsAdmin(false);
  };

  return {
    session,
    user: session?.user ?? null,
    isAdmin,
    loading,
    authError,
    signIn,
    signOut,
  };
}
