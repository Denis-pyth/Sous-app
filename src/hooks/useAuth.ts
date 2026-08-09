import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import type { Session, User } from '@supabase/supabase-js';

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (error) {
        setError("We couldn't verify your session — please try refreshing.");
        setLoading(false);
        return;
      }
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signInAnonymously = useCallback(async () => {
    setError(null);
    const { error } = await supabase.auth.signInAnonymously();
    if (error) {
      setError("We couldn't sign you in — try again?");
    }
  }, []);

  const signInWithGoogle = useCallback(async (
    withCalendar = false
  ) => {
    setError(null);
    const scopes = withCalendar
      ? 'https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/calendar.events'
      : undefined;

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        scopes,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
        redirectTo: window.location.origin,
      },
    });

    if (error) {
      setError("We couldn't start the Google sign-in — try again?");
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string) => {
    setError(null);
    const { error } = await supabase.auth.updateUser({ email });
    if (error) {
      setError("We couldn't link your email — try again?");
    }
  }, []);

  const signOut = useCallback(async () => {
    setError(null);
    await supabase.auth.signOut();
  }, []);

  return {
    session,
    user,
    loading,
    error,
    signInAnonymously,
    signInWithGoogle,
    signInWithEmail,
    signOut,
    isAnonymous: user?.is_anonymous ?? false,
  };
}
