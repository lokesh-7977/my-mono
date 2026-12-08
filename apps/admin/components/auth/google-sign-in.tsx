"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GoogleLogin } from "@react-oauth/google";
import { useAuth } from "@/lib/auth/auth-context";

/** Google button; on success the session is set and the user goes to the dashboard. */
export function GoogleSignIn() {
  const { loginWithGoogle } = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  return (
    <div className="flex flex-col items-center gap-3">
      <GoogleLogin
        width="296"
        shape="pill"
        onSuccess={async ({ credential }) => {
          if (!credential) return setError("Google did not return a valid credential.");
          setError(null);
          setIsSigningIn(true);
          try {
            await loginWithGoogle(credential);
            router.replace("/");
            router.refresh();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Sign in failed.");
            setIsSigningIn(false);
          }
        }}
        onError={() => setError("Google sign-in was cancelled or failed.")}
      />
      {isSigningIn && <p className="text-sm text-zinc-500">Signing you in…</p>}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
