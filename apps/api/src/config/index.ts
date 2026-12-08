import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
    ALG: z.string().min(1, "ALG is required"),

    JWT_ACCESS_SECRET: z
        .string()
        .min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),

    JWT_REFRESH_SECRET: z
        .string()
        .min(32, "JWT_REFRESH_SECRET must be at least 32 characters"),

    ACCESS_TOKEN_EXPIRY: z.string().default("15m"),

    REFRESH_TOKEN_EXPIRY: z.string().default("7d"),

    GOOGLE_CLIENT_ID: z
        .string()
        .min(1, "GOOGLE_CLIENT_ID is required"),

    R2_ACCOUNT_ID: z.string().min(1, "R2_ACCOUNT_ID is required"),

    R2_ACCESS_KEY_ID: z.string().min(1, "R2_ACCESS_KEY_ID is required"),

    R2_SECRET_ACCESS_KEY: z
        .string()
        .min(1, "R2_SECRET_ACCESS_KEY is required"),

    R2_BUCKET: z.string().min(1, "R2_BUCKET is required"),

    R2_PUBLIC_URL: z
        .url("R2_PUBLIC_URL must be a valid URL")
        .transform((url) => url.replace(/\/+$/, "")),

    R2_PRESIGN_EXPIRY_SECONDS: z.coerce.number().int().positive().default(300),

    NODE_ENV: z
        .enum(["development", "production"])
        .default("development"),

    WEB_ORIGIN: z.string().default("http://localhost:3002"),
    ADMIN_ORIGIN: z.string().default("http://localhost:3001"),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
    console.error("Invalid environment variables:");
    console.error(z.treeifyError(parsedEnv.error));
    process.exit(1);
}

const config = parsedEnv.data;

export type Config = z.infer<typeof envSchema>;

export default config;