// Admin access checklist §2 (role from the user, not the old token), §5
// (logout without a valid access token) and §7 (refresh rotation grace).
import argon2 from "argon2";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../config/index.js", () => ({
  default: {
    ALG: "HS256",
    JWT_ACCESS_SECRET: "test-access-secret-0000000000000000",
    JWT_REFRESH_SECRET: "test-refresh-secret-000000000000000",
    ACCESS_TOKEN_EXPIRY: "15m",
    REFRESH_TOKEN_EXPIRY: "7d",
    GOOGLE_CLIENT_ID: "test",
    NODE_ENV: "development",
  },
}));

vi.mock("../repositories/auth.repository.js", () => ({
  create: vi.fn(),
  createSession: vi.fn(),
  findByEmail: vi.fn(),
  findById: vi.fn(),
  findOnboardingStatus: vi.fn(async () => null),
  findSessionById: vi.fn(),
  revokeSessionById: vi.fn(async (id: string) => ({ id })),
  rotateSessionToken: vi.fn(async () => true),
}));

const Repo = await import("../repositories/auth.repository.js");
const Jwt = await import("../lib/jwt.service.js");
const { refresh, verifySession, logout, getCurrentUser, REFRESH_GRACE_MS } = await import("./auth.service.js");

const user = (over: Record<string, unknown> = {}) => ({
  id: "u1", name: "Asha", email: "a@x.test", role: "VENDOR", avatarUrl: null,
  status: "ACTIVE", isDeleted: false, ...over,
});

/** A USER-role refresh token whose session is stored with its hash. */
const sessionFor = async (over: Record<string, unknown> = {}) => {
  const token = await Jwt.signRefreshToken({ id: "u1", sessionId: "s1", role: "USER" });
  vi.mocked(Repo.findSessionById).mockResolvedValue({
    id: "s1", userId: "u1", refreshTokenHash: await argon2.hash(token),
    previousRefreshTokenHash: null, rotatedAt: null, isRevoked: false,
    expiresAt: new Date(Date.now() + 60_000), ipAddress: null, userAgent: null, ...over,
  } as never);
  return token;
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(Repo.findById).mockResolvedValue(user() as never);
});

it("returns saved checkout defaults and null for missing profile fields", async () => {
  vi.mocked(Repo.findById).mockResolvedValue(user({ phone: "+919876543210", city: "Jaipur" }) as never);
  await expect(getCurrentUser("u1")).resolves.toMatchObject({
    phone: "+919876543210", city: "Jaipur", address: null, state: null, country: null, pinCode: null,
  });
});

describe("token renewal uses the user's current role", () => {
  it("refresh signs both tokens with the stored role", async () => {
    const result = await refresh(await sessionFor());
    expect((await Jwt.verifyAccessToken(result.accessToken)).role).toBe("VENDOR");
    expect((await Jwt.verifyRefreshToken(result.refreshToken!)).role).toBe("VENDOR");
    expect(Repo.rotateSessionToken).toHaveBeenCalledOnce();
  });

  it("session check signs the access token with the stored role", async () => {
    const result = await verifySession(await sessionFor());
    expect((await Jwt.verifyAccessToken(result.accessToken)).role).toBe("VENDOR");
    expect(result.user.role).toBe("VENDOR");
  });

  it("rejects renewal for a blocked user", async () => {
    vi.mocked(Repo.findById).mockResolvedValue(user({ status: "BLOCKED" }) as never);
    await expect(refresh(await sessionFor())).rejects.toMatchObject({ statusCode: 401 });
  });
});

describe("refresh rotation grace period", () => {
  it("accepts the replaced token shortly after rotation without rotating again", async () => {
    const old = await Jwt.signRefreshToken({ id: "u1", sessionId: "s1", role: "ADMIN" });
    await sessionFor({
      previousRefreshTokenHash: await argon2.hash(old),
      rotatedAt: new Date(Date.now() - 1_000),
    });
    const result = await refresh(old);
    expect(result.accessToken).toBeTruthy();
    expect(result.refreshToken).toBeUndefined();
    expect(Repo.rotateSessionToken).not.toHaveBeenCalled();
  });

  it("rejects the replaced token after the grace period", async () => {
    const old = await Jwt.signRefreshToken({ id: "u1", sessionId: "s1", role: "ADMIN" });
    await sessionFor({
      previousRefreshTokenHash: await argon2.hash(old),
      rotatedAt: new Date(Date.now() - REFRESH_GRACE_MS - 1_000),
    });
    await expect(refresh(old)).rejects.toMatchObject({ statusCode: 401 });
  });
});

describe("logout", () => {
  it("revokes the session named by the refresh cookie", async () => {
    await logout({ refreshToken: await sessionFor() });
    expect(Repo.revokeSessionById).toHaveBeenCalledWith("s1");
  });

  it("falls back to the access token's session for a bad cookie", async () => {
    await logout({ refreshToken: "not-a-jwt", sessionId: "s2" });
    expect(Repo.revokeSessionById).toHaveBeenCalledWith("s2");
  });

  it("succeeds when the session is already gone", async () => {
    vi.mocked(Repo.revokeSessionById).mockResolvedValueOnce(null);
    await expect(logout({ sessionId: "gone" })).resolves.toMatchObject({ message: "Logged out successfully" });
  });
});

// onboarding-profile-checklist.md §5: the admin routes from the session.
describe("onboarding status in the session", () => {
  it("is null without a vendor profile", async () => {
    const result = await verifySession(await sessionFor());
    expect(result.user.onboardingStatus).toBeNull();
  });

  it("returns the vendor profile status with the current role", async () => {
    vi.mocked(Repo.findOnboardingStatus).mockResolvedValueOnce("APPROVED");
    const result = await verifySession(await sessionFor());
    expect(result.user).toMatchObject({ role: "VENDOR", onboardingStatus: "APPROVED" });
    expect((await Jwt.verifyAccessToken(result.accessToken)).role).toBe("VENDOR");
  });

  it("is on /me too", async () => {
    vi.mocked(Repo.findOnboardingStatus).mockResolvedValueOnce("REJECTED");
    await expect(getCurrentUser("u1")).resolves.toMatchObject({ onboardingStatus: "REJECTED" });
  });
});
