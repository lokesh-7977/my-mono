import type { UpcomingDeparture } from "@/api/package/package.types";

// Placeholder team profile until the public team endpoint covers these fields.
// GET /api/team/{teamId}/public-profile already returns name, description,
// logoUrl, city/state and members (name, avatar, role); everything else here
// (stats, analytics, certifications, leader titles/bios/credentials) is not in
// the API yet. Staging has no teams.

export type TeamFactIcon = "location" | "team" | "specialty" | "verified";
export type TeamMetricIcon = "response" | "completion" | "safety";
export type TeamCertIcon = "first-aid" | "license" | "leaf" | "rescue";
export type LeaderCredentialIcon = "certified" | "nutrition";

export interface TeamLeader {
    id: string;
    name: string;
    title: string;
    bio: string;
    photoUrl: string;
    credential: { label: string; icon: LeaderCredentialIcon };
}

export interface TeamProfile {
    id: string;
    name: string;
    tagline: string;
    logoUrl: string;
    verified: boolean;
    stats: { rating: number; reviews: string; yearsExperience: number };
    facts: { icon: TeamFactIcon; text: string }[];
    about: string[];
    storyHref: string;
    metrics: { icon: TeamMetricIcon; label: string; value: string; caption: string; positive?: boolean }[];
    certifications: { icon: TeamCertIcon; title: string; description: string }[];
    leaders: TeamLeader[];
    /** Shaped like GET /api/package/upcoming-departures, which cannot filter by team yet. */
    departures: { items: UpcomingDeparture[]; total: number };
}

export const TEAM_PROFILE: TeamProfile = {
    id: "sample-team",
    name: "Himalayan Ascents",
    tagline: "Premier Trekking Organization",
    logoUrl: "/images/curator-portrait.png",
    verified: true,
    stats: { rating: 4.92, reviews: "1.2k", yearsExperience: 12 },
    facts: [
        { icon: "location", text: "Based in Manali, Himachal Pradesh" },
        { icon: "specialty", text: "Specializes in High Altitude Treks" },
        { icon: "team", text: "Team of 25+ certified guides" },
        { icon: "verified", text: "Identity & Safety Verified" },
    ],
    about: [
        "Founded in 2012, Himalayan Ascents is dedicated to providing safe, sustainable, and transformative mountain experiences. We believe in empowering local communities and preserving the pristine environment of the Himalayas.",
        "Our approach focuses on small group sizes, rigorous safety protocols, and deeply immersive cultural exchanges. Every itinerary is carefully crafted by experts who have spent their lives exploring these trails.",
    ],
    storyHref: "#story",
    metrics: [
        { icon: "response", label: "Response Rate", value: "98%", caption: "Usually responds within an hour", positive: true },
        { icon: "completion", label: "Completion Rate", value: "99.5%", caption: "Only 0.5% vendor cancellations" },
        { icon: "safety", label: "Safety Record", value: "100%", caption: "Zero major incidents in 5 yrs" },
    ],
    certifications: [
        { icon: "first-aid", title: "WFR Certified", description: "Wilderness First Responder trained staff on every trip." },
        { icon: "license", title: "IFMGA Licensed", description: "International Federation of Mountain Guides certified." },
        { icon: "leaf", title: "Sustainability Partner", description: "Committed to Leave No Trace and local conservation." },
        { icon: "rescue", title: "High-Alt Rescue", description: "Global rescue insurance partnerships for every trekker." },
    ],
    leaders: [
        {
            id: "leader-1",
            name: "Tenzin Norgay",
            title: "Senior Expedition Leader",
            bio: "Certified mountaineer with 15+ summits of peaks over 6000m across the Indian Himalaya.",
            photoUrl: "/images/testimonial-avatar-1.png",
            credential: { label: "NOLS Certified", icon: "certified" },
        },
        {
            id: "leader-2",
            name: "Anjali Sharma",
            title: "Cultural Guide & Trek Leader",
            bio: "Expert in local flora, fauna, and Himalayan folklore. Leads our village and meadow treks.",
            photoUrl: "/images/testimonial-avatar-2.png",
            credential: { label: "WFR Certified", icon: "certified" },
        },
        {
            id: "leader-3",
            name: "Rahul Verma",
            title: "Basecamp Manager",
            bio: "Ensures seamless logistics and high-quality meals at altitude on every departure.",
            photoUrl: "/images/curator-portrait.png",
            credential: { label: "Nutrition Expert", icon: "nutrition" },
        },
    ],
    departures: {
        total: 24,
        items: [
            {
                scheduleId: "sample-departure-1",
                packageId: "sample-package-1",
                masterTrekId: "sample-trek-1",
                title: "Hampta Pass Trek",
                image: "https://images.scoutripper.com/treks/hampta-pass-trek/beauty-of-hampta-pass-trek.jpg",
                difficulty: "MODERATE",
                durationDays: 6,
                startDate: "2027-01-12T00:00:00.000Z",
                endDate: "2027-01-17T00:00:00.000Z",
                price: 14500,
                availableSeats: 4,
            },
            {
                scheduleId: "sample-departure-2",
                packageId: "sample-package-2",
                masterTrekId: "sample-trek-2",
                title: "Bhrigu Lake Weekend",
                image: "/images/trek-memories-2.png",
                difficulty: "EASY",
                durationDays: 3,
                startDate: "2027-01-20T00:00:00.000Z",
                endDate: "2027-01-22T00:00:00.000Z",
                price: 6500,
                availableSeats: 12,
            },
        ],
    },
};

/** Stand-in for the team profile request; null when no team has this id. */
export async function getTeamProfile(id: string): Promise<TeamProfile | null> {
    return id === TEAM_PROFILE.id ? TEAM_PROFILE : null;
}
