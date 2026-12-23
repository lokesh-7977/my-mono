import { AxiosError, type AxiosRequestConfig } from "axios";

import { axiosInstance } from "./axios-instance";

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data?: T;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public statusCode: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Shared request wrapper for every api/<module>/<module>.api.ts file.
 * Unwraps the backend's { success, message, data } envelope and normalizes
 * any failure into ApiError, so individual modules never touch axios
 * directly or re-implement error handling.
 */
/**
 * Request validation failures come back as
 * { success: false, error: { name: "ZodError", message: "<JSON array of issues>" } }
 * rather than a top-level message; surface the first issue's human message.
 */
async function errorMessage(body: unknown): Promise<string | null> {
  if (!body || typeof body !== "object") return null;
  const { message, error } = body as { message?: unknown; error?: { name?: unknown; message?: unknown } };
  if (typeof message === "string" && message) return message;
  if (error?.name === "ZodError" && typeof error.message === "string") {
    try {
      const issues = await new Response(error.message).json() as { message?: string }[];
      if (issues[0]?.message) return issues[0].message;
    } catch {
      // Not JSON: fall through to the generic message.
    }
  }
  return null;
}

export async function apiRequest<T>(config: AxiosRequestConfig): Promise<T> {
  try {
    const res = await axiosInstance.request<ApiEnvelope<T>>(config);
    return res.data.data as T;
  } catch (err) {
    if (err instanceof AxiosError) {
      throw new ApiError(
        (await errorMessage(err.response?.data)) ?? "Request failed",
        err.response?.status ?? 500,
      );
    }

    throw err;
  }
}
