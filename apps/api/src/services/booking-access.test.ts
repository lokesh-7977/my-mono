import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../repositories/booking.repository.js", () => ({
  createBooking: vi.fn(),
  findBookingDetailById: vi.fn(),
  findBookingForPaymentOptions: vi.fn(),
  findBookingSummaryById: vi.fn(),
  findScheduleForBooking: vi.fn(),
  updateBookingContactInfo: vi.fn(async () => ({ id: "b1" })),
}));

vi.mock("../repositories/team.repository.js", () => ({
  findTeamMember: vi.fn(async () => null),
}));

const BookingRepo = await import("../repositories/booking.repository.js");
const TeamRepo = await import("../repositories/team.repository.js");
const { getBookingDetailService, updateBookingContactInfoService } =
  await import("./booking.service.js");

const booking = (overrides: Record<string, unknown> = {}) => ({
  id: "b1",
  userId: "trekker",
  status: "PENDING",
  user: { name: "Asha Rao", email: "a@x.com", phone: null },
  schedule: {
    package: {
      id: "p1",
      teamId: "t1",
      createdBy: { id: "vendor", name: "V", avatarUrl: null },
      masterTrek: { name: "Kedarkantha" },
    },
  },
  ...overrides,
});

const expectStatus = async (promise: Promise<unknown>, statusCode: number) => {
  await expect(promise).rejects.toMatchObject({ statusCode });
};

beforeEach(() => {
  vi.mocked(BookingRepo.findBookingDetailById).mockResolvedValue(booking() as never);
  vi.mocked(TeamRepo.findTeamMember).mockResolvedValue(null);
});

describe("getBookingDetailService access", () => {
  it("allows the booking owner", async () => {
    await expect(getBookingDetailService("trekker", "USER", "b1")).resolves.toBeDefined();
  });

  it("allows an admin", async () => {
    await expect(getBookingDetailService("admin", "ADMIN", "b1")).resolves.toBeDefined();
  });

  it("allows the vendor who created the package", async () => {
    await expect(getBookingDetailService("vendor", "VENDOR", "b1")).resolves.toBeDefined();
  });

  it("allows an active member of the package's team", async () => {
    vi.mocked(TeamRepo.findTeamMember).mockResolvedValue({ status: "ACTIVE" } as never);

    await expect(getBookingDetailService("teammate", "VENDOR", "b1")).resolves.toBeDefined();
    expect(TeamRepo.findTeamMember).toHaveBeenCalledWith("t1", "teammate");
  });

  it("rejects a former team member with 403", async () => {
    vi.mocked(TeamRepo.findTeamMember).mockResolvedValue({ status: "LEFT" } as never);

    await expectStatus(getBookingDetailService("teammate", "VENDOR", "b1"), 403);
  });

  it("rejects an unrelated user with 403", async () => {
    await expectStatus(getBookingDetailService("stranger", "USER", "b1"), 403);
  });
});

describe("updateBookingContactInfoService access", () => {
  const input = { firstName: "A" } as never;

  it("allows an admin", async () => {
    await expect(
      updateBookingContactInfoService("admin", "ADMIN", "b1", input),
    ).resolves.toEqual({ id: "b1" });
  });

  it("rejects the package vendor with 403", async () => {
    await expectStatus(
      updateBookingContactInfoService("vendor", "VENDOR", "b1", input),
      403,
    );
  });
});
