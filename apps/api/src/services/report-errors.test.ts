/**
 * Error status codes from apps/docs/Scoutripper_Api_Report.md error tables.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../repositories/booking.repository.js");
vi.mock("../repositories/team.repository.js");
vi.mock("../repositories/review.repository.js");
vi.mock("../repositories/package.repository.js");
vi.mock("../repositories/master-trek.repository.js");
vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../lib/email.service.js", () => ({   sendVendorOnboardingInvitationEmail: vi.fn(), }));
vi.mock("../lib/razorpay.service.js", () => ({ razorpay: {} }));

const BookingRepo = await import("../repositories/booking.repository.js");
const TeamRepo = await import("../repositories/team.repository.js");
const ReviewRepo = await import("../repositories/review.repository.js");
const PackageRepo = await import("../repositories/package.repository.js");

const { createBookingService } = await import("./booking.service.js");
const { acceptTeamInvitationService, rejectTeamInvitationService, inviteTeamVendorService } =
  await import("./team.service.js");
const { createReviewService } = await import("./review.service.js");
const PackageService = await import("./package.service.js");

const DAY = 24 * 60 * 60 * 1000;
const future = (days: number) => new Date(Date.now() + days * DAY);

const expectStatus = async (promise: Promise<unknown>, statusCode: number, message?: string) => {
  await expect(promise).rejects.toMatchObject({
    statusCode,
    ...(message && { message }),
  });
};

beforeEach(() => vi.resetAllMocks());

describe("#65 POST /api/booking", () => {
  const schedule = (overrides: Record<string, unknown> = {}) => ({
    id: "s1",
    status: "OPEN",
    startDate: future(30),
    endDate: future(35),
    bookingStartDate: null,
    bookingEndDate: null,
    availableSeats: 10,
    adultPrice: 1000,
    childPrice: 500,
    package: { status: "PUBLISHED", visibility: "PUBLIC" },
    ...overrides,
  });
  const input = { scheduleId: "s1", adultCount: 1, childCount: 0 };

  it("returns 404 when the schedule is not open for bookings", async () => {
    vi.mocked(BookingRepo.findScheduleForBooking).mockResolvedValue(schedule({ status: "DRAFT" }) as never);
    await expectStatus(createBookingService("u1", input as never), 404);
  });

  it("returns 409 'Schedule is fully booked' when no seats remain", async () => {
    vi.mocked(BookingRepo.findScheduleForBooking).mockResolvedValue(schedule({ availableSeats: 0 }) as never);
    await expectStatus(createBookingService("u1", input as never), 409, "Schedule is fully booked");
  });
});

describe("#32/#33 team invitation accept/reject", () => {
  const invitation = { id: "i1", teamId: "t1", invitedUserId: "u1", status: "ACCEPTED", expiresAt: null };

  it("accept returns 409 when invitation is no longer PENDING", async () => {
    vi.mocked(TeamRepo.findTeamInvitationById).mockResolvedValue(invitation as never);
    await expectStatus(acceptTeamInvitationService("u1", "i1"), 409);
  });

  it("reject returns 409 when invitation is not PENDING", async () => {
    vi.mocked(TeamRepo.findTeamInvitationById).mockResolvedValue(invitation as never);
    await expectStatus(rejectTeamInvitationService("u1", "i1"), 409);
  });
});

describe("#29 team invite", () => {
  it("returns 400 when the vendor is already a member", async () => {
    vi.mocked(TeamRepo.findTeamById).mockResolvedValue({ id: "t1" } as never);
    vi.mocked(TeamRepo.findTeamMember)
      .mockResolvedValueOnce({ role: "OWNER", status: "ACTIVE" } as never)
      .mockResolvedValueOnce({ status: "ACTIVE" } as never);
    vi.mocked(TeamRepo.findApprovedVendorById).mockResolvedValue({ id: "v2" } as never);

    await expectStatus(
      inviteTeamVendorService("owner", "t1", { invitedUserId: "v2" } as never),
      400,
    );
  });
});

describe("#74 POST /api/review", () => {
  it("returns 403 when the booking belongs to someone else", async () => {
    vi.mocked(ReviewRepo.findBookingForReview).mockResolvedValue({
      id: "b1",
      userId: "someone-else",
      status: "COMPLETED",
      review: null,
      schedule: { package: { id: "p1" } },
    } as never);

    await expectStatus(
      createReviewService("u1", { bookingId: "b1" } as never),
      403,
    );
  });
});

describe("package schedule date and capacity rules", () => {
  const ownedPackage = { id: "p1", createdByUserId: "v1", status: "DRAFT" };

  it("#49 rejects a schedule that starts in the past with 400", async () => {
    vi.mocked(PackageRepo.findPackageById).mockResolvedValue(ownedPackage as never);
    await expectStatus(
      PackageService.createPackageScheduleService("v1", "p1", {
        startDate: new Date(Date.now() - DAY).toISOString(),
        endDate: future(3).toISOString(),
        minParticipants: 1,
        maxParticipants: 10,
        price: 1000,
      } as never),
      400,
      "Start date cannot be in the past",
    );
  });

  it("#54 rejects capacity below already-booked seats with 400", async () => {
    vi.mocked(PackageRepo.findPackageById).mockResolvedValue(ownedPackage as never);
    vi.mocked(PackageRepo.findPackageScheduleById).mockResolvedValue({
      id: "s1",
      packageId: "p1",
      status: "OPEN",
      minParticipants: 1,
      maxParticipants: 10,
      availableSeats: 4, // 6 booked
      price: 1000,
      adultPrice: null,
      childPrice: null,
      startDate: future(20),
      endDate: future(25),
    } as never);

    await expectStatus(
      PackageService.updatePackageScheduleService("v1", "p1", "s1", { maxParticipants: 5 } as never),
      400,
      "Capacity cannot be lower than existing booked seats",
    );
  });

  it("#55 rejects opening a schedule whose start date has passed with 400", async () => {
    vi.mocked(PackageRepo.findPackageById).mockResolvedValue(ownedPackage as never);
    vi.mocked(PackageRepo.findPackageScheduleById).mockResolvedValue({
      id: "s1",
      packageId: "p1",
      status: "DRAFT",
      startDate: new Date(Date.now() - DAY),
      endDate: future(2),
    } as never);

    await expectStatus(
      PackageService.openPackageScheduleService("v1", "p1", "s1"),
      400,
      "Cannot open schedule in the past",
    );
  });
});
