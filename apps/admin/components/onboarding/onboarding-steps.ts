/** Onboarding wizard steps and the copy shown for each. */
export const STEPS = {
    IDENTITY: 1,
    ROLE: 2,
    // EXPERTISE: 3,
    EXPERIENCE: 3,
    UPLOAD_CERTIFICATE: 4,
} as const;

export const STEP_METADATA = {
    [STEPS.IDENTITY]: {
        title: "Identity",
        subtitle: "Tell us about yourself",
        heading: "Let's get to know you",
        subheading: "Your profile helps trekkers verify who you are. This information builds trust in the Scoutripper community.",
    },
    [STEPS.ROLE]: {
        title: " Choose the role",
        subtitle: "Tell us about yourself",
        heading: "What best describes your role?",
        subheading: "Choose the role that best fits how you'll work with Scoutripper. Your onboarding, certification requirements, and profile type will be tailored to your selection.",
    },
    // [STEPS.EXPERTISE]: {
    //     title: "Expertise",
    //     subtitle: "Tell us about yourself",
    //     heading: "What is your Philosophy",
    //     subheading: "Share your core beliefs and approach to trekking and guiding.",
    // },
    [STEPS.EXPERIENCE]: {
        title: "Share Experience",
        subtitle: "Tell us about yourself",
        heading: "Share Experience",
        subheading: "This information helps trekkers understand your experience level and builds trust in your leadership on the trail.",
    },
    [STEPS.UPLOAD_CERTIFICATE]: {
        title: "Upload Certificate",
        subtitle: "Tell us about yourself",
        heading: "Certifications & Training",
        subheading: "Showcase your expertise to build trust with trekkers.",
    }
};
