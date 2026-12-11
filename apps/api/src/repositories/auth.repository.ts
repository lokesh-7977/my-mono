import { prisma } from "../utils/prisma.js";
import type { CreateUserData, CreateSessionData } from "../types/index.js";

export const create = async (data: CreateUserData) => {
    return prisma.user.create({
        data: {
            id: data.id,
            email: data.email,
            name: data.name,
            googleId: data.googleId,
            avatarUrl: data.avatarUrl,
        },
    });
};

export const createSession = async (data: CreateSessionData) => {
    return prisma.session.create({ data });
};

export const findByEmail = async (email: string) => {
    return prisma.user.findUnique({ where: { email } });
};

export const findById = async (id: string) => {
    return prisma.user.findUnique({ where: { id } });
};

/** The user's vendor profile status, or null when they have not started onboarding. */
export const findOnboardingStatus = async (userId: string) => {
    const profile = await prisma.vendorProfile.findUnique({
        where: { userId },
        select: { verificationStatus: true },
    });

    return profile?.verificationStatus ?? null;
};

/** Marks the session revoked. Returns null when it does not exist. */
export const revokeSessionById = async (sessionId: string) => {
    const { count } = await prisma.session.updateMany({
        where: { id: sessionId },
        data: { isRevoked: true },
    });

    return count > 0 ? { id: sessionId } : null;
};

export const findSessionById = async (
    sessionId: string,
) => {
    return prisma.session.findUnique({
        where: {
            id: sessionId,
        },
    });
};

/**
 * Stores the new refresh token hash and keeps the replaced one, so a request
 * that raced this rotation can still be answered during the grace period.
 * The update only applies when the stored hash is still the one that was
 * verified, so two concurrent rotations cannot both win.
 */
export const rotateSessionToken = async (
    sessionId: string,
    expectedHash: string,
    refreshTokenHash: string,
    expiresAt: Date,
) => {
    const { count } = await prisma.session.updateMany({
        where: { id: sessionId, refreshTokenHash: expectedHash },
        data: {
            refreshTokenHash,
            previousRefreshTokenHash: expectedHash,
            rotatedAt: new Date(),
            expiresAt,
        },
    });

    return count > 0;
};
