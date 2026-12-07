// Placeholder host profile until a public host/guide profile endpoint exists.
// Shapes mirror what the page renders, so swapping in an API response only
// means replacing HOST_PROFILE with fetched data.

export type ChipTone = "blue" | "green" | "purple";
export type CertificationIcon = "first-aid" | "mountain" | "leaf";

export interface HostProfile {
    firstName: string;
    name: string;
    location: string;
    avatarUrl: string;
    bannerUrl: string;
    verified: boolean;
    stats: { rating: number; treksLed: string; ecoScore: string };
    chips: { label: string; tone: ChipTone }[];
    about: { lead: string; paragraphs: string[] };
    languages: string[];
    profession: string;
    certifications: { title: string; detail: string; icon: CertificationIcon }[];
    sustainability: {
        summary: string;
        stats: { value: string; unit?: string; label: string }[];
        guidelinesHref: string;
    };
}

export const HOST_PROFILE: HostProfile = {
    firstName: "Priya",
    name: "Priya Sharma",
    location: "Dharamshala, HP",
    avatarUrl: "/images/curator-portrait.png",
    bannerUrl: "/images/mountain-philosophy.png",
    verified: true,
    stats: { rating: 4.96, treksLed: "120+", ecoScore: "98%" },
    chips: [
        { label: "WFR Certified", tone: "blue" },
        { label: "LNT Master Educator", tone: "green" },
        { label: "BMC Grad", tone: "purple" },
    ],
    about: {
        lead: "With 8 years of experience leading expeditions across the Himalayas, I bring a unique insider's perspective on the local culture, traditions, and hidden trails of Himachal Pradesh.",
        paragraphs: [
            "My philosophy is simple: we are guests in the mountains. Every trek I lead focuses heavily on Leave No Trace principles, deeply connecting with local communities, and ensuring the absolute safety of my group. I specialize in high-altitude passes and immersive cultural village walks.",
        ],
    },
    languages: ["English", "Hindi", "Pahari"],
    profession: "Mountaineer & Guide",
    certifications: [
        { title: "Wilderness First Responder", detail: "NOLS India, Valid till Oct 2025", icon: "first-aid" },
        { title: "Basic Mountaineering Course", detail: "NIMAS, Grade A", icon: "mountain" },
        { title: "Leave No Trace Trainer", detail: "LNT Center for Outdoor Ethics", icon: "leaf" },
    ],
    sustainability: {
        summary: "Priya organizes routine clean-up drives on popular trails and ensures zero-waste policies on all her expeditions.",
        stats: [
            { value: "450", unit: "kg", label: "Plastic waste cleared" },
            { value: "12", label: "Clean-up treks led" },
        ],
        guidelinesHref: "/eco-guidelines",
    },
};
