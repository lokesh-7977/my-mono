// onboarding-profile-checklist.md §4: an approved identity document never
// appears in a public response. The fake database below holds every kind of
// document and runs the where and select each repository really sends, so a
// dropped filter or an extra field shows up in the answer.
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  vendorProfile: { findFirst: vi.fn(), findUnique: vi.fn() },
  team: { findFirst: vi.fn() },
  userCertification: { findMany: vi.fn() },
  userBadge: { findMany: vi.fn(async () => []) },
  review: { findMany: vi.fn(async () => []) },
}));
vi.mock("../utils/prisma.js", () => ({ prisma: db }));
vi.mock("../repositories/language.repository.js", () => ({ findLanguagesByCodes: vi.fn(async () => []) }));
vi.mock("../lib/email.service.js", () => ({}));
vi.mock("./refund.service.js", () => ({}));

const { getVendorPublicProfileService } = await import("./vendor.service.js");
const { getTeamPublicProfileService } = await import("./team.service.js");
const { getGuideProfileService } = await import("./guide-profile.service.js");

type Row = Record<string, any>;
type Query = { where?: Row; select?: Row };

const matches = (row: Row, where: Row = {}): boolean =>
  Object.entries(where).every(([field, wanted]) =>
    wanted !== null && typeof wanted === "object"
      ? Object.entries(wanted).every(([operator, value]) => {
          if (operator !== "in") throw new Error(`The fake database can't filter by ${field}.${operator}`);
          return (value as unknown[]).includes(row[field]);
        })
      : row[field] === wanted);

const run = (value: any, query: Query | true): any => {
  if (query === true || value == null) return value;
  if (Array.isArray(value)) return value.filter((row) => matches(row, query.where)).map((row) => run(row, { select: query.select }));
  return query.select ? Object.fromEntries(Object.entries(query.select).map(([field, nested]) => [field, run(value[field], nested)])) : value;
};

const document = (title: string, documentType: string | null, verificationStatus = "APPROVED") => ({
  id: `doc-${title}`, userId: "u1", title, documentType, verificationStatus, issuingOrganization: `Issuer of ${title}`,
  certificateNumber: `SECRET-NUMBER ${title}`, certificateUrl: `private://SECRET-FILE/${title}`, issuedAt: new Date("2020-01-01"), expiresAt: null,
});
const documents = [
  document("Aadhaar Card", "IDENTITY_PROOF"),
  document("PAN Card", "IDENTITY_PROOF"),
  document("Life Insurance", "INSURANCE"),
  document("Bank Letter", "OTHER"),
  document("Untyped Scan", null),
  document("AMC", "PROFESSIONAL_CERTIFICATION", "PENDING"),
  document("BMC", "PROFESSIONAL_CERTIFICATION"),
  document("Wilderness First Aid", "SAFETY_TRAINING"),
  document("Guide License", "PROFESSIONAL_LICENSE"),
];
const user = {
  id: "u1", name: "Asha", email: "asha@private.example", phone: "SECRET-PHONE", avatarUrl: null, bio: null, city: "Manali", state: "Himachal Pradesh", country: "India",
  languages: [], userExperiences: [], userCertifications: documents, userBadges: [], packages: [],
};

beforeEach(() => {
  const profile = { id: "vp1", userId: "u1", vendorType: "TREK_LEADER", trekRole: null, experienceYears: 6, treksLed: 10, regionsWorkedIn: [], bio: null, verificationStatus: "APPROVED", user };
  const team = { id: "t1", name: "Summit", createdBy: user, members: [{ id: "m1", role: "OWNER", status: "ACTIVE", user }], experiences: [], packages: [], createdAt: new Date() };
  db.vendorProfile.findFirst.mockImplementation(async ({ select }: Query) => run(profile, { select }));
  db.vendorProfile.findUnique.mockImplementation(async ({ select }: Query) => run(profile, { select }));
  db.team.findFirst.mockImplementation(async ({ select }: Query) => run(team, { select }));
  db.userCertification.findMany.mockImplementation(async (query: Query) => run(documents, query));
});

describe.each([
  ["the vendor's public profile", () => getVendorPublicProfileService("vp1")],
  ["the team's public profile", () => getTeamPublicProfileService("t1")],
  ["the guide on a package page", () => getGuideProfileService("u1")],
])("%s", (_name, read) => {
  it("shows professional documents only", async () => {
    const answer = JSON.stringify(await read());
    for (const shown of ["BMC", "Wilderness First Aid", "Guide License"]) expect(answer).toContain(shown);
    for (const { title } of documents.slice(0, 6)) expect(answer).not.toContain(title);
  });

  it("never carries a document's file or number, or the guide's contact details", async () => {
    const answer = JSON.stringify(await read());
    for (const hidden of ["SECRET", "private://", "certificateUrl", "certificateNumber", "asha@private.example"]) expect(answer).not.toContain(hidden);
  });
});
