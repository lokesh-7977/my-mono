import type { RoleValues } from "./role.schema";

export interface RoleOption {
    id: RoleValues["vendorType"];
    title: string;
    description: string;
    tags: string[];
}

/** Role cards: picked on the Role step, shown again on the Experience step. */
export const ROLES: RoleOption[] = [
    {
        id: "TREK_LEADER",
        title: "Trek Leader",
        description: "IMF / NIM certified. Leads groups on Himalayan trails. Creates and sells named trek packages.",
        tags: ["BMC/IMF certified", "2 Years Exp", "10% commission"],
    },
    {
        id: "LOCAL_TRAIL_GUIDE",
        title: "Local Trail Guide",
        description: "Deep local trail knowledge. Assists certified leaders or leads day treks on specific verified trails.",
        tags: ["Trail specialist", "Specific trails only", "10% commission"],
    },
    {
        id: "MOUNTAINEER",
        title: "Mountaineer",
        description: "Technical climber and expedition leader. High-altitude, technical routes, peak summits, glacier work.",
        tags: ["Technical routes", "Expedition leader", "IMF affiliation preferred"],
    },
    {
        id: "EXPERIENCE_ORGANIZER",
        title: "Experience Organiser",
        description: "Creates and hosts multi-day trips, weekend getaways, cultural treks, and curated Himalayan experiences.",
        tags: ["Multi-day trips", "Cultural experiences", "Trip planning required"],
    },
    {
        id: "ACTIVITY_HOST",
        title: "Activity Host",
        description: "Hosts specific outdoor activities - rock climbing, rappelling, kayaking, camping, yoga retreats, bird watching.",
        tags: ["Day activities", "Skill-based hosting", "Activity insurance required"],
    },
];

export const findRole = (id: RoleValues["vendorType"] | undefined) => ROLES.find((role) => role.id === id);
