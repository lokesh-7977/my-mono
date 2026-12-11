import { type Context } from "hono";
import type {
    GoogleLoginRequest,
    ClientInfo
} from "../types/index.js";

import * as AuthService from "../services/auth.service.js"
import * as setRefresh from "../helper/jwt.helper.js"
import ApiResponse from "../utils/api-response.js";
import { CustomError } from "../utils/custom-error.js";
import { logger } from "../utils/logger.js";
import { getCookie } from "hono/cookie";


const getClientInfo = (c: Context): ClientInfo => ({
    userAgent: c.req.header("user-agent"),
    ipAddress: c.req.header("x-forwarded-for") || c.req.header("x-real-ip"),
});




export const googleLogin = async (c: Context): Promise<Response> => {
    try {
        const body = await c.req.json<GoogleLoginRequest>();
        const clientInfo = getClientInfo(c);

        const result = await AuthService.googleLogin(body, clientInfo);

        setRefresh.setRefreshTokenCookie(c, result.refreshToken);

        logger.info(
            { userId: result.id, email: result.email },
            "Google login successful",
        );

        return ApiResponse.success(
            "Google login successful",
            {
                id: result.id,
                name: result.name,
                email: result.email,
                role: result.role,
                avatarUrl: result.avatarUrl,
                onboardingStatus: result.onboardingStatus,
                accessToken: result.accessToken,
            },
        ).send(c);
    } catch (error) {
        logger.error({ error }, "Google login failed");

        if (error instanceof CustomError) {
            return ApiResponse.error(
                error.message,
                error.statusCode,
            ).send(c);
        }

        return ApiResponse.error(
            "Invalid Google token",
            401,
        ).send(c);
    }
};


export const getSession = async (c: Context): Promise<Response> => {
    try {
        const refreshToken = getCookie(c, "refreshToken");

        if (!refreshToken) {
            return ApiResponse.error(
                "No active session",
                401,
            ).send(c);
        }

        const result = await AuthService.verifySession(refreshToken);

        return ApiResponse.success(
            "Session verified",
            result,
        ).send(c);
    } catch (error) {
        if (error instanceof CustomError) {
            return ApiResponse.error(
                error.message,
                error.statusCode,
            ).send(c);
        }

        return ApiResponse.error(
            "Unable to verify session",
            401,
        ).send(c);
    }
};


export const getCurrentUser = async (c: Context): Promise<Response> => {
    try {
        const userId = c.get("userId") as string | undefined;

        if (!userId) {
            return ApiResponse.error(
                "Unauthorized",
                401,
            ).send(c);
        }

        const user = await AuthService.getCurrentUser(userId);

        return ApiResponse.success(
            "Current user fetched successfully",
            user,
        ).send(c);
    } catch (error) {
        logger.error({ error }, "Fetching current user failed");

        if (error instanceof CustomError) {
            return ApiResponse.error(
                error.message,
                error.statusCode,
            ).send(c);
        }

        return ApiResponse.error(
            "An error occurred while fetching current user",
            500,
        ).send(c);
    }
};


/**
 * Works with an expired or missing access token: the session is found from
 * the refreshToken cookie (or a valid access token), and the cookie is always
 * cleared, so a reload after logout stays logged out.
 */
export const logout = async (
    c: Context,
): Promise<Response> => {
    const refreshToken = getCookie(c, "refreshToken");

    // Clear before building the response, so the header is always sent.
    setRefresh.clearRefreshTokenCookie(c);

    try {
        await AuthService.logout({
            refreshToken,
            sessionId: c.get("sessionId") as string | undefined,
        });
    } catch (error) {
        logger.error({ error }, "Logout: session revoke failed");
    }

    return ApiResponse.success("Logged out successfully").send(c);
};


export const refresh = async (
    c: Context,
): Promise<Response> => {
    try {
        const refreshToken = getCookie(
            c,
            "refreshToken",
        );

        if (!refreshToken) {
            logger.warn(
                "Token refresh attempted without refresh token",
            );

            return ApiResponse.error(
                "Refresh token missing",
                401,
            ).send(c);
        }

        const result = await AuthService.refresh(
            refreshToken,
        );

        if (result.refreshToken) {
            setRefresh.setRefreshTokenCookie(
                c,
                result.refreshToken,
            );
        }

        logger.info(
            "Token refreshed successfully",
        );

        return ApiResponse.success(
            "Token refreshed successfully",
            {
                accessToken: result.accessToken,
            },
        ).send(c);
    } catch (error) {
        logger.error(
            { error },
            "Token refresh failed",
        );

        if (error instanceof CustomError) {
            return ApiResponse.error(
                error.message,
                error.statusCode,
            ).send(c);
        }

        return ApiResponse.error(
            "An error occurred while refreshing token",
            500,
        ).send(c);
    }
};


