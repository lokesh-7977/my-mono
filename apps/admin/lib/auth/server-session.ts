import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/api/auth/auth.api";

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
