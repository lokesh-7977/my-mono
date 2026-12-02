import {
    DeleteObjectCommand,
    HeadObjectCommand,
    PutObjectCommand,
    S3Client,
    S3ServiceException,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import config from "../config/index.js";

const r2 = new S3Client({
    region: "auto",
    endpoint: `https://${config.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
        accessKeyId: config.R2_ACCESS_KEY_ID,
        secretAccessKey: config.R2_SECRET_ACCESS_KEY,
    },
});

export const presignPut = (
    key: string,
    contentType: string,
    contentLength: number,
): Promise<string> =>
    getSignedUrl(
        r2,
        new PutObjectCommand({
            Bucket: config.R2_BUCKET,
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

export const headObject = async (
    key: string,
): Promise<{ size: number; contentType?: string } | null> => {
    try {
        const result = await r2.send(
            new HeadObjectCommand({ Bucket: config.R2_BUCKET, Key: key }),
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

export const deleteObject = async (key: string): Promise<void> => {
    await r2.send(
        new DeleteObjectCommand({ Bucket: config.R2_BUCKET, Key: key }),
    );
};

export const publicUrl = (key: string): string =>
    `${config.R2_PUBLIC_URL}/${key}`;
