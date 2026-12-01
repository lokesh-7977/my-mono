import { describe, expect, it, vi } from "vitest";

const findUnique = vi.fn(async () => null);
const findFirst = vi.fn(async () => null);

vi.mock("../utils/prisma.js", () => ({
  prisma: { masterTrek: { findUnique, findFirst } },
}));

const Repo = await import("./master-trek.repository.js");

const SAFE_CREATOR = { select: { id: true, name: true, avatarUrl: true } };

const includeOf = () => {
  const call = [...findUnique.mock.calls, ...findFirst.mock.calls].at(-1) as unknown as [
    { include?: Record<string, unknown> },
  ];
  return call[0].include;
};

describe("master trek creator is limited to public fields", () => {
  it.each([
    ["getCompleteMasterTrek", () => Repo.getCompleteMasterTrek("t1")],
    ["getMasterTrekByIdAdmin", () => Repo.getMasterTrekByIdAdmin("t1")],
    ["getMasterTrekByIdVendor", () => Repo.getMasterTrekByIdVendor("t1")],
  ])("%s selects only id, name, avatarUrl of createdBy", async (_name, call) => {
    findUnique.mockClear();
    findFirst.mockClear();

    await (call as () => Promise<unknown>)();

    expect(includeOf()?.createdBy).toEqual(SAFE_CREATOR);
  });
});
