"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { googleLogin, logoutSession } from "@/api/auth/auth.api";
import type { AuthSession, AuthUser } from "@/api/auth/auth.types";

interface AuthContextValue {
  user: AuthUser | null;
  accessToken: string | null;
  loginWithGoogle: (idToken: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Seeded with the session resolved on the server (lib/auth/server-session.ts). */
export function AuthProvider({ children, initialSession }: { children: ReactNode; initialSession: AuthSession | null }) {
  const [session, setSession] = useState<AuthSession | null>(initialSession);

  const loginWithGoogle = useCallback(async (idToken: string) => {
    setSession(await googleLogin(idToken));
  }, []);

  /** Ends the session on the API, which clears the shared cookie: web is logged out too. */
  const logout = useCallback(async () => {
    if (session) await logoutSession(session.accessToken).catch(() => {});
    setSession(null);
  }, [session]);

  return (
    <AuthContext.Provider value={{ user: session?.user ?? null, accessToken: session?.accessToken ?? null, loginWithGoogle, logout }}>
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
