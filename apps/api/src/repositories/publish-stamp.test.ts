/** "New" badge needs Package.publishedAt (package-tagging-checklist.md §4.2). */
import { describe, expect, it, vi } from "vitest";

const update = vi.fn(async (args: any) => args.data);
vi.mock("../utils/prisma.js", () => ({ prisma: { package: { update } } }));

const { publishPackage } = await import("./package.repository.js");

describe("publishPackage", () => {
  it("stamps publishedAt the first time", async () => {
    await publishPackage("p1", true);
    expect(update.mock.calls.at(-1)![0].data).toEqual({ status: "PUBLISHED", publishedAt: expect.any(Date) });
  });

  it("keeps the original publishedAt on re-publish", async () => {
    await publishPackage("p1", false);
    expect(update.mock.calls.at(-1)![0].data).toEqual({ status: "PUBLISHED" });
  });
});
