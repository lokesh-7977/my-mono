import pino from "pino";

const redactPaths = [
    "password",
    "newPassword",
    "currentPassword",
    "accessToken",
    "refreshToken",
    "token",
    "otp",
    "req.headers.authorization",
    "req.headers.cookie",
];

/** Email addresses, and the user:password part of a connection string. */
const PERSONAL = /[^\s@"'`<>()]+@[^\s@"'`<>(),]+/g;

/**
 * What a log keeps of an error. pino writes an Error under any key but "err"
 * as {}, which hid the reason of every failure. Only these fields are kept:
 * an SDK error may also carry the whole request, with its tokens.
 */
export const describeError = (error: unknown): unknown => {
    if (!(error instanceof Error)) return error;

    const { code, statusCode, cause } = error as Error & { code?: unknown; statusCode?: unknown };
    const lines = error.message.split("\n").map((line) => line.trim()).filter(Boolean);
    // Prisma puts the query with its values between the first and the last line.
    const message = error.name.startsWith("PrismaClient") && lines.length > 2
        ? `${lines[0]} ${lines[lines.length - 1]}`
        : lines.join(" ");

    return {
        type: error.name,
        message: message.replace(PERSONAL, "[REDACTED]"),
        ...(code !== undefined && { code }),
        ...(statusCode !== undefined && { statusCode }),
        // The stack starts with the message again; keep only where it happened.
        stack: error.stack?.split("\n").filter((line) => /^\s+at /.test(line)).join("\n"),
        ...(cause instanceof Error && { cause: describeError(cause) }),
    };
};

const isProduction =
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL_ENV === "production" ||
    !!process.env.VERCEL;

const logger = pino({
    level: isProduction ? "warn" : process.env.LOG_LEVEL || "info",
    serializers: { error: describeError, err: describeError },
    redact: {
        paths: redactPaths,
        censor: "[REDACTED]",
    },
    ...(isProduction && {
        formatters: {
            level: (label) => ({ level: label }),
        },
    }),
});

export { logger };