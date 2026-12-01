import type { MediaPurpose, MediaStatus } from "@mono/database";

export type PresignUploadInput = {
  fileName: string;
  mimeType: string;
  size: number;
  purpose: MediaPurpose;
};

export type PresignUploadResponse = {
  mediaId: string;
  uploadUrl: string;
  key: string;
  url: string;
  expiresIn: number;
  headers: {
    "Content-Type": string;
  };
};

export type MediaResponse = {
  id: string;
  ownerId: string;
  key: string;
  url: string;
  purpose: MediaPurpose;
  mimeType: string;
  size: number;
  originalName: string;
  status: MediaStatus;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateMediaRepoInput = {
  id: string;
  ownerId: string;
  key: string;
  url: string;
  purpose: MediaPurpose;
  mimeType: string;
  size: number;
  originalName: string;
};
