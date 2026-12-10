/** apps/docs/checklists/done/package/package-highlights-checklist.md */
import { beforeEach, describe, expect, it, vi } from "vitest";

const update = vi.fn(async (args: any) => args.data);
const findFirst = vi.fn(async () => null);

vi.mock("../utils/prisma.js", () => ({
  prisma: { package: { update, findFirst, findUnique: findFirst } },
}));

const { updatePackageInclusions, findPublicPackageDetail } = await import("./package.repository.js");
const { UpdatePackageInclusionsSchema } = await import("../validators/package.validator.js");

beforeEach(() => {
  update.mockClear();
  findFirst.mockClear();
});

describe("package highlights", () => {
  it("are edited in the inclusions step: up to 6 lines of 1-160 characters", () => {
    const h = UpdatePackageInclusionsSchema.shape.highlights;
    expect(h.safeParse(undefined).success).toBe(true);
    expect(h.safeParse(["Sunrise over Deo Tibba"]).success).toBe(true);
    expect(h.safeParse(Array(7).fill("x")).success).toBe(false);
    expect(h.safeParse(["x".repeat(161)]).success).toBe(false);
  });

  it("are saved and returned by the inclusions update", async () => {
    await updatePackageInclusions("p1", { highlights: ["Sunrise over Deo Tibba"] } as never);

    const args = update.mock.calls[0]![0] as any;
    expect(args.data).toEqual({ highlights: ["Sunrise over Deo Tibba"] });
    expect(args.select.highlights).toBe(true);
  });

  it("are read by the public package detail query", async () => {
    await findPublicPackageDetail("p1");

    const args = (findFirst.mock.calls[0] as any)[0];
    expect(args.select.highlights).toBe(true);
  });
});
