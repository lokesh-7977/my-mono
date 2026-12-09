export const onboardingEndpoints = {
  profile: { key: "onboarding-profile", endpoint: "/onboarding/profile" },
  vendorProfile: { key: "onboarding-vendor-profile", endpoint: "/onboarding/vendor-profile" },
  vendorExpertise: { key: "onboarding-vendor-expertise", endpoint: "/onboarding/vendor-profile/expertise" },
  experiences: { key: "onboarding-experiences", endpoint: "/onboarding/experiences" },
  certifications: { key: "onboarding-certifications", endpoint: "/onboarding/certifications" },
} as const;
