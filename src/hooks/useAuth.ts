import { useEffect, useState, useCallback } from 'react';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export interface AuthUser {
  id?: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

export interface AuthSession {
  user?: AuthUser | null;
  expires?: string;
}

export function useAuth() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/session`, {
        credentials: 'include',
      });
      if (!res.ok) {
        setSession(null);
        setUser(null);
        setLoading(false);
        return;
      }
      const data = (await res.json()) as AuthSession | null;
      if (data && data.user) {
        setSession(data);
        setUser(data.user);
      } else {
        setSession(null);
        setUser(null);
      }
    } catch {
      // Offline or server not started yet: operate smoothly in Local-First Guest Mode
      setSession(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const signInWithProvider = useCallback((provider: 'google' | 'github' | 'slack') => {
    setError(null);
    window.location.href = `${API_BASE_URL}/api/auth/signin/${provider}`;
  }, []);

  const signInWithGoogle = useCallback(() => {
    signInWithProvider('google');
  }, [signInWithProvider]);

  const signInWithEmail = useCallback(async (_email: string) => {
    setError('Email magic links are not enabled yet. Use Google or GitHub sign-in.');
  }, []);

  const signInAnonymously = useCallback(async () => {
    setError(null);
    setSession(null);
    setUser(null);
  }, []);

  const signOut = useCallback(async () => {
    setError(null);
    try {
      await fetch(`${API_BASE_URL}/api/auth/signout`, {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // ignore network error on signout
    }
    setSession(null);
    setUser(null);
  }, []);

  return {
    session,
    user,
    loading,
    error,
    refreshSession,
    signInWithProvider,
    signInAnonymously,
    signInWithGoogle,
    signInWithEmail,
    signOut,
    isAnonymous: !user,
  };
}
