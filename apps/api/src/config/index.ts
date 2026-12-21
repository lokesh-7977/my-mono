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

    /**
     * Bucket name. "<bucket>/<folder>" is also accepted and read as the bucket
     * plus R2_ROOT, so an existing bucket can host this app in a sub-folder.
     */
    R2_BUCKET: z.string().min(1, "R2_BUCKET is required"),

    /**
     * Folder inside the bucket that this app treats as its root, e.g. "v2-test".
     * Every key is created under it and nothing outside it is read, overwritten
     * or deleted. Empty = the bucket root. Overrides a folder given in R2_BUCKET.
     */
    R2_ROOT: z.string().optional(),
    R2_PRIVATE_BUCKET: z.string().regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/).optional(),

    R2_PUBLIC_URL: z
        .url("R2_PUBLIC_URL must be a valid URL")
        .transform((url) => url.replace(/\/+$/, "")),

    R2_PRESIGN_EXPIRY_SECONDS: z.coerce.number().int().positive().default(300),

    NODE_ENV: z
        .enum(["development", "production"])
        .default("development"),

    WEB_ORIGIN: z.string().default("http://localhost:3002"),
    ADMIN_ORIGIN: z.string().default("http://localhost:3001"),

    /**
     * Domain for the refreshToken cookie, e.g. ".scoutripper.com", so web and
     * admin on sibling subdomains share one login. Unset = host-only cookie.
     */
    COOKIE_DOMAIN: z.string().trim().min(1).optional(),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
    console.error("Invalid environment variables:");
    console.error(z.treeifyError(parsedEnv.error));
    process.exit(1);
}

const trimSlashes = (value: string) => value.trim().replace(/^\/+|\/+$/g, "");

/** Split "<bucket>/<folder>" and settle the root folder (R2_ROOT wins). */
const resolveR2 = (bucketSetting: string, rootSetting: string | undefined) => {
    const [bucket = "", ...folder] = trimSlashes(bucketSetting).split("/");
    const root = trimSlashes(rootSetting ?? folder.join("/"));

    if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket)) {
        console.error(`Invalid R2_BUCKET: "${bucket}" is not a valid bucket name (lowercase letters, digits, hyphens).`);
        process.exit(1);
    }

    return { R2_BUCKET: bucket, R2_ROOT: root };
};

const config = {
    ...parsedEnv.data,
    ...resolveR2(parsedEnv.data.R2_BUCKET, parsedEnv.data.R2_ROOT),
};

export type Config = typeof config;

export default config;