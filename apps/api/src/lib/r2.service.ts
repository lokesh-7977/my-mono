import {
    DeleteObjectCommand,
    GetObjectCommand,
    CopyObjectCommand,
    HeadObjectCommand,
    PutObjectCommand,
    S3Client,
    S3ServiceException,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import config from "../config/index.js";

/**
 * Keys are stored in full (root included) on the Media row, so files stay
 * reachable if R2_ROOT changes later. The guard below keeps this app inside
 * its root: in a shared bucket, objects outside it are never touched.
 */
const ROOT_PREFIX = config.R2_ROOT ? `${config.R2_ROOT}/` : "";

/** Prefix a logical key ("avatar/<user>/<id>.png") with the app's root folder. */
export const rootedKey = (key: string): string => `${ROOT_PREFIX}${key}`;

const assertInsideRoot = (key: string): void => {
    if (!key.startsWith(ROOT_PREFIX)) {
        throw new Error(`Refusing R2 access outside the app root "${config.R2_ROOT}": ${key}`);
    }
};

const privateBucket = () => {
    if (!config.R2_PRIVATE_BUCKET || config.R2_PRIVATE_BUCKET === config.R2_BUCKET) throw new Error("Configure a separate private R2_PRIVATE_BUCKET for certificates");
    return config.R2_PRIVATE_BUCKET;
};

const r2 = new S3Client({
    region: "auto",
    // Newer AWS SDKs add a CRC32 checksum to every request by default. On a
    // presigned PUT that checksum is computed at signing time, over an empty
    // body ("AAAAAA=="), so R2 rejects the real file. Only send checksums when
    // an operation requires them.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    endpoint: `https://${config.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
        accessKeyId: config.R2_ACCESS_KEY_ID,
        secretAccessKey: config.R2_SECRET_ACCESS_KEY,
    },
});

export const presignPut = async (
    key: string,
    contentType: string,
    contentLength: number,
    privateFile = false,
): Promise<string> => {
    assertInsideRoot(key);
    return getSignedUrl(
        r2,
        new PutObjectCommand({
            Bucket: privateFile ? privateBucket() : config.R2_BUCKET,
            Key: key,
            ContentType: contentType,
            ContentLength: contentLength,
        }),
        {
            expiresIn: config.R2_PRESIGN_EXPIRY_SECONDS,
            // The presigner leaves content-type unsigned by default; sign it so
            // R2 rejects uploads whose Content-Type differs from the approved one.
            signableHeaders: new Set(["content-type"]),
        },
    );
};

export const headObject = async (
    key: string,
    privateFile = false,
): Promise<{ size: number; contentType?: string } | null> => {
    assertInsideRoot(key);
    try {
        const result = await r2.send(
            new HeadObjectCommand({ Bucket: privateFile ? privateBucket() : config.R2_BUCKET, Key: key }),
        );

        return {
            size: result.ContentLength ?? 0,
            contentType: result.ContentType,
        };
    } catch (error) {
        if (
            error instanceof S3ServiceException &&
            (error.name === "NotFound" ||
                error.$metadata.httpStatusCode === 404)
        ) {
            return null;
        }

        throw error;
    }
};

export const deleteObject = async (key: string, privateFile = false): Promise<void> => {
    assertInsideRoot(key);
    await r2.send(
        new DeleteObjectCommand({ Bucket: privateFile ? privateBucket() : config.R2_BUCKET, Key: key }),
    );
};

export const publicUrl = (key: string): string =>
    `${config.R2_PUBLIC_URL}/${key}`;

export const presignPrivateGet = async (key: string): Promise<string> => {
    assertInsideRoot(key);
    return getSignedUrl(r2, new GetObjectCommand({ Bucket: privateBucket(), Key: key }), { expiresIn: Math.min(config.R2_PRESIGN_EXPIRY_SECONDS, 300) });
};
export const copyToPrivate = async (oldKey: string, newKey: string) => {
    assertInsideRoot(oldKey); assertInsideRoot(newKey);
    await r2.send(new CopyObjectCommand({ Bucket: privateBucket(), Key: newKey, CopySource: `${config.R2_BUCKET}/${oldKey.split("/").map(encodeURIComponent).join("/")}` }));
};
