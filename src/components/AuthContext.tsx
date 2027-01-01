import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  authFetch,
  clearSessionToken,
  getSessionToken,
  setSessionToken,
} from '../lib/firebase.ts';
import type { UserProfile } from '../lib/shared-types.ts';

interface AuthContextValue {
  profile: UserProfile | null;
  loading: boolean;
  error: string | null;
  adminNeedsPassword: boolean;
  login: (email: string, password: string) => Promise<UserProfile | null>;
  register: (
    fullName: string,
    email: string,
    password: string,
    confirmPassword: string,
  ) => Promise<UserProfile | null>;
  setupAdminPassword: (
    password: string,
    confirmPassword: string,
  ) => Promise<UserProfile | null>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateSession: (token: string, user: UserProfile) => void;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function parseJsonSafe(res: Response) {
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) return null;
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adminNeedsPassword, setAdminNeedsPassword] = useState(false);

  const checkSetupStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/setup-status');
      const data = await parseJsonSafe(res);
      if (res.ok && typeof data?.adminNeedsPassword === 'boolean') {
        setAdminNeedsPassword(data.adminNeedsPassword);
      }
    } catch {
      // Keep default false if status endpoint is unreachable
    }
  }, []);

  useEffect(() => {
    let active = true;
    checkSetupStatus().finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [checkSetupStatus]);

  const applySession = useCallback((token: string, user: UserProfile) => {
    setSessionToken(token);
    setProfile(user);
    setError(null);
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<UserProfile | null> => {
      setError(null);
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const data = await parseJsonSafe(res);
        if (!res.ok) {
          setError(data?.error || `Sign-in failed (HTTP ${res.status}).`);
          return null;
        }
        applySession(data.token, data.user);
        return data.user as UserProfile;
      } catch {
        setError('Could not connect to the server. Please check your connection and try again.');
        return null;
      }
    },
    [applySession],
  );

  const register = useCallback(
    async (
      fullName: string,
      email: string,
      password: string,
      confirmPassword: string,
    ): Promise<UserProfile | null> => {
      setError(null);
      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fullName, email, password, confirmPassword }),
        });
        const data = await parseJsonSafe(res);
        if (!res.ok) {
          setError(data?.error || `Registration failed (HTTP ${res.status}).`);
          return null;
        }
        applySession(data.token, data.user);
        return data.user as UserProfile;
      } catch {
        setError('Could not connect to the server. Please check your connection and try again.');
        return null;
      }
    },
    [applySession],
  );

  const setupAdminPassword = useCallback(
    async (password: string, confirmPassword: string): Promise<UserProfile | null> => {
      setError(null);
      try {
        const res = await fetch('/api/auth/setup-admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password, confirmPassword }),
        });
        const data = await parseJsonSafe(res);
        if (!res.ok) {
          setError(data?.error || `Admin setup failed (HTTP ${res.status}).`);
          return null;
        }
        setAdminNeedsPassword(false);
        applySession(data.token, data.user);
        return data.user as UserProfile;
      } catch {
        setError('Could not connect to the server. Please check your connection and try again.');
        return null;
      }
    },
    [applySession],
  );

  const signOutUser = useCallback(async () => {
    setError(null);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session regardless of network error
    }
    clearSessionToken();
    setProfile(null);
    void checkSetupStatus();
  }, [checkSetupStatus]);

  const refreshProfile = useCallback(async () => {
    if (!getSessionToken()) return;
    try {
      const res = await authFetch('/api/me');
      if (res.ok) {
        const data = await res.json();
        setProfile(data.user);
      }
    } catch {
      // Keep current profile on silent refresh error
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        profile,
        loading,
        error,
        adminNeedsPassword,
        login,
        register,
        setupAdminPassword,
        signOut: signOutUser,
        refreshProfile,
        updateSession: applySession,
        clearError: () => setError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider.');
  return ctx;
}
