/** apps/docs/checklists/done/package/package-enquiry-checklist.md */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../repositories/package-enquiry.repository.js");
vi.mock("../lib/email.service.js", () => ({
  sendVendorOnboardingInvitationEmail: vi.fn(),
  sendEnquiryConfirmationEmail: vi.fn(async () => undefined),
  sendEnquiryNotificationEmail: vi.fn(async () => undefined),
}));

const Repo = await import("../repositories/package-enquiry.repository.js");
const Email = await import("../lib/email.service.js");
const { createPackageEnquiryService } = await import("./package-enquiry.service.js");
const { CreatePackageEnquirySchema } = await import("../validators/package-enquiry.validator.js");

const input = {
  firstName: "Asha",
  email: "asha@example.com",
  phone: "+91 90000 00001",
  message: "Is the January batch open for a group of 4?",
  preferredDate: "2027-01-10",
  groupSize: 4,
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(Repo.findEnquirablePackage).mockResolvedValue({ id: "p1", title: "Hampta Pass with Chandratal" } as never);
  vi.mocked(Repo.createPackageEnquiry).mockImplementation(async (data: any) => ({ id: "e1", status: "NEW", ...data }));
  process.env.ENQUIRY_NOTIFY_EMAIL = "treks@scoutripper.example";
});

afterEach(() => {
  delete process.env.ENQUIRY_NOTIFY_EMAIL;
});

describe("createPackageEnquiryService", () => {
  it("404s for a package that is missing, unpublished or private", async () => {
    vi.mocked(Repo.findEnquirablePackage).mockResolvedValue(null as never);
    await expect(createPackageEnquiryService("p1", input, null)).rejects.toMatchObject({ statusCode: 404 });
    expect(Repo.createPackageEnquiry).not.toHaveBeenCalled();
  });

  it("stores the enquiry, linked to the user when logged in", async () => {
    const result = await createPackageEnquiryService("p1", input, "u1");

    expect(Repo.createPackageEnquiry).toHaveBeenCalledWith(
      expect.objectContaining({ packageId: "p1", userId: "u1", firstName: "Asha", groupSize: 4, preferredDate: "2027-01-10" }),
    );
    expect(result).toEqual({ id: "e1", status: "NEW" });
  });

  it("sends the confirmation email and notifies the team", async () => {
    await createPackageEnquiryService("p1", input, null);

    expect(Email.sendEnquiryConfirmationEmail).toHaveBeenCalledWith("asha@example.com", "Asha", "Hampta Pass with Chandratal");
    expect(Email.sendEnquiryNotificationEmail).toHaveBeenCalledWith(
      "treks@scoutripper.example",
      expect.objectContaining({ id: "e1", email: "asha@example.com" }),
      "Hampta Pass with Chandratal",
    );
  });

  it("still succeeds when an email fails", async () => {
    vi.mocked(Email.sendEnquiryConfirmationEmail).mockRejectedValue(new Error("Resend down"));
    await expect(createPackageEnquiryService("p1", input, null)).resolves.toEqual({ id: "e1", status: "NEW" });
  });

  it("skips the team notification when no address is configured", async () => {
    delete process.env.ENQUIRY_NOTIFY_EMAIL;
    await createPackageEnquiryService("p1", input, null);
    expect(Email.sendEnquiryNotificationEmail).not.toHaveBeenCalled();
  });
});

describe("CreatePackageEnquirySchema", () => {
  it("requires name, email and phone", () => {
    expect(CreatePackageEnquirySchema.safeParse(input).success).toBe(true);
    expect(CreatePackageEnquirySchema.safeParse({ ...input, email: "nope" }).success).toBe(false);
    expect(CreatePackageEnquirySchema.safeParse({ ...input, phone: "12" }).success).toBe(false);
    expect(CreatePackageEnquirySchema.safeParse({ email: input.email, phone: input.phone }).success).toBe(false);
  });

  it("caps message length and group size", () => {
    expect(CreatePackageEnquirySchema.safeParse({ ...input, message: "x".repeat(2001) }).success).toBe(false);
    expect(CreatePackageEnquirySchema.safeParse({ ...input, groupSize: 0 }).success).toBe(false);
    expect(CreatePackageEnquirySchema.safeParse({ ...input, groupSize: 51 }).success).toBe(false);
  });

  it("makes message, preferred date and group size optional", () => {
    const { message, preferredDate, groupSize, ...required } = input;
    expect(CreatePackageEnquirySchema.safeParse(required).success).toBe(true);
    expect(CreatePackageEnquirySchema.safeParse({ ...required, preferredDate: "next week" }).success).toBe(false);
  });
});
