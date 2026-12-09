import axios from "axios";
import { apiRequest, ApiError } from "../service/api-handler";
import { uploadEndpoints } from "./upload.endpoints";
import type { PresignUploadInput, PresignUploadResponse, UploadedMedia } from "./upload.types";

export { ApiError };

const bearer = (accessToken: string) => ({ Authorization: `Bearer ${accessToken}` });

/** Step 1: reserve a storage key and get a short-lived upload URL (any logged-in user). */
export async function presignUpload(input: PresignUploadInput, accessToken: string): Promise<PresignUploadResponse> {
  return apiRequest<PresignUploadResponse>({ url: uploadEndpoints.presign.endpoint, method: "POST", data: input, headers: bearer(accessToken) });
}

/**
 * Step 2: send the file straight to storage (Cloudflare R2), not through our API.
 * Plain axios: the presigned URL carries its own auth; no cookies, no envelope.
 */
export async function putToStorage(uploadUrl: string, file: File, headers: Record<string, string>, onProgress?: (percent: number) => void): Promise<void> {
  try {
    await axios.put(uploadUrl, file, {
      headers,
      onUploadProgress: (event) => event.total && onProgress?.(Math.round((event.loaded / event.total) * 100)),
    });
  } catch {
    throw new ApiError("The file could not be uploaded. Check your connection and try again.", 502);
  }
}

/** Step 3: the API checks the file landed with the declared size and type, then marks it uploaded. */
export async function confirmUpload(mediaId: string, accessToken: string): Promise<UploadedMedia> {
  const media = await apiRequest<{ id: string; url: string }>({ url: uploadEndpoints.confirm(mediaId).endpoint, method: "POST", headers: bearer(accessToken) });
  return { mediaId: media.id, url: media.url };
}
