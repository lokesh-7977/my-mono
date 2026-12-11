import type { UserRole, VendorVerificationStatus } from "@mono/database";

/**
 * Vendor onboarding status for routing (onboarding-profile-checklist.md §5):
 * null when the user has no vendor profile.
 */
export type OnboardingStatus = VendorVerificationStatus | null;

export interface CreateUserData {
  id: string;
  email: string;
  name: string;
  googleId: string;
  avatarUrl?: string | null;
}

export interface CreateSessionData {
  id: string;
  userId: string;
  refreshTokenHash: string;
  expiresAt: Date;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface GoogleLoginRequest {
  idToken: string;
}

export interface ClientInfo {
  userAgent?: string;
  ipAddress?: string;
}

export interface GoogleUserPayload {
  id: string;
  email: string;
  name?: string;
  picture?: string;
  emailVerified: boolean;
}

export interface AuthUserResponse {
  id: string;
  name: string | null;
  email: string;
  role: UserRole;
  avatarUrl: string | null;
  onboardingStatus: OnboardingStatus;
  accessToken: string;
  refreshToken: string;
}
export type LogoutData = {
  /** The refreshToken cookie, when sent. */
  refreshToken?: string;
  /** The session from a valid access token, when sent. */
  sessionId?: string;
};

export type MessageResponse = {
  message: string;
};

export type RefreshResponse = {
  accessToken: string;
  /** Absent when a concurrent refresh already rotated the token. */
  refreshToken?: string;
};