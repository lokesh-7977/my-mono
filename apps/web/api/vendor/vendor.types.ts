import type { TrekDifficulty } from "../trek/trek.types";

export type VendorType =
  | "TREK_LEADER"
  | "LOCAL_TRAIL_GUIDE"
  | "MOUNTAINEER"
  | "EXPERIENCE_ORGANIZER"
  | "ACTIVITY_HOST"
  | "CAMP_OPERATOR";

/** Published public package of the vendor, ready for a package card. */
export interface VendorPackage {
  id: string;
  title: string | null;
  description: string | null;
  galleryImages: string[];
  durationDays: number | null;
  distanceKm: number | null;
  difficulty: TrekDifficulty | null;
  trek: { name: string; slug: string; maxAltitude: number | null };
  startingPrice: number | null;
  currency: string | null;
}

/**
 * GET /api/vendor/{vendorId}/public-profile. `id` is the VendorProfile id
 * (the host page's id). Only approved vendors are returned; certifications
 * and experiences are approved ones only.
 */
export interface VendorPublicProfile {
  id: string;
  name: string | null;
  avatarUrl: string | null;
  bio: string | null;
  location: { city: string | null; state: string | null; country: string | null };
  languages: string[];
  professionalInfo: {
    vendorType: VendorType | null;
    experienceYears: number | null;
    treksLed: number | null;
    regionsWorkedIn: string[];
  };
  experiences: {
    id: string;
    description: string;
    imageUrls: string[];
    trekName: string | null;
    difficulty: string | null;
    roleDuringTrek: string | null;
    completedAt: string | null;
    duration: number | null;
    altitude: number | null;
  }[];
  certifications: {
    id: string;
    title: string;
    issuingOrganization: string;
    issuedAt: string | null;
    expiresAt: string | null;
  }[];
  badges: { id: string; name: string; description: string | null; iconUrl: string | null }[];
  packages: VendorPackage[];
}
