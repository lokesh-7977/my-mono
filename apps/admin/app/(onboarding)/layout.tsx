import { requireOnboarding } from "@/lib/auth/server-session";

/** Becoming a vendor: signed-in trekkers only. The wizard renders its own FocusTopbar. */
export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  await requireOnboarding();
  return children;
}
