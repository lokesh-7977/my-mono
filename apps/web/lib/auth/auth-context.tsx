"use client";

import React, {
  createContext,
  use,
  useCallback,
  useContext,
  useState,
} from "react";

import { googleLogin, logoutSession } from "@/api/auth/auth.api";
import type { AuthSession } from "@/api/auth/auth.types";

interface AuthContextValue {
  /** The server's answer, possibly still on its way. Read it with useSession. */
  initialSession: Promise<AuthSession | null>;
  /** Set once the visitor logs in or out on this page; undefined until then. */
  changedSession: AuthSession | null | undefined;
  isLoginModalOpen: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  loginWithGoogle: (idToken: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: React.ReactNode;
  /** Session resolved server-side (see lib/auth/server-session.ts) and streamed
   * in, so the page doesn't wait for it and there is no client fetch. */
  initialSession: Promise<AuthSession | null>;
}

export function AuthProvider({
  children,
  initialSession,
}: AuthProviderProps) {
  const [changedSession, setChangedSession] = useState<
    AuthSession | null | undefined
  >(undefined);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  const openLoginModal = useCallback(() => setIsLoginModalOpen(true), []);
  const closeLoginModal = useCallback(() => setIsLoginModalOpen(false), []);

  const loginWithGoogle = useCallback(async (idToken: string) => {
    setChangedSession(await googleLogin(idToken));
    setIsLoginModalOpen(false);
  }, []);

  const logout = useCallback(async () => {
    const session =
      changedSession === undefined ? await initialSession : changedSession;
    if (session) {
      await logoutSession(session.accessToken).catch(() => {});
    }
    setChangedSession(null);
  }, [changedSession, initialSession]);

  return (
    <AuthContext.Provider
      value={{
        initialSession,
        changedSession,
        isLoginModalOpen,
        openLoginModal,
        closeLoginModal,
        loginWithGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/** Login actions and the login popup. Never waits; for who is logged in, use useSession. */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);

  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }

  return ctx;
}

/**
 * Who is logged in, or null. Suspends until the server's answer arrives, so
 * wrap the component in <Suspense>, as small as possible: everything inside it
 * shows the fallback meanwhile. Without one, the whole page waits.
 */
export function useSession(): AuthSession | null {
  const { initialSession, changedSession } = useAuth();

  return changedSession === undefined ? use(initialSession) : changedSession;
}
