export type UserRole = "USER" | "VENDOR" | "ADMIN";

export interface AuthUser {
  id: string;
  name: string | null;
  email: string;
  role: UserRole;
  avatarUrl: string | null;
}

export interface AuthSession {
  user: AuthUser;
  accessToken: string;
}

/** POST /auth/google. It sets the refreshToken cookie; id and role are not included. */
export interface GoogleLoginResponseData {
  name: string | null;
  email: string;
  avatarUrl: string | null;
  accessToken: string;
}

/** GET /auth/session and POST /auth/refresh. */
export interface SessionResponseData {
  user: AuthUser;
  accessToken: string;
}
