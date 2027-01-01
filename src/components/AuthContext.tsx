import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  auth,
  authFetch,
  getGoogleRedirectResult,
  logOut,
  signInWithGoogle,
  signInWithGoogleRedirect,
} from '../lib/firebase.ts';
import type { UserProfile } from '../lib/shared-types.ts';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  loading: boolean;
  error: string | null;
  errorCode: string | null;
  signIn: () => Promise<UserProfile | null>;
  signInRedirect: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function formatFirebaseAuthError(err: unknown): { code: string; message: string } {
  const code = (err as { code?: string })?.code || '';
  const hostname = typeof window !== 'undefined' ? window.location.hostname : 'this domain';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return {
        code,
        message: 'Sign-in popup was closed before completing. Please try again.',
      };
    case 'auth/popup-blocked':
      return {
        code,
        message: 'Your browser blocked the sign-in popup. Please allow popups for this site and try again.',
      };
    case 'auth/cancelled-popup-request':
      return {
        code,
        message: 'Another sign-in window is already open. Close it and try again.',
      };
    case 'auth/unauthorized-domain':
      return {
        code,
        message: `This domain (${hostname}) is not authorized for Google Sign-In. Add it in Firebase Console under Authentication → Settings → Authorized domains.`,
      };
    case 'auth/operation-not-supported-in-this-environment':
    case 'auth/web-storage-unsupported':
      return {
        code,
        message: 'This browser or in-app webview blocks popup sign-in storage. Open this link in Chrome or Safari and try again.',
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: 'Network error while connecting to Google Sign-In. Check your internet connection, VPN, or firewall and try again.',
      };
    case 'auth/invalid-api-key':
      return {
        code,
        message: 'Firebase configuration is missing a valid API key in this deployment. Refresh or republish the app.',
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message: 'Google Sign-In is not enabled in Firebase Console → Authentication → Sign-in method.',
      };
    case 'auth/account-exists-with-different-credential':
      return {
        code,
        message: 'An account already exists with this email using a different sign-in provider.',
      };
    default:
      return {
        code,
        message: code
          ? `Sign-in could not be completed (${code}). Please try again.`
          : 'Sign-in could not be completed. Please try again.',
      };
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const inFlightProfiles = React.useRef<Map<string, Promise<UserProfile | null>>>(new Map());

  const setAuthError = useCallback((message: string | null, code: string | null = null) => {
    setError(message);
    setErrorCode(code);
  }, []);

  const loadProfile = useCallback(
    (user: FirebaseUser | null): Promise<UserProfile | null> => {
      if (!user) {
        setProfile(null);
        return Promise.resolve(null);
      }
      const existing = inFlightProfiles.current.get(user.uid);
      if (existing) {
        return existing;
      }

      const task = (async (): Promise<UserProfile | null> => {
        try {
          const token = await user.getIdToken();
          const res = await fetch('/api/me', {
            headers: { Authorization: `Bearer ${token}` },
          });
          const contentType = res.headers.get('content-type') || '';
          const data = contentType.includes('application/json') ? await res.json() : null;
          if (!res.ok) {
            setAuthError(
              data?.error || `Unable to verify account (HTTP ${res.status}).`,
              `http/${res.status}`,
            );
            setProfile(null);
            return null;
          }
          setProfile(data?.user ?? null);
          setAuthError(null, null);
          return data?.user ?? null;
        } catch {
          setAuthError('Could not connect to the verification server. Please try again.', 'network');
          setProfile(null);
          return null;
        } finally {
          inFlightProfiles.current.delete(user.uid);
        }
      })();

      inFlightProfiles.current.set(user.uid, task);
      return task;
    },
    [setAuthError],
  );

  useEffect(() => {
    let active = true;

    getGoogleRedirectResult()
      .then(async (cred) => {
        if (!active || !cred?.user) return;
        setFirebaseUser(cred.user);
        await loadProfile(cred.user);
      })
      .catch((err: unknown) => {
        if (!active) return;
        console.error('Redirect sign-in error:', err);
        const formatted = formatFirebaseAuthError(err);
        setAuthError(formatted.message, formatted.code);
      });

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      setFirebaseUser(user);
      await loadProfile(user);
      if (active) setLoading(false);
    });

    return () => {
      active = false;
      unsub();
    };
  }, [loadProfile, setAuthError]);

  const signIn = useCallback(async (): Promise<UserProfile | null> => {
    setAuthError(null, null);
    try {
      const cred = await signInWithGoogle();
      setFirebaseUser(cred.user);
      return await loadProfile(cred.user);
    } catch (err: unknown) {
      console.error('Sign-in error:', err);
      const formatted = formatFirebaseAuthError(err);
      setAuthError(formatted.message, formatted.code);
      return null;
    }
  }, [loadProfile, setAuthError]);

  const signInRedirect = useCallback(async (): Promise<void> => {
    setAuthError(null, null);
    try {
      await signInWithGoogleRedirect();
    } catch (err: unknown) {
      const formatted = formatFirebaseAuthError(err);
      setAuthError(formatted.message, formatted.code);
    }
  }, [setAuthError]);

  const signOutUser = useCallback(async () => {
    setAuthError(null, null);
    await logOut();
    setFirebaseUser(null);
    setProfile(null);
  }, [setAuthError]);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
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
        firebaseUser,
        profile,
        loading,
        error,
        errorCode,
        signIn,
        signInRedirect,
        signOut: signOutUser,
        refreshProfile,
        clearError: () => setAuthError(null, null),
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
