"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { getSession, googleLogin, logoutSession, ApiError } from "@/api/auth/auth.api";
import type { AuthSession, AuthUser } from "@/api/auth/auth.types";

interface AuthContextValue {
  user: AuthUser | null;
  accessToken: string | null;
  /**
   * A valid access token for an API call. The token from the server render
   * expires after 15 minutes; when it is close to expiry this renews it via
   * /auth/session (cookie-based, does not rotate the refresh token).
   * Throws ApiError(401) when the session is gone.
   */
  getAccessToken: () => Promise<string>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Renew this long before expiry, so a token never expires mid-request. */
const EXPIRY_MARGIN_MS = 60_000;

/** The JWT's exp claim in ms, or 0 when it can't be read (treated as expired). */
function tokenExpiry(token: string): number {
  try {
    const payload = JSON.parse(atob(token.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/"))) as { exp?: number };
    return (payload.exp ?? 0) * 1000;
  } catch {
    return 0;
  }
}

/** Seeded with the session resolved on the server (lib/auth/server-session.ts). */
export function AuthProvider({ children, initialSession }: { children: ReactNode; initialSession: AuthSession | null }) {
  const [session, setSession] = useState<AuthSession | null>(initialSession);
  /** One renewal at a time, shared by concurrent callers. */
  const renewal = useRef<Promise<string> | null>(null);

  const getAccessToken = useCallback(async () => {
    if (session && tokenExpiry(session.accessToken) - Date.now() > EXPIRY_MARGIN_MS) return session.accessToken;

    renewal.current ??= getSession()
      .then((next) => {
        setSession(next);
        if (!next) throw new ApiError("Your session has ended. Please sign in again.", 401);
        return next.accessToken;
      })
      .finally(() => {
        renewal.current = null;
      });
    return renewal.current;
  }, [session]);

  const loginWithGoogle = useCallback(async (idToken: string) => {
    setSession(await googleLogin(idToken));
  }, []);

  /** Ends the session on the API, which clears the shared cookie: web is logged out too. */
  const logout = useCallback(async () => {
    if (session) await logoutSession(session.accessToken).catch(() => {});
    setSession(null);
  }, [session]);

  return (
    <AuthContext.Provider
      value={{ user: session?.user ?? null, accessToken: session?.accessToken ?? null, getAccessToken, loginWithGoogle, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}

/** The signed-in user, for components that only render behind login. */
export function useUser(): AuthUser {
  const { user } = useAuth();
  if (!user) throw new Error("useUser must be used behind login");
  return user;
}
