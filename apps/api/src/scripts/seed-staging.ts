/**
 * Replaces staging's locations, master treks and packages with a small,
 * realistic, fully linked dataset built from the legacy Scoutripper export
 * (apps/docs/locations_rows.csv, apps/docs/treks_rows (1).csv).
 *
 *   pnpm --filter api exec tsx src/scripts/seed-staging.ts --dry-run
 *   pnpm --filter api exec tsx src/scripts/seed-staging.ts
 *   pnpm --filter api db:post-push        (geo index for nearby locations)
 *   pnpm --filter api weather:backfill    (climate profiles, optional)
 *
 * What it does:
 * - Keeps 14 real LGD Location rows (India > HP/Uttarakhand > districts >
 *   towns), deletes every other Location, and writes legacy page content,
 *   coordinates, hero images and clean slugs onto the kept rows.
 * - Upserts all 36 states and union territories under India from the LGD CSV
 *   (packages/database/prisma/data), so pickers list every region; pass
 *   --with-districts to add each state's districts too. Then recomputes
 *   Location.ancestorIds/depth.
 * - Deletes every master trek, route, FAQ, package, schedule and enquiry
 *   (bookings, payments and reviews too, if any exist), then creates 12
 *   master treks and 20 packages run by the four seed vendors. Departures
 *   fall inside each trek's best season (Saturdays, two weeks apart).
 * - Upserts 8 seed travellers (seed-traveller-*) and gives every package a
 *   completed past departure with reviewed bookings, plus recent confirmed
 *   bookings, so popular treks, "Most Popular" / "Top Rated" and guide
 *   ratings have data (scripts/seed-activity.ts).
 * - Writes a JSON backup of everything it deletes before deleting it.
 *
 * Users and vendor profiles are kept. Destructive: staging only.
 */
import { parse as parseJson } from "secure-json-parse";
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { uuidv7 } from "uuidv7";
import { PrismaClient, type DocumentType, type LocationType } from "@mono/database";
import { assignLocationSlugs } from "../utils/location-slug.js";
import { recomputeLocationAncestry } from "./backfill-location-ancestors.js";
import { seasonalDepartures, seedPackageActivity, upsertTravellers } from "./seed-activity.js";

const dryRun = process.argv.includes("--dry-run");
const withDistricts = process.argv.includes("--with-districts");
const prisma = new PrismaClient();

const DOCS = path.resolve(process.cwd(), "../docs");
const LGD_CSV = path.resolve(process.cwd(), "../../packages/database/prisma/data/locations_lgd_india.csv");
const IMAGE_BASE = "https://images.scoutripper.com/";

// ---------------------------------------------------------------- CSV

function parseCsv(file: string): Record<string, string>[] {
  const text = fs.readFileSync(file, "utf8").replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field.replace(/\r$/, "")); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body
    .filter((r) => r.length > 1)
    .map((r) => Object.fromEntries(head!.map((h, i) => [h, r[i] ?? ""])));
}

const json = <T>(raw: string | undefined, fallback: T): T => {
  if (!raw || raw === "NULL") return fallback;
  try { return parseJson(raw) as T; } catch { return fallback; }
};

/** Legacy JSON lists are sometimes objects keyed "0", "1", ... */
const list = <T>(raw: string | undefined): T[] => {
  const value = json<unknown>(raw, []);
  if (Array.isArray(value)) return value as T[];
  return value && typeof value === "object" ? (Object.values(value) as T[]) : [];
};

const ENTITIES: Record<string, string> = {
  nbsp: " ", amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", deg: "°",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…",
};

/** HTML to plain text, keeping paragraph breaks as blank lines. */
const text = (raw: string | undefined | null): string =>
  (raw ?? "")
    .replace(/<\/(p|li|h\d|div)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m)
    .replace(/[​-‍﻿️]/g, "")
    .replace(/[ \t]+/g, " ")
    .split("\n").map((line) => line.trim()).filter(Boolean).join("\n\n")
    .trim();

const paragraphs = (parts: unknown): string =>
  (Array.isArray(parts) ? parts : [parts]).map((p) => text(String(p ?? ""))).filter(Boolean).join("\n\n");

const firstSentence = (value: string, max: number): string => {
  const sentence = value.match(/^.+?[.!?](\s|$)/)?.[0]?.trim() ?? value;
  if (sentence.length <= max) return sentence;
  const cut = sentence.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" "))}…`;
};

const clip = (value: string, max: number) =>
  value.length <= max ? value : `${value.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;

const cleanTerm = (term: string) => text(term).replace(/\s*[–:-]\s*$/, "").trim();

const toNumber = (raw: string | undefined) => {
  const n = Number.parseFloat((raw ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
};

// ---------------------------------------------------------------- images

const imageOk = new Map<string, boolean>();

async function checkImage(url: string): Promise<boolean> {
  if (imageOk.has(url)) return imageOk.get(url)!;
  let ok = false;
  try {
    const res = await fetch(url, { method: "HEAD" });
    ok = res.ok && (res.headers.get("content-type") ?? "").startsWith("image/");
  } catch { ok = false; }
  imageOk.set(url, ok);
  return ok;
}

/** CDN URLs for legacy relative paths that actually resolve; bare ids are skipped. */
async function images(paths: (string | undefined | null)[]): Promise<string[]> {
  const urls = [...new Set(paths.filter((p): p is string => Boolean(p && p.includes("/"))))]
    .map((p) => (p.startsWith("http") ? p : `${IMAGE_BASE}${p.replace(/^\//, "")}`));
  const checks = await Promise.all(urls.map(async (u) => [u, await checkImage(u)] as const));
  return checks.filter(([, ok]) => ok).map(([u]) => u);
}

// ---------------------------------------------------------------- plan

/** LGD row kept -> page content source (legacy location id) and display overrides. */
const LOCATIONS: {
  id: string;
  slug: string;
  name?: string;
  legacyId?: string;
  /** Used when the legacy row has no coordinates, or there is no legacy row. */
  coords?: [number, number];
  /** Hero image when there is no legacy banner: a trek in this location. */
  heroFromTrek?: string;
}[] = [
  { id: "COUNTRY:IN", slug: "india", coords: [22.3511, 78.6677], heroFromTrek: "hampta-pass-trek" },
  { id: "STATE:2", slug: "himachal-pradesh", legacyId: "15" },
  { id: "DISTRICT:18", slug: "kangra", legacyId: "64" },
  { id: "ULB:248211", slug: "dharamshala", legacyId: "22" },
  { id: "DISTRICT:20", slug: "kullu", legacyId: "73" },
  { id: "ULB:248218", slug: "manali", legacyId: "23" },
  { id: "DISTRICT:16", slug: "chamba", legacyId: "185" },
  { id: "DISTRICT:23", slug: "shimla", legacyId: "149" },
  { id: "STATE:5", slug: "uttarakhand", legacyId: "16" },
  { id: "DISTRICT:57", slug: "uttarkashi", name: "Uttarkashi", coords: [30.7268, 78.4354], heroFromTrek: "kedarkantha-trek" },
  { id: "ULB:248411", slug: "gangotri", legacyId: "231" },
  { id: "DISTRICT:47", slug: "chamoli", coords: [30.4086, 79.32], heroFromTrek: "valley-of-flowers" },
  { id: "DISTRICT:54", slug: "rudraprayag", name: "Rudraprayag", coords: [30.2844, 78.9811], heroFromTrek: "deoriatal-chandrashila" },
  { id: "ULB:248418", slug: "kedarnath", legacyId: "227" },
];

type VendorKey = "aditi-rao" | "karan-mehta" | "priya-nair" | "rishabh-singh";

/**
 * Legacy trek slug -> where it registers and who runs it. Difficulty and
 * best season are not columns in the legacy export; they follow the legacy
 * copy (best_time_to_visit, FAQs) for each trek.
 */
const TREKS: {
  slug: string;
  locationId: string;
  difficulty: "EASY" | "MODERATE";
  bestSeason: string;
  vendors: VendorKey[];
  /** Used when the legacy row has no coordinates. */
  coords?: [number, number];
  featuredRank?: number;
}[] = [
  { slug: "triund-trek", locationId: "ULB:248211", difficulty: "EASY", bestSeason: "March to June, September to December", vendors: ["aditi-rao", "karan-mehta"], featuredRank: 1 },
  { slug: "kareri-lake-trek", locationId: "ULB:248211", difficulty: "EASY", bestSeason: "May to July, September to November", vendors: ["karan-mehta"], coords: [32.3285, 76.2665], featuredRank: 5 },
  { slug: "hampta-pass-trek", locationId: "ULB:248218", difficulty: "MODERATE", bestSeason: "June to September", vendors: ["rishabh-singh", "aditi-rao"], featuredRank: 2 },
  { slug: "bhrigu-lake-trek", locationId: "ULB:248218", difficulty: "MODERATE", bestSeason: "May to October", vendors: ["priya-nair", "rishabh-singh"] },
  { slug: "beas-kund-trek", locationId: "ULB:248218", difficulty: "MODERATE", bestSeason: "May to October", vendors: ["aditi-rao"] },
  { slug: "kheerganga-trek", locationId: "DISTRICT:20", difficulty: "EASY", bestSeason: "April to June, September to November", vendors: ["karan-mehta", "priya-nair"], featuredRank: 6 },
  { slug: "kedarkantha-trek", locationId: "DISTRICT:57", difficulty: "EASY", bestSeason: "December to April", vendors: ["karan-mehta", "rishabh-singh"], featuredRank: 3 },
  { slug: "har-ki-dun-trek", locationId: "DISTRICT:57", difficulty: "MODERATE", bestSeason: "April to June, September to December", vendors: ["priya-nair"] },
  { slug: "dayara-bugyal-trek", locationId: "DISTRICT:57", difficulty: "EASY", bestSeason: "Year round; snow from December to March", vendors: ["aditi-rao", "karan-mehta"], featuredRank: 7 },
  { slug: "valley-of-flowers", locationId: "DISTRICT:47", difficulty: "MODERATE", bestSeason: "July to September", vendors: ["priya-nair", "aditi-rao"], coords: [30.728, 79.605], featuredRank: 4 },
  { slug: "kuari-pass-trek", locationId: "DISTRICT:47", difficulty: "MODERATE", bestSeason: "March to June, October to December", vendors: ["rishabh-singh"] },
  { slug: "deoriatal-chandrashila", locationId: "DISTRICT:54", difficulty: "EASY", bestSeason: "Year round; snow from December to March", vendors: ["priya-nair", "karan-mehta"], featuredRank: 8 },
];

const VENDOR_FIRST_NAME: Record<VendorKey, string> = {
  "aditi-rao": "Aditi", "karan-mehta": "Karan", "priya-nair": "Priya", "rishabh-singh": "Rishabh",
};

// Second vendor on a trek prices a little higher, so sorts/filters have a spread.
const PRICE_MULTIPLIER = [1, 1.08];
const SCHEDULES_PER_PACKAGE = 3;
const DAY = 24 * 60 * 60 * 1000;
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);


// ---------------------------------------------------------------- guide credentials

/**
 * Trek-leader card data for the seed vendors: experience years, approved
 * certifications and platform badges (both show as chips). Ratings and the
 * quote come from the seeded reviews (seed-activity.ts).
 */
/** [title, issuing organization, documentType]; titles follow REQUIRED_DOCUMENTS (utils/onboarding-documents.ts). */
type SeedCertification = [string, string, DocumentType];

const GUIDE_CREDENTIALS: Record<VendorKey, { experienceYears: number; bio: string; certifications: SeedCertification[]; badges: string[] }> = {
  "rishabh-singh": {
    experienceYears: 12,
    bio: "Mountaineer from Manali who has led high-altitude crossings like Hampta Pass and Bhrigu Lake for over a decade. Rishabh keeps groups small, paces every climb for acclimatisation, and is known for calm calls on weather days.",
    certifications: [["BMC", "Atal Bihari Vajpayee Institute of Mountaineering", "PROFESSIONAL_CERTIFICATION"], ["Wilderness First Responder", "NOLS", "SAFETY_TRAINING"]],
    badges: ["Eco Certified"],
  },
  "aditi-rao": {
    experienceYears: 8,
    bio: "Trek leader based in Dharamshala who started guiding on the Triund ridge and now runs treks across Himachal and Garhwal. Aditi is a favourite with first-time trekkers for her clear briefings and unhurried pace.",
    certifications: [["BMC", "Nehru Institute of Mountaineering", "PROFESSIONAL_CERTIFICATION"], ["Wilderness First Aid", "Red Cross", "SAFETY_TRAINING"]],
    badges: ["Eco Certified"],
  },
  "karan-mehta": {
    experienceYears: 5,
    bio: "Former outdoor educator who leads weekend and winter treks from Sankri and Dharamshala. Karan focuses on beginner groups, camp-craft and leave-no-trace habits, and plans every batch around the snow line.",
    certifications: [["Wilderness First Aid", "Red Cross", "SAFETY_TRAINING"]],
    badges: ["Eco Certified"],
  },
  "priya-nair": {
    experienceYears: 10,
    bio: "HMI-trained mountaineer who specialises in Garhwal's meadow and pass treks, from Valley of Flowers to Har Ki Dun. Priya pairs each route with notes on local flora and village culture along the trail.",
    certifications: [["BMC", "Himalayan Mountaineering Institute", "PROFESSIONAL_CERTIFICATION"], ["AMC", "Himalayan Mountaineering Institute", "PROFESSIONAL_CERTIFICATION"]],
    badges: [],
  },
};

const BADGES: Record<string, string> = {
  "Eco Certified": "Follows Scoutripper's leave-no-trace and waste-management standards on every departure.",
};

/** Idempotent: replaces the seed vendors' certifications and badges. */
export async function seedGuideCredentials(client: PrismaClient = prisma) {
  const badgeIds = new Map<string, string>();
  for (const [name, description] of Object.entries(BADGES)) {
    const badge = await client.badge.upsert({ where: { name }, update: { description }, create: { id: uuidv7(), name, description } });
    badgeIds.set(name, badge.id);
  }
  for (const [key, guide] of Object.entries(GUIDE_CREDENTIALS) as [VendorKey, (typeof GUIDE_CREDENTIALS)[VendorKey]][]) {
    const userId = `seed-user-${key}`;
    await client.vendorProfile.update({ where: { userId }, data: { experienceYears: guide.experienceYears, bio: guide.bio } });
    await client.userCertification.deleteMany({ where: { userId } });
    await client.userCertification.createMany({
      data: guide.certifications.map(([title, issuingOrganization, documentType], i) => ({
        id: uuidv7(), userId, title, issuingOrganization, documentType,
        certificateUrl: "https://scoutripper.com/certificates/staging-placeholder.pdf",
        issuedAt: new Date(Date.UTC(2026 - guide.experienceYears + i * 2, 4, 1)),
        verificationStatus: "APPROVED" as const, verifiedAt: new Date(),
      })),
    });
    await client.userBadge.deleteMany({ where: { userId } });
    if (guide.badges.length) {
      await client.userBadge.createMany({ data: guide.badges.map((name) => ({ id: uuidv7(), userId, badgeId: badgeIds.get(name)! })) });
    }
  }
}

// ---------------------------------------------------------------- ascent / descent

/**
 * The legacy export has no ascent/descent figures. Estimate them from the
 * trek's real total distance: the climb takes ~55% of it at ~2 km/h, the way
 * down the rest at ~3 km/h. Times are total walking hours stored as a plain
 * number ("4.5"); the web app adds the unit. Staging placeholders, not surveyed values.
 */
export function estimateAscentDescent(distanceKm: number | null) {
  if (!distanceKm) return { ascentDistanceKm: null, ascentTime: null, descentDistanceKm: null, descentTime: null };
  const ascentKm = Math.round(distanceKm * 0.55 * 10) / 10;
  const descentKm = Math.round((distanceKm - ascentKm) * 10) / 10;
  const hours = (km: number, kmPerHour: number) =>
    String(Math.max(1, Math.round((km / kmPerHour) * 2) / 2));
  return {
    ascentDistanceKm: ascentKm,
    ascentTime: hours(ascentKm, 2),
    descentDistanceKm: descentKm,
    descentTime: hours(descentKm, 3),
  };
}

// ---------------------------------------------------------------- build

type LegacyRow = Record<string, string>;

async function buildLocation(plan: (typeof LOCATIONS)[number], legacy: LegacyRow | undefined, trekCovers: Map<string, string>) {
  const content = json<{ desc?: string[]; backdrop?: string[]; highlights?: { term: string; desc: string }[] }>(legacy?.content, {});
  const overview = paragraphs(content.desc ?? []);
  const lat = toNumber(legacy?.map_lat) ?? plan.coords?.[0] ?? null;
  const lng = toNumber(legacy?.map_lng) ?? plan.coords?.[1] ?? null;
  const [banner] = await images([legacy?.banner_image]);
  const hero = banner ?? (plan.heroFromTrek ? trekCovers.get(plan.heroFromTrek) : undefined) ?? null;

  return {
    ...(plan.name && { name: plan.name }),
    slug: plan.slug,
    tagline: overview ? firstSentence(overview, 180) : null,
    heroImageUrl: hero,
    overview: overview || null,
    backdropTitle: content.backdrop?.length ? "Backdrop" : null,
    backdrop: paragraphs(content.backdrop ?? []) || null,
    highlights: (content.highlights ?? [])
      .map((h) => ({ title: cleanTerm(h.term), description: text(h.desc) }))
      .filter((h) => h.title && h.description),
    generalInfo: list<{ title: string; desc: string; content: string }>(legacy?.general_info)
      .map((g) => ({ label: text(g.title), title: text(g.desc), description: text(g.content) }))
      .filter((g) => g.title && g.description),
    latitude: lat,
    longitude: lng,
    geoPoint: lat !== null && lng !== null ? { type: "Point", coordinates: [lng, lat] } : null,
  };
}

const faqMatch = (faqs: { question: string; answer: string }[], pattern: RegExp) =>
  faqs.find((f) => pattern.test(f.question))?.answer ?? null;

async function buildTrek(plan: (typeof TREKS)[number], row: LegacyRow, createdById: string, now: Date) {
  const overviewJson = json<{ desc?: string[]; highlights?: { term: string; desc: string }[] }>(row.overview, {});
  const overview = paragraphs(overviewJson.desc ?? []) || text(row.content);
  const faqs = list<{ title: string; content: string }>(row.faqs)
    .map((f) => ({ question: text(f.title), answer: text(f.content) }))
    .filter((f) => f.question && f.answer);
  const itinerary = list<{ title: string; desc: string; content: string; image_id?: string }>(row.itinerary);
  // Legacy duration is in hours; never shorter than the written itinerary.
  const durationDays = Math.max(1, Math.round((toNumber(row.duration) ?? 24) / 24), itinerary.length);
  const altitudeFt = toNumber(row.altitude);
  const lat = toNumber(row.map_lat) ?? plan.coords?.[0] ?? null;
  const lng = toNumber(row.map_lng) ?? plan.coords?.[1] ?? null;

  const [cover] = await images([row.banner_image]);
  const gallery = (await images([...list<string>(row.feature_images), ...list<string>(row.gallery)]))
    .filter((u) => u !== cover)
    .slice(0, 15);

  const days = await Promise.all(
    itinerary.map(async (day, index) => ({
      id: uuidv7(),
      dayNumber: index + 1,
      title: text(day.desc) || text(day.title) || `Day ${index + 1}`,
      description: text(day.content) || null,
      imageUrls: await images([day.image_id]),
    })),
  );

  const trekId = uuidv7();
  const routeId = uuidv7();

  return {
    trek: {
      id: trekId,
      name: text(row.title),
      slug: row.slug,
      shortDescription: firstSentence(overview, 200),
      description: overview,
      tagline: null,
      summary: clip(overview.split("\n\n")[0]!, 300),
      highlights: (overviewJson.highlights ?? []).map((h) => clip(cleanTerm(h.term), 160)).filter(Boolean).slice(0, 6),
      isFeatured: plan.featuredRank !== undefined,
      featuredRank: plan.featuredRank ?? null,
      featuredUpdatedAt: plan.featuredRank !== undefined ? now : null,
      difficulty: plan.difficulty,
      durationDays,
      maxAltitude: altitudeFt ? Math.round(altitudeFt * 0.3048) : null,
      distanceKm: toNumber(row.total_distance),
      distinctRoutes: 1,
      locationId: plan.locationId,
      latitude: lat,
      longitude: lng,
      bestSeason: plan.bestSeason,
      beginnerFriendly: plan.difficulty === "EASY",
      overview,
      howToReach: list<{ term: string; desc: string }>(row.how_to_reach)
        .map((h) => ({ mode: clip(cleanTerm(h.term), 60), description: clip(text(h.desc), 2000) }))
        .filter((h) => h.mode && h.description)
        .slice(0, 10),
      fitnessInfo: faqMatch(faqs, /fitness|physical|prepare|difficult/i),
      safetyInfo: faqMatch(faqs, /safe/i),
      permitInfo: faqMatch(faqs, /permit/i),
      sustainabilityInfo: null,
      coverImageUrl: cover ?? gallery[0] ?? null,
      videoUrl: null,
      galleryImages: gallery,
      status: "ACTIVE" as const,
      createdById,
    },
    route: {
      id: routeId,
      masterTrekId: trekId,
      name: "Standard Route",
      description: days.length ? `${days[0]!.title} → ${days[days.length - 1]!.title}` : null,
      distanceKm: toNumber(row.total_distance),
      difficulty: plan.difficulty,
      isPopular: true,
      isDefault: true,
      ...estimateAscentDescent(toNumber(row.total_distance)),
    },
    days,
    faqs: faqs.map((f, order) => ({ id: uuidv7(), masterTrekId: trekId, order, ...f })),
    legacy: row,
  };
}

// ---------------------------------------------------------------- main

async function backup() {
  const dir = path.resolve(process.cwd(), ".staging-backup");
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `before-seed-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  const data = {
    location: await prisma.location.findMany(),
    masterTrek: await prisma.masterTrek.findMany(),
    trekRoute: await prisma.trekRoute.findMany(),
    trekItineraryDay: await prisma.trekItineraryDay.findMany(),
    masterTrekFaq: await prisma.masterTrekFaq.findMany(),
    package: await prisma.package.findMany(),
    packageItineraryDay: await prisma.packageItineraryDay.findMany(),
    packageSchedule: await prisma.packageSchedule.findMany(),
    packageEnquiry: await prisma.packageEnquiry.findMany(),
  };
  fs.writeFileSync(file, JSON.stringify(data));
  return { file, counts: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.length])) };
}

async function main() {
  const legacyLocations = new Map(parseCsv(path.join(DOCS, "locations_rows.csv")).map((r) => [r.id!, r]));
  const legacyTreks = new Map(parseCsv(path.join(DOCS, "treks_rows (1).csv")).map((r) => [r.slug!, r]));

  // Prerequisites: the kept LGD rows and the four seed vendors must exist.
  const planIds = LOCATIONS.map((l) => l.id);
  // Every state/UT (and optionally district) of the LGD hierarchy, so the
  // region pickers are complete (location-lookup-checklist.md §4).
  const extraTypes = new Set(withDistricts ? ["STATE", "DISTRICT"] : ["STATE"]);
  const lgdRows = parseCsv(LGD_CSV).filter((r) => r.parent_status === "OK");
  const lgdIds = new Set(lgdRows.map((r) => r.location_key));
  const extraRows = lgdRows.filter((r) => extraTypes.has(r.entity_type!) && !planIds.includes(r.location_key!));
  const missingParent = extraRows.filter((r) => !planIds.includes(r.parent_key!) && !extraRows.some((x) => x.location_key === r.parent_key));
  if (missingParent.length) throw new Error(`LGD rows without a kept parent: ${missingParent.map((r) => r.location_key).join(", ")}`);
  if (!lgdIds.has("COUNTRY:IN")) throw new Error("COUNTRY:IN missing from the LGD CSV");
  const keepIds = [...planIds, ...extraRows.map((r) => r.location_key!)];
  const kept = await prisma.location.findMany({ where: { id: { in: planIds } }, select: { id: true, parentId: true } });
  const missing = planIds.filter((id) => !kept.some((k) => k.id === id));
  if (missing.length) throw new Error(`Location rows not found: ${missing.join(", ")}`);
  for (const k of kept) {
    if (k.parentId && !planIds.includes(k.parentId)) throw new Error(`${k.id} has parent ${k.parentId}, which would be deleted`);
  }

  const vendorIds = new Map<VendorKey, string>();
  for (const key of Object.keys(VENDOR_FIRST_NAME) as VendorKey[]) {
    const user = await prisma.user.findUnique({ where: { id: `seed-user-${key}` }, select: { id: true } });
    if (!user) throw new Error(`Seed vendor seed-user-${key} not found; run packages/database/prisma/package-seed.ts once first`);
    vendorIds.set(key, user.id);
  }

  // Treks keep the admin who created the current ones.
  const createdById =
    (await prisma.masterTrek.findFirst({ select: { createdById: true } }))?.createdById ??
    (await prisma.user.findFirst({ where: { role: { not: "VENDOR" } }, select: { id: true } }))?.id;
  if (!createdById) throw new Error("No user to own the master treks");

  // ---- build everything first, so a bad row fails before anything is deleted
  const now = new Date();
  const treks = [];
  for (const plan of TREKS) {
    const row = legacyTreks.get(plan.slug);
    if (!row) throw new Error(`Legacy trek "${plan.slug}" not in CSV`);
    treks.push({ plan, ...(await buildTrek(plan, row, createdById, now)) });
  }
  const trekCovers = new Map(treks.map((t) => [t.trek.slug, t.trek.coverImageUrl ?? ""]));

  const locations = [];
  for (const plan of LOCATIONS) {
    const legacy = plan.legacyId ? legacyLocations.get(plan.legacyId) : undefined;
    if (plan.legacyId && !legacy) throw new Error(`Legacy location ${plan.legacyId} not in CSV`);
    locations.push({ id: plan.id, data: await buildLocation(plan, legacy, trekCovers) });
  }

  // Slugs for the added rows; the plan's slugs and any other kept slug stay taken.
  const takenSlugs = new Set([
    ...LOCATIONS.map((l) => l.slug),
    ...(await prisma.location.findMany({ where: { id: { in: keepIds }, slug: { not: null } }, select: { slug: true } })).map((l) => l.slug!),
  ]);
  const existingExtra = new Map(
    (await prisma.location.findMany({ where: { id: { in: extraRows.map((r) => r.location_key!) } }, select: { id: true, slug: true } }))
      .map((l) => [l.id, l.slug]),
  );
  const extraSlugs = assignLocationSlugs(
    extraRows.filter((r) => !existingExtra.get(r.location_key!)).map((r) => ({
      id: r.location_key!, name: r.name!, parentId: r.parent_key || null, type: r.entity_type!,
    })),
    takenSlugs,
  );

  // ---- report
  console.log(`\nExtra LGD locations upserted: ${extraRows.length} (${[...extraTypes].join(", ").toLowerCase()})`);
  console.log(`\nLocations kept (${locations.length}):`);
  for (const l of locations) {
    console.log(`  ${l.id.padEnd(13)} /location/${l.data.slug.padEnd(18)} content=${l.data.overview ? "yes" : "no "} hl=${l.data.highlights.length} info=${l.data.generalInfo.length} geo=${l.data.latitude !== null ? "yes" : "no"} hero=${l.data.heroImageUrl ? "yes" : "no"}`);
  }
  console.log(`\nMaster treks (${treks.length}):`);
  for (const t of treks) {
    const x = t.trek;
    console.log(`  ${x.name.padEnd(26)} @${x.locationId.padEnd(12)} ${x.difficulty.padEnd(8)} ${x.durationDays}d ${x.maxAltitude}m ${x.distanceKm}km days=${t.days.length} faq=${t.faqs.length} reach=${x.howToReach.length} hl=${x.highlights.length} gallery=${x.galleryImages.length} cover=${x.coverImageUrl ? "yes" : "no"} fit=${x.fitnessInfo ? "y" : "n"} permit=${x.permitInfo ? "y" : "n"}${x.isFeatured ? ` featured#${x.featuredRank}` : ""}`);
  }
  const packageCount = TREKS.reduce((n, t) => n + t.vendors.length, 0);
  console.log(`\nPackages: ${packageCount} (${packageCount * SCHEDULES_PER_PACKAGE} upcoming schedules, plus one past departure each with bookings and reviews)`);
  console.log(`\nUpcoming departures (in season):`);
  for (const t of treks) {
    const dates = seasonalDepartures(t.plan.bestSeason, addDays(now, 14), SCHEDULES_PER_PACKAGE);
    console.log(`  ${t.trek.name.padEnd(26)} ${t.plan.bestSeason.padEnd(42)} ${dates.map((d) => d.toISOString().slice(0, 10)).join(" ")}`);
  }

  if (dryRun) {
    for (const t of treks.filter((x) => ["hampta-pass-trek", "kedarkantha-trek"].includes(x.trek.slug))) {
      const fitQ = t.faqs.find((f) => f.answer === t.trek.fitnessInfo)?.question;
      console.log(`\n[sample] ${t.trek.name}\n  summary: ${t.trek.summary}\n  highlights: ${t.trek.highlights.join(" | ")}\n  reach: ${t.trek.howToReach.map((h) => h.mode).join(" | ")}\n  fitness from: ${fitQ}\n  day1: ${t.days[0]?.title} (${t.days[0]?.imageUrls.length} img)`);
    }
    const loc = locations.find((l) => l.id === "ULB:248211")!.data;
    console.log(`\n[sample] Dharamshala tagline: ${loc.tagline}\n  highlight: ${loc.highlights[0]?.title}\n  info: ${loc.generalInfo[0]?.label} ${loc.generalInfo[0]?.title}`);
    const others = await prisma.location.count({ where: { id: { notIn: keepIds } } });
    console.log(`\nDry run: would delete ${others} other locations and all treks/packages. Nothing written.`);
    return;
  }

  // ---- backup, then delete (children first)
  const { file, counts } = await backup();
  console.log(`\nBackup written: ${file}`, counts);

  await prisma.review.deleteMany({});
  await prisma.payment.deleteMany({});
  await prisma.packageBooking.deleteMany({});
  await prisma.packageEnquiry.deleteMany({});
  await prisma.packageSchedule.deleteMany({});
  await prisma.packageItineraryDay.deleteMany({});
  await prisma.$runCommandRaw({ update: "Tag", updates: [{ q: {}, u: { $set: { packageIds: [] } }, multi: true }] } as never);
  await prisma.package.deleteMany({});
  await prisma.masterTrekFaq.deleteMany({});
  await prisma.trekItineraryDay.deleteMany({});
  await prisma.trekRoute.deleteMany({});
  await prisma.$runCommandRaw({ update: "Activity", updates: [{ q: {}, u: { $set: { trekIds: [], itineraryDayIds: [] } }, multi: true }] } as never);
  await prisma.masterTrek.deleteMany({});
  await prisma.$runCommandRaw({ update: "Team", updates: [{ q: { locationId: { $nin: keepIds } }, u: { $set: { locationId: null } }, multi: true }] } as never);
  // Raw delete: Prisma would walk the 13k-row self relation one row at a time.
  const deleted = (await prisma.$runCommandRaw({ delete: "Location", deletes: [{ q: { _id: { $nin: keepIds } }, limit: 0 }] } as never)) as { n?: number };
  console.log(`Deleted ${deleted.n ?? 0} locations and all previous treks/packages.`);

  // ---- locations
  for (const l of locations) await prisma.location.update({ where: { id: l.id }, data: l.data as never });
  console.log(`Updated ${locations.length} locations.`);

  // States first, then districts, so a parent always exists before its children.
  for (const r of [...extraRows].sort((a, b) => (a.entity_type === "STATE" ? 0 : 1) - (b.entity_type === "STATE" ? 0 : 1))) {
    const fields = {
      name: r.name!,
      type: r.entity_type as LocationType,
      sourceCode: r.source_code!,
      localBodyType: r.local_body_type || null,
      parentId: r.parent_key || null,
    };
    const slug = extraSlugs.get(r.location_key!);
    await prisma.location.upsert({
      where: { id: r.location_key! },
      update: { ...fields, ...(slug && { slug }) },
      create: { id: r.location_key!, ...fields, slug: slug ?? existingExtra.get(r.location_key!) ?? null },
    });
  }
  console.log(`Upserted ${extraRows.length} more LGD locations.`);

  const ancestry = await recomputeLocationAncestry(prisma);
  console.log(`Location ancestry: ${ancestry.changed} of ${ancestry.total} rows updated.`);

  // ---- treks
  for (const t of treks) {
    await prisma.masterTrek.create({ data: t.trek });
    await prisma.trekRoute.create({ data: t.route });
    await prisma.trekItineraryDay.createMany({ data: t.days.map((d) => ({ ...d, routeId: t.route.id })) });
    await prisma.masterTrekFaq.createMany({ data: t.faqs });
  }
  console.log(`Created ${treks.length} master treks.`);

  // ---- packages
  const travellers = await upsertTravellers(prisma);
  let packages = 0;
  let schedules = 0;
  let bookings = 0;
  let reviews = 0;
  for (const [trekIndex, t] of treks.entries()) {
    const row = t.legacy;
    const inclusions = list<{ title: string }>(row.include).map((i) => text(i.title)).filter(Boolean);
    const exclusions = list<{ title: string }>(row.exclude).map((e) => text(e.title)).filter(Boolean);
    const basePrice = toNumber(row.sale_price) ?? toNumber(row.price) ?? 9999;
    const minParticipants = Math.max(1, toNumber(row.min_people) ?? 1);
    const maxParticipants = toNumber(row.max_people) ?? 20;
    const age = text(row.suitable_age);

    for (const [vendorIndex, vendorKey] of t.plan.vendors.entries()) {
      const packageId = uuidv7();
      // Spread first publication: every third package is recent ("New" badge).
      const publishedAt = addDays(now, -((trekIndex + vendorIndex) % 3 === 0 ? 10 : 60 + trekIndex * 7));
      await prisma.package.create({
        data: {
          id: packageId,
          locationId: t.trek.locationId,
          difficulty: t.trek.difficulty,
          distanceKm: t.trek.distanceKm,
          createdByUserId: vendorIds.get(vendorKey)!,
          masterTrekId: t.trek.id,
          routeId: t.route.id,
          galleryImages: [t.trek.coverImageUrl, ...t.trek.galleryImages].filter((u): u is string => Boolean(u)),
          scheduleType: "FIXED",
          inclusions,
          exclusions,
          packingList: [],
          highlights: t.trek.highlights.slice(0, 4),
          // "18" -> "18+"; "16+" and "15-60" stay as written.
          fitnessAndExperienceRequirement: age ? `Suitable for ages ${/^\d+$/.test(age) ? `${age}+` : age}.` : null,
          title: `${t.trek.name} with ${VENDOR_FIRST_NAME[vendorKey]}`,
          description: t.trek.description,
          visibility: "PUBLIC",
          status: "PUBLISHED",
          publishedAt,
          durationDays: t.trek.durationDays,
          // Packages copy the route template's stats, as the app's prefill does.
          ascentDistanceKm: t.route.ascentDistanceKm,
          ascentTime: t.route.ascentTime,
          descentDistanceKm: t.route.descentDistanceKm,
          descentTime: t.route.descentTime,
          createdAt: publishedAt,
        },
      });
      await prisma.packageItineraryDay.createMany({
        data: t.days.map((d) => ({
          id: uuidv7(), packageId, dayNumber: d.dayNumber, title: d.title, description: d.description, imageUrls: d.imageUrls,
        })),
      });
      packages++;

      const price = Math.round((basePrice * PRICE_MULTIPLIER[vendorIndex]!) / 50) * 50;
      const scheduleData = (startDate: Date, availableSeats: number, status: "OPEN" | "COMPLETED") => ({
            id: uuidv7(),
            packageId,
            startDate,
            endDate: addDays(startDate, t.trek.durationDays - 1),
            bookingStartDate: status === "OPEN" ? now : addDays(startDate, -60),
            bookingEndDate: addDays(startDate, -3),
            currency: "INR",
            minParticipants: Math.min(minParticipants, maxParticipants),
            maxParticipants,
            availableSeats,
            status,
            publishedAt: status === "OPEN" ? publishedAt : addDays(startDate, -60),
            pricePaise: price * 100,
            adultPricePaise: price * 100,
            childPricePaise: Math.round((price * 0.85) / 50) * 50 * 100,
            allowPartialPayment: true,
            depositType: "PERCENTAGE" as const,
            depositValue: 20,
            balanceDueDaysBeforeStart: 15,
            cancellationPolicy:
              "Full refund if cancelled at least 6 days before departure. 50% refund between 2 and 6 days before departure. No refund within 48 hours of departure.",
      });

      // Departures inside the trek's season, staggered per vendor.
      const starts = seasonalDepartures(t.plan.bestSeason, addDays(now, 14 + vendorIndex * 7), SCHEDULES_PER_PACKAGE);
      let last = { id: "", availableSeats: 0 };
      for (const [s, startDate] of starts.entries()) {
        // The next departure of every other package is nearly full ("Almost Full" badge).
        const availableSeats = s === 0 && packages % 2 === 0 ? Math.min(4, maxParticipants) : maxParticipants;
        const data = scheduleData(startDate, availableSeats, "OPEN");
        await prisma.packageSchedule.create({ data });
        last = { id: data.id, availableSeats };
        schedules++;
      }

      const activity = await seedPackageActivity(prisma, {
        index: packages - 1,
        packageId,
        bestSeason: t.plan.bestSeason,
        durationDays: t.trek.durationDays,
        pricePaise: price * 100,
        maxParticipants,
        schedule: scheduleData,
        upcoming: last,
      }, travellers, now);
      bookings += activity.bookings;
      reviews += activity.reviews;
    }
  }
  console.log(`Created ${packages} packages and ${schedules} upcoming schedules.`);
  console.log(`Seeded ${travellers.length} travellers, ${bookings} bookings (with payments) and ${reviews} reviews.`);

  await seedGuideCredentials();
  console.log("Seeded trek-leader experience, certifications and badges.");
  console.log("\nNext: pnpm --filter api db:post-push   (geo index), then weather:backfill (optional).");
}

if (process.argv[1]?.includes("seed-staging")) main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
