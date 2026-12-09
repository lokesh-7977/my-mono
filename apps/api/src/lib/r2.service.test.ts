import { describe, expect, it, vi } from "vitest";

vi.mock("../config/index.js", () => ({
  default: {
    R2_ACCOUNT_ID: "acct",
    R2_ACCESS_KEY_ID: "key",
    R2_SECRET_ACCESS_KEY: "secret",
    R2_BUCKET: "bucket",
    R2_ROOT: "v2-test",
    R2_PUBLIC_URL: "https://cdn.example",
    R2_PRESIGN_EXPIRY_SECONDS: 300,
  },
}));

const { presignPut, headObject, deleteObject, rootedKey } = await import("./r2.service.js");

describe("presignPut", () => {
  it("signs content-type and content-length so R2 rejects mismatched uploads", async () => {
    const url = new URL(await presignPut("v2-test/avatar/u/m.png", "image/png", 1000));
    const signed = url.searchParams.get("X-Amz-SignedHeaders")?.split(";");

    expect(signed).toContain("content-type");
    expect(signed).toContain("content-length");
  });
});

describe("app root folder (R2_ROOT)", () => {
  it("prefixes logical keys with the root", () => {
    expect(rootedKey("avatar/u/m.png")).toBe("v2-test/avatar/u/m.png");
  });

  it("signs uploads inside the root, at the rooted path", async () => {
    const url = new URL(await presignPut(rootedKey("avatar/u/m.png"), "image/png", 1000));
    expect(url.pathname).toContain("/v2-test/avatar/u/m.png");
  });

  it("refuses to touch keys outside the root", async () => {
    await expect(presignPut("avatar/u/m.png", "image/png", 1000)).rejects.toThrow(/outside the app root/);
    await expect(headObject("treks/cover.png")).rejects.toThrow(/outside the app root/);
    await expect(deleteObject("treks/cover.png")).rejects.toThrow(/outside the app root/);
    // Sharing the first letters is not enough: "v2-testing/" is outside "v2-test/".
    await expect(deleteObject("v2-testing/x.png")).rejects.toThrow(/outside the app root/);
  });
});

describe("presigned PUT checksum", () => {
  it("carries no CRC32 checksum (one computed at signing time covers an empty body)", async () => {
    const url = new URL(await presignPut(rootedKey("avatar/u/m.jpg"), "image/jpeg", 1000));
    expect(url.searchParams.has("x-amz-checksum-crc32")).toBe(false);
    expect(url.searchParams.has("x-amz-sdk-checksum-algorithm")).toBe(false);
  });
});
