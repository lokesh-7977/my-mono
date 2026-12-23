import { logger } from "../utils/logger.js";
import type {
    GoogleLoginRequest,
    ClientInfo,
    AuthUserResponse,
    LogoutData,
    MessageResponse,
    RefreshResponse,
} from "../types/index.js";
import { verifyGoogleToken } from "../lib/google.service.js";
import * as AuthRepository from "../repositories/auth.repository.js";
import { uuidv7 } from "uuidv7";
import * as JwtService from "../lib/jwt.service.js";
import argon2 from "argon2";
import { CustomError } from "../utils/custom-error.js";




const getSessionExpiry = (): Date => {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);
    return expiresAt;
};


export const googleLogin = async (
    data: GoogleLoginRequest,
    clientInfo: ClientInfo = {},
): Promise<AuthUserResponse> => {
    const googleUser = await verifyGoogleToken(data.idToken);

    let user = await AuthRepository.findByEmail(googleUser.email);

    if (!user) {
        user = await AuthRepository.create({
            id: uuidv7(),
            email: googleUser.email,
            name: googleUser.name ?? "",
            googleId: googleUser.id,
            avatarUrl: googleUser.picture,
        });

        logger.info(
            { userId: user.id, email: user.email },
            "Google user created",
        );
    }

    if (user.status !== "ACTIVE" || user.isDeleted) {
        logger.warn(
            {
                userId: user.id,
                status: user.status,
            },
            "Google login blocked for disabled account",
        );

        throw new CustomError("Account is disabled", 403);
    }

    const sessionId = uuidv7();

    const accessToken = await JwtService.signAccessToken({
        id: user.id,
        sessionId,
        role: user.role,
    });

    const refreshToken = await JwtService.signRefreshToken({
        id: user.id,
        sessionId,
        role: user.role,
    });

    const refreshTokenHash = await argon2.hash(refreshToken);

    await AuthRepository.createSession({
        id: sessionId,
        userId: user.id,
        refreshTokenHash,
        expiresAt: getSessionExpiry(),
        ipAddress: clientInfo.ipAddress,
        userAgent: clientInfo.userAgent,
    });

    logger.info(
        {
            userId: user.id,
            sessionId,
            role: user.role,
        },
        "Google login session created",
    );

    return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarUrl: user.avatarUrl,
        onboardingStatus: await AuthRepository.findOnboardingStatus(user.id),
        accessToken,
        refreshToken,
    };
};




/**
 * Revokes the session named by the refresh-token cookie, or by the access
 * token when there is no usable cookie. Never fails: logging out of a session
 * that is already gone still succeeds, so the caller can always clear the
 * cookie.
 */
export const logout = async (
    data: LogoutData,
): Promise<MessageResponse> => {
    let sessionId = data.sessionId;

    if (data.refreshToken) {
        try {
            sessionId = (await JwtService.verifyRefreshToken(data.refreshToken)).sessionId;
        } catch {
            // Expired or malformed cookie: fall back to the access token's session.
        }
    }

    const session = sessionId
        ? await AuthRepository.revokeSessionById(sessionId)
        : null;

    logger.info(
        { sessionId, revoked: Boolean(session) },
        "User logged out",
    );

    return {
        message: "Logged out successfully",
    };
};

/** How long a refresh token stays accepted after it has been rotated. */
export const REFRESH_GRACE_MS = 30_000;

/**
 * Checks a refresh token against its session and loads the user, so callers
 * always sign tokens with the user's current role. `current` is false when
 * the token was replaced by a rotation less than REFRESH_GRACE_MS ago.
 */
const loadRefreshSession = async (refreshToken: string) => {
    let payload;

    try {
        payload = await JwtService.verifyRefreshToken(refreshToken);
    } catch {
        logger.warn("Refresh failed: invalid or expired refresh token");
        throw new CustomError("Invalid or expired refresh token", 401);
    }

    const { id: userId, sessionId } = payload;
    const session = await AuthRepository.findSessionById(sessionId);

    if (!session || session.userId !== userId) {
        logger.warn({ userId, sessionId }, "Refresh failed: session not found");
        throw new CustomError("Invalid session", 401);
    }

    if (session.isRevoked) {
        logger.warn({ userId, sessionId }, "Refresh failed: session revoked");
        throw new CustomError("Session has been revoked", 401);
    }

    if (session.expiresAt <= new Date()) {
        logger.warn({ userId, sessionId }, "Refresh failed: session expired");
        throw new CustomError("Session has expired", 401);
    }

    const current = await argon2.verify(session.refreshTokenHash, refreshToken);

    if (!current) {
        const inGrace =
            session.previousRefreshTokenHash != null &&
            session.rotatedAt != null &&
            Date.now() - session.rotatedAt.getTime() <= REFRESH_GRACE_MS &&
            (await argon2.verify(session.previousRefreshTokenHash, refreshToken));

        if (!inGrace) {
            logger.warn({ userId, sessionId }, "Refresh failed: token hash mismatch");
            throw new CustomError("Invalid refresh token", 401);
        }
    }

    const user = await AuthRepository.findById(userId);

    if (!user || user.isDeleted || user.status !== "ACTIVE") {
        logger.warn(
            { userId, sessionId, status: user?.status },
            "Refresh failed: user missing or disabled",
        );
        throw new CustomError("Account is disabled", 401);
    }

    return { session, user, current };
};

/**
 * Issues a new access token signed with the user's current role and rotates
 * the refresh token. A request carrying the token that a concurrent request
 * has just rotated gets an access token but no new refresh token: the cookie
 * set by the other request is already the newest one.
 */
export const refresh = async (
    refreshToken: string,
): Promise<RefreshResponse> => {
    const { session, user, current } = await loadRefreshSession(refreshToken);
    const claims = { id: user.id, sessionId: session.id, role: user.role };
    const accessToken = await JwtService.signAccessToken(claims);

    if (!current) {
        logger.info(
            { userId: user.id, sessionId: session.id },
            "Refresh within rotation grace period",
        );
        return { accessToken };
    }

    const newRefreshToken = await JwtService.signRefreshToken(claims);
    const rotated = await AuthRepository.rotateSessionToken(
        session.id,
        session.refreshTokenHash,
        await argon2.hash(newRefreshToken),
        getSessionExpiry(),
    );

    if (!rotated) {
        return { accessToken };
    }

    logger.info(
        { userId: user.id, sessionId: session.id, role: user.role },
        "Refresh token rotated successfully",
    );

    return {
        accessToken,
        refreshToken: newRefreshToken,
    };
};

/** Non-rotating session check used on every page load. */
export const verifySession = async (refreshToken: string) => {
    const { session, user } = await loadRefreshSession(refreshToken);

    const accessToken = await JwtService.signAccessToken({
        id: user.id,
        sessionId: session.id,
        role: user.role,
    });

    return {
        user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            avatarUrl: user.avatarUrl,
            onboardingStatus: await AuthRepository.findOnboardingStatus(user.id),
        },
        accessToken,
    };
};

export const getCurrentUser = async (userId: string) => {
    const user = await AuthRepository.findById(userId);

    if (!user || user.isDeleted) {
        throw new CustomError("User not found", 404);
    }

    return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarUrl: user.avatarUrl,
        phone: user.phone ?? null,
        address: user.address ?? null,
        city: user.city ?? null,
        state: user.state ?? null,
        country: user.country ?? null,
        pinCode: user.pinCode ?? null,
        onboardingStatus: await AuthRepository.findOnboardingStatus(user.id),
    };
};


