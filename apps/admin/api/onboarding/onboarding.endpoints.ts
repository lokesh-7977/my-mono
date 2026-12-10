export const onboardingEndpoints = {
  profile: { key: "onboarding-profile", endpoint: "/onboarding/profile" },
  vendorProfile: { key: "onboarding-vendor-profile", endpoint: "/onboarding/vendor-profile" },
  vendorExpertise: { key: "onboarding-vendor-expertise", endpoint: "/onboarding/vendor-profile/expertise" },
  experiences: { key: "onboarding-experiences", endpoint: "/onboarding/experiences" },
  experience: (id: string) => ({ key: "onboarding-experience", endpoint: `/onboarding/experiences/${encodeURIComponent(id)}` }),
  submit: { key: "onboarding-submit", endpoint: "/onboarding/submit" },
  certifications: { key: "onboarding-certifications", endpoint: "/onboarding/certifications" },
  certification: (id: string) => ({ key: "onboarding-certification", endpoint: `/onboarding/certifications/${encodeURIComponent(id)}` }),
} as const;
