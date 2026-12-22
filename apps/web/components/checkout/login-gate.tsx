"use client";

import { Suspense, type ReactNode } from "react";
import { LogIn } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import type { AuthSession } from "@/api/auth/auth.types";
import { Skeleton } from "@/components/shared/skeleton";
import { useAuth, useSession } from "@/lib/auth/auth-context";

/** Shown in the form's place to someone who isn't logged in, e.g. after their session ran out. */
function LoginCard() {
  const { openLoginModal } = useAuth();
  return (
    <section className="flex flex-col items-start gap-3 rounded-xl border border-zinc-200 bg-white p-6">
      <h2 className="font-bricolage-grotesque text-lg font-bold text-foreground">Log in to continue your booking</h2>
      <p className="text-sm text-foreground/60">We need your account to hold this booking and send you its details. Your trek, dates and trekkers stay as they are.</p>
      <Button type="button" onClick={() => openLoginModal()} className="mt-1 h-11 rounded-lg px-6 font-bold">
        <LogIn /> Log in to continue
      </Button>
    </section>
  );
}

function Gate({ children }: { children: (session: AuthSession) => ReactNode }) {
  const session = useSession();
  return session ? children(session) : <LoginCard />;
}

/**
 * Renders `children` for a logged-in visitor, else a card to log in; after logging in, they appear in its place.
 * Waits for the login check with a shimmer, never showing the wrong state first.
 */
export function LoginGate({ children }: { children: (session: AuthSession) => ReactNode }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}
