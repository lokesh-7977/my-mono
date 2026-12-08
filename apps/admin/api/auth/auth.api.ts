import { apiRequest, ApiError } from "../service/api-handler";
import { authEndpoints } from "./auth.endpoints";
import type { AuthSession, GoogleLoginResponseData, SessionResponseData } from "./auth.types";

export { ApiError };

/**
 * Signs in with a Google ID token. The API sets the refreshToken cookie; its
 * response lacks id and role, so read them back from the new session.
 */
export async function googleLogin(idToken: string): Promise<AuthSession> {
  await apiRequest<GoogleLoginResponseData>({
    url: authEndpoints.google.endpoint,
    method: "POST",
    data: { idToken },
  });
  const session = await getSession();
  if (!session) throw new ApiError("Signed in, but the session could not be read.", 401);
  return session;
}

/**
 * The session for the refreshToken cookie, without rotating it, so it is safe
 * on every request. The cookie is shared with apps/web (same host), so a login
 * on either app shows up here. On the server there is no browser cookie jar:
 * pass the cookie header in.
 */
export async function getSession(cookieHeader?: string): Promise<AuthSession | null> {
  try {
    return await apiRequest<SessionResponseData>({
      url: authEndpoints.session.endpoint,
      headers: cookieHeader ? { Cookie: cookieHeader } : undefined,
    });
  } catch {
    return null;
  }
}

export async function logoutSession(accessToken: string): Promise<void> {
  await apiRequest<void>({
    url: authEndpoints.logout.endpoint,
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}
