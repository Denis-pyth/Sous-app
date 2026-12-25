import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  type ReactNode,
} from 'react';
import {
  syncGuestDataToAccount,
  clearSyncedLocalData,
  resetGuestSyncCache,
} from '../lib/guestSync';
import { toFriendlyError } from '../lib/friendlyError';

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

export interface EmailSignInResult {
  ok: boolean;
  message?: string;
  error?: string;
}

interface AuthContextValue {
  session: AuthSession | null;
  user: AuthUser | null;
  isAuthenticated: boolean;
  loading: boolean;
  error: string | null;
  refreshSession: () => Promise<void>;
  signInWithProvider: (provider: 'google' | 'github') => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string) => Promise<EmailSignInResult>;
  signInAnonymously: () => Promise<void>;
  signOut: () => Promise<void>;
  isAnonymous: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchCsrfToken(): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/api/auth/csrf`, {
      credentials: 'include',
    });
  } catch {
    throw new Error(
      "Couldn't reach sign-in right now. Try again in a moment, or continue in Guest mode."
    );
  }
  if (!res.ok) {
    throw new Error('Could not start sign-in right now. Please try again in a moment.');
  }
  const data = (await res.json().catch(() => ({}))) as { csrfToken?: string };
  if (!data.csrfToken) {
    throw new Error('Sign-in is temporarily unavailable. Please try again shortly.');
  }
  return data.csrfToken;
}

export function AuthProvider({ children }: { children: ReactNode }) {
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
        return;
      }
      const data = (await res.json()) as AuthSession | null;
      if (data && data.user && data.user.id) {
        setSession(data);
        setUser(data.user);
      } else {
        setSession(null);
        setUser(null);
      }
    } catch {
      // Offline or server unreachable: continue in Local-First Guest Mode
      setSession(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  // Migrate local guest entries into the user's account once signed in
  useEffect(() => {
    if (!loading && user?.id) {
      void syncGuestDataToAccount(user.id);
    }
  }, [loading, user?.id]);

  const signInWithProvider = useCallback(async (provider: 'google' | 'github') => {
    setError(null);
    try {
      const csrfToken = await fetchCsrfToken();
      const callbackUrl = `${window.location.origin}/`;

      const form = document.createElement('form');
      form.method = 'POST';
      form.action = `${API_BASE_URL}/api/auth/signin/${provider}`;
      form.style.display = 'none';

      const csrfInput = document.createElement('input');
      csrfInput.type = 'hidden';
      csrfInput.name = 'csrfToken';
      csrfInput.value = csrfToken;
      form.appendChild(csrfInput);

      const callbackInput = document.createElement('input');
      callbackInput.type = 'hidden';
      callbackInput.name = 'callbackUrl';
      callbackInput.value = callbackUrl;
      form.appendChild(callbackInput);

      document.body.appendChild(form);
      form.submit();
    } catch (err) {
      const message = toFriendlyError(
        err,
        `Couldn't start ${provider === 'google' ? 'Google' : 'GitHub'} sign-in right now. Please try again.`
      );
      setError(message);
      throw new Error(message);
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    await signInWithProvider('google');
  }, [signInWithProvider]);

  const signInWithEmail = useCallback(async (rawEmail: string): Promise<EmailSignInResult> => {
    setError(null);
    const email = rawEmail.trim().toLowerCase();
    try {
      const csrfToken = await fetchCsrfToken();
      const body = new URLSearchParams({
        csrfToken,
        email,
        callbackUrl: `${window.location.origin}/`,
      });

      const res = await fetch(`${API_BASE_URL}/api/auth/signin/resend`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-Auth-Return-Redirect': '1',
        },
        credentials: 'include',
        body: body.toString(),
      });

      const data = await res.json().catch(() => ({} as { url?: string; error?: string }));
      if (!res.ok) {
        const msg = toFriendlyError(
          data.error,
          "Couldn't send a sign-in link right now. Try Google or GitHub, or try again shortly."
        );
        setError(msg);
        return { ok: false, error: msg };
      }

      if (typeof data.url === 'string' && data.url.includes('error=')) {
        const msg = "Couldn't send a sign-in link to that email. Please double-check it and try again.";
        setError(msg);
        return { ok: false, error: msg };
      }

      return {
        ok: true,
        message: `Check your inbox — we sent a sign-in link to ${email}.`,
      };
    } catch (err) {
      const msg = toFriendlyError(
        err,
        "Couldn't reach sign-in right now. Try again shortly, or continue in Guest mode."
      );
      setError(msg);
      return { ok: false, error: msg };
    }
  }, []);

  const signInAnonymously = useCallback(async () => {
    setError(null);
    setSession(null);
    setUser(null);
  }, []);

  const signOut = useCallback(async () => {
    setError(null);
    try {
      const csrfToken = await fetchCsrfToken();
      const body = new URLSearchParams({
        csrfToken,
        callbackUrl: `${window.location.origin}/`,
      });
      await fetch(`${API_BASE_URL}/api/auth/signout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-Auth-Return-Redirect': '1',
        },
        credentials: 'include',
        body: body.toString(),
      });
    } catch {
      // Ignore network error on sign-out and still clear local session state
    }
    resetGuestSyncCache();
    clearSyncedLocalData();
    setSession(null);
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      isAuthenticated: Boolean(user?.id),
      loading,
      error,
      refreshSession,
      signInWithProvider,
      signInWithGoogle,
      signInWithEmail,
      signInAnonymously,
      signOut,
      isAnonymous: !user?.id,
    }),
    [
      session,
      user,
      loading,
      error,
      refreshSession,
      signInWithProvider,
      signInWithGoogle,
      signInWithEmail,
      signInAnonymously,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}
