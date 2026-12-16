import type { VendorPublicProfile, VendorType } from "@/api/vendor/vendor.types";
import type { PackageCardData } from "@/lib/trek-package-cards";
import type { Language } from "@/api/language/language.types";
import { languageNames } from "@/lib/language-names";
import { isQualification } from "@/lib/qualifications";

/** What the host page renders, mapped from the public vendor profile. */

export type ChipTone = "blue" | "green" | "purple";
export type CertificationIcon = "first-aid" | "mountain" | "leaf";

export interface HostProfile {
  id: string;
  name: string;
  firstName: string;
  location: string | null;
  avatarUrl: string | null;
  bannerUrl: string;
  /** The API only returns approved vendors. */
  verified: boolean;
  treksLed: number | null;
  experienceYears: number | null;
  chips: { label: string; tone: ChipTone }[];
  bio: string | null;
  languages: string[];
  profession: string | null;
  certifications: { title: string; detail: string; icon: CertificationIcon }[];
  /** Not in the API yet; the section is hidden while null. */
  sustainability: {
    summary: string;
    stats: { value: string; unit?: string; label: string }[];
    guidelinesHref: string;
  } | null;
  photos: { src: string; alt: string }[];
  packages: PackageCardData[];
}

const DEFAULT_BANNER = "/images/mountain-philosophy.png";
const DEFAULT_PACKAGE_IMAGE = "/trek-category-bg.png";
const MAX_PHOTOS = 12;
const CHIP_TONES: ChipTone[] = ["green", "blue", "purple"];
const METRES_TO_FEET = 3.28084;

const VENDOR_TYPE_LABEL: Record<VendorType, string> = {
  TREK_LEADER: "Trek Leader",
  LOCAL_TRAIL_GUIDE: "Local Trail Guide",
  MOUNTAINEER: "Mountaineer & Guide",
  EXPERIENCE_ORGANIZER: "Experience Organizer",
  ACTIVITY_HOST: "Activity Host",
  CAMP_OPERATOR: "Camp Operator",
};

const MONTH_YEAR = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" });

/** Pick an icon from the certificate's title. */
function certificationIcon(title: string): CertificationIcon {
  if (/first aid|first responder|wfr|wfa|medical/i.test(title)) return "first-aid";
  if (/leave no trace|lnt|eco|sustainab/i.test(title)) return "leaf";
  return "mountain";
}

function certificationDetail(cert: VendorPublicProfile["certifications"][number]): string {
  if (cert.expiresAt) return `${cert.issuingOrganization}, Valid till ${MONTH_YEAR.format(new Date(cert.expiresAt))}`;
  if (cert.issuedAt) return `${cert.issuingOrganization}, ${new Date(cert.issuedAt).getFullYear()}`;
  return cert.issuingOrganization;
}

/** Trek-experience photos first (the host's own), then package photos; deduplicated. */
function profilePhotos(vendor: VendorPublicProfile): HostProfile["photos"] {
  const seen = new Set<string>();
  const photos: HostProfile["photos"] = [];
  const add = (src: string, alt: string) => {
    if (!src || seen.has(src) || photos.length >= MAX_PHOTOS) return;
    seen.add(src);
    photos.push({ src, alt });
  };
  for (const experience of vendor.experiences) {
    for (const src of experience.imageUrls) add(src, experience.trekName ?? "Trek photo");
  }
  for (const pkg of vendor.packages) {
    for (const src of pkg.galleryImages) add(src, pkg.title ?? pkg.trek.name);
  }
  return photos;
}

function packageCard(pkg: VendorPublicProfile["packages"][number]): PackageCardData {
  return {
    id: pkg.id,
    href: `/trek/${pkg.trek.slug}/${pkg.id}`,
    title: pkg.title ?? pkg.trek.name,
    image: pkg.galleryImages[0] ?? DEFAULT_PACKAGE_IMAGE,
    durationDays: pkg.durationDays ?? 0,
    distanceKm: pkg.distanceKm ?? undefined,
    maxAltitudeFt: pkg.trek.maxAltitude != null ? Math.round(pkg.trek.maxAltitude * METRES_TO_FEET) : undefined,
    price: pkg.startingPrice,
  };
}

/** `knownLanguages`: the profile holds language codes, and this gives their names. */
export function toHostProfile(vendor: VendorPublicProfile, knownLanguages: Language[]): HostProfile {
  const name = vendor.name?.trim() || "Scoutripper Host";
  const photos = profilePhotos(vendor);
  const location = [vendor.location.city, vendor.location.state].filter(Boolean).join(", ");
  const vendorType = vendor.professionalInfo.vendorType;

  return {
    id: vendor.id,
    name,
    firstName: name.split(" ")[0]!,
    location: location || null,
    avatarUrl: vendor.avatarUrl,
    bannerUrl: photos[0]?.src ?? DEFAULT_BANNER,
    verified: true,
    treksLed: vendor.professionalInfo.treksLed,
    experienceYears: vendor.professionalInfo.experienceYears,
    chips: vendor.badges.map((badge, index) => ({ label: badge.name, tone: CHIP_TONES[index % CHIP_TONES.length]! })),
    bio: vendor.bio?.trim() || null,
    languages: languageNames(vendor.languages, knownLanguages),
    profession: vendorType ? VENDOR_TYPE_LABEL[vendorType] : null,
    certifications: vendor.certifications.filter((cert) => isQualification(cert.title)).map((cert) => ({
      title: cert.title,
      detail: certificationDetail(cert),
      icon: certificationIcon(cert.title),
    })),
    sustainability: null,
    photos,
    // Unpriced packages have nothing to book (same rule as trek cards).
    packages: vendor.packages.filter((pkg) => pkg.startingPrice != null).map(packageCard),
  };
}
