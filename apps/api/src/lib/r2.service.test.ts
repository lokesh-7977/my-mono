import { describe, expect, it, vi } from "vitest";

vi.mock("../config/index.js", () => ({
  default: {
    R2_ACCOUNT_ID: "acct",
    R2_ACCESS_KEY_ID: "key",
    R2_SECRET_ACCESS_KEY: "secret",
    R2_BUCKET: "bucket",
    R2_PUBLIC_URL: "https://cdn.example",
    R2_PRESIGN_EXPIRY_SECONDS: 300,
  },
}));

const { presignPut } = await import("./r2.service.js");

describe("presignPut", () => {
  it("signs content-type and content-length so R2 rejects mismatched uploads", async () => {
    const url = new URL(await presignPut("avatar/u/m.png", "image/png", 1000));
    const signed = url.searchParams.get("X-Amz-SignedHeaders")?.split(";");

    expect(signed).toContain("content-type");
    expect(signed).toContain("content-length");
  });
});
