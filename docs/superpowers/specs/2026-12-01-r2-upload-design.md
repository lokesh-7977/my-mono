# Cloudflare R2 Uploads — Design

## Intent
Real file storage for the API. Clients upload images/videos/documents to Cloudflare R2; each upload is tracked in MongoDB (`Media`), and feature endpoints store the returned public URL in their existing URL fields (`avatarUrl`, `imageUrls`, `galleryImages`, `certificateUrl`, …).

## Goals / non-goals
- Goals: presigned direct-to-R2 upload, DB record per file, per-purpose type/size limits, owner-only confirm/delete.
- Non-goals: image resizing/transcoding, wiring uploads into each feature's existing endpoints (they keep accepting URL strings), orphan cleanup job, frontend.
- Anti-goal: file bytes flowing through the API server.

## Approaches
1. **Presigned PUT URL (chosen by user).** API validates + records PENDING, returns signed URL; browser PUTs to R2; client confirms. Big files skip server, fits Vercel limits.
2. Proxy multipart through API — rejected: all bytes through server, body-size limits, slow for video.

## Design
- **Deps:** `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner` in `apps/api`.
- **Env (validated in `config/index.ts`):** `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL` (public bucket domain / r2.dev URL), `R2_PRESIGN_EXPIRY_SECONDS` (default 300).
- **Client:** `lib/r2.service.ts` — S3Client with endpoint `https://<account>.r2.cloudflarestorage.com`, region `auto`; helpers `presignPut`, `headObject`, `deleteObject`, `publicUrl(key)`.
- **Prisma:** `enum MediaPurpose { AVATAR, REVIEW_IMAGE, TREK_COVER, TREK_GALLERY, TREK_VIDEO, PACKAGE_GALLERY, ITINERARY_IMAGE, CERTIFICATE, EXPERIENCE_PROOF, ICON }`, `enum MediaStatus { PENDING, UPLOADED }`, `model Media { id, ownerId → User, key @unique, url, purpose, mimeType, size, originalName, status, createdAt, updatedAt }`.
- **Purpose rules (my call):** images `image/jpeg|png|webp` ≤ 5 MB (icons also `image/svg+xml`, ≤ 1 MB); `TREK_VIDEO` `video/mp4|webm` ≤ 100 MB; `CERTIFICATE`/`EXPERIENCE_PROOF` images + `application/pdf` ≤ 10 MB. Trek/package/itinerary/icon purposes restricted to `VENDOR`/`ADMIN`.
- **Key format:** `<purpose-lowercase>/<userId>/<uuidv7>.<ext>` — ext derived from mimeType, never from client filename.
- **Routes** (`/api/upload`, all `authMiddleware`):
  - `POST /presign` body `{ fileName, mimeType, size, purpose }` → validates rules, creates PENDING Media, returns `{ mediaId, uploadUrl, key, url, expiresIn, headers: { "Content-Type" } }`. Signed with ContentType + ContentLength so R2 rejects mismatches.
  - `POST /{mediaId}/confirm` → owner only; `HeadObject` must exist and size match; sets UPLOADED; returns media.
  - `GET /{mediaId}` → owner or ADMIN.
  - `DELETE /{mediaId}` → owner or ADMIN; deletes R2 object then record.
- Standard slice: route / controller / service / repository / validator / types, `ApiResponse` + `CustomError`, mounted in `app.ts`.

## Left to builder
Exact OpenAPI examples, logging fields. User must create bucket, API token, enable public access/custom domain, and set bucket CORS to allow `PUT` from the frontend origin.
