"use client";

import React, {
  createContext,
  use,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";

import { getSession, googleLogin, logoutSession } from "@/api/auth/auth.api";
import type { AuthSession } from "@/api/auth/auth.types";

interface AuthContextValue {
  /** The server's answer, possibly still on its way. Read it with useSession. */
  initialSession: Promise<AuthSession | null>;
  /** Set once the visitor logs in or out on this page; undefined until then. */
  changedSession: AuthSession | null | undefined;
  isLoginModalOpen: boolean;
  /** Opens the login popup. `afterLogin` runs once the visitor has logged in (not if they close it). */
  openLoginModal: (afterLogin?: () => void) => void;
  closeLoginModal: () => void;
  loginWithGoogle: (idToken: string) => Promise<void>;
  logout: () => Promise<void>;
  /** Who is logged in, without suspending: for event handlers, e.g. a button that needs a login. */
  currentSession: () => Promise<AuthSession | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: React.ReactNode;
  /** Session resolved server-side (see lib/auth/server-session.ts) and streamed
   * in, so the page doesn't wait for it and there is no client fetch. */
  initialSession: Promise<AuthSession | null>;
}

/** Whether a JWT runs out within the next minute (or can't be read). */
function expiresSoon(token: string): boolean {
  try {
    const payload = token.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(payload)) as { exp?: number };
    return typeof exp !== "number" || exp * 1000 - Date.now() < 60_000;
  } catch {
    return true;
  }
}

export function AuthProvider({
  children,
  initialSession,
}: AuthProviderProps) {
  const [changedSession, setChangedSession] = useState<
    AuthSession | null | undefined
  >(undefined);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  /** What to do once the visitor logs in from the popup; dropped when it closes without a login. */
  const afterLoginRef = useRef<(() => void) | null>(null);

  const openLoginModal = useCallback((afterLogin?: () => void) => {
    afterLoginRef.current = afterLogin ?? null;
    setIsLoginModalOpen(true);
  }, []);
  const closeLoginModal = useCallback(() => {
    afterLoginRef.current = null;
    setIsLoginModalOpen(false);
  }, []);

  const loginWithGoogle = useCallback(async (idToken: string) => {
    setChangedSession(await googleLogin(idToken));
    setIsLoginModalOpen(false);
    const afterLogin = afterLoginRef.current;
    afterLoginRef.current = null;
    afterLogin?.();
  }, []);

  /**
   * The session, with an access token that is still good. Access tokens last minutes, so one given at page load
   * runs out on a page left open; then a new one is fetched with the refresh cookie (without rotating it).
   */
  const currentSession = useCallback(async () => {
    const session =
      changedSession === undefined ? await initialSession : changedSession;
    if (!session || !expiresSoon(session.accessToken)) return session;
    const fresh = await getSession();
    setChangedSession(fresh);
    return fresh;
  }, [changedSession, initialSession]);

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
        currentSession,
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
