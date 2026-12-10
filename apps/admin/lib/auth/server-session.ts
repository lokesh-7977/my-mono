import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/api/auth/auth.api";
import { getVendorProfile } from "@/api/onboarding/onboarding.api";
import { ROLE_EDITABLE_STATUSES } from "@/api/onboarding/onboarding.types";
import { ONBOARDING_REVIEW_PATH } from "@/components/onboarding/onboarding-steps";

const ONBOARDING_PATH = "/onboarding";

/**
 * The signed-in user for this request, from the refreshToken cookie.
 *
 * The API sets that cookie for "localhost" (cookies ignore ports), so a login
 * on apps/web (:3002) is visible here on apps/admin (:3001) too. cache() makes
 * the layouts and pages of one request share a single API call.
 */
export const getServerSession = cache(async () => {
  const refreshToken = (await cookies()).get("refreshToken")?.value;
  if (!refreshToken) return null;
  return getSession(`refreshToken=${refreshToken}`);
});

/** For pages behind login: the session, or a redirect to /login. */
export async function requireSession() {
  const session = await getServerSession();
  if (!session) redirect("/login");
  return session;
}

/**
 * Vendor portal pages ((dashboard), (editor)). Trekkers (role USER) have not
 * become vendors yet, so they go to onboarding. Staff (ADMIN) may enter too.
 */
export async function requireVendor() {
  const session = await requireSession();
  if (session.user.role === "USER") redirect(await onboardingEntry(session.accessToken));
  return session;
}

/**
 * Where a trekker's onboarding starts: the wizard while the profile can still be
 * edited (none yet, DRAFT or REJECTED), the review page once it is submitted.
 */
async function onboardingEntry(accessToken: string) {
  const profile = await getVendorProfile(accessToken).catch(() => null);
  return profile && !ROLE_EDITABLE_STATUSES.includes(profile.verificationStatus) ? ONBOARDING_REVIEW_PATH : ONBOARDING_PATH;
}

/** The wizard itself: after submitting, the profile is locked, so the vendor goes to the review page (which shows the status). */
export async function requireEditableOnboarding() {
  const session = await requireOnboarding();
  if ((await onboardingEntry(session.accessToken)) === ONBOARDING_REVIEW_PATH) redirect(ONBOARDING_REVIEW_PATH);
  return session;
}

/** Onboarding is for trekkers becoming vendors; vendors and staff go to the dashboard. */
export async function requireOnboarding() {
  const session = await requireSession();
  if (session.user.role !== "USER") redirect("/");
  return session;
}
