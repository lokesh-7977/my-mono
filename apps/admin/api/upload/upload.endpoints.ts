export const uploadEndpoints = {
  presign: { key: "upload-presign", endpoint: "/upload/presign" },
  confirm: (mediaId: string) => ({ key: "upload-confirm", endpoint: `/upload/${encodeURIComponent(mediaId)}/confirm` }),
} as const;
