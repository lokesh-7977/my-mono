import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { stepFromSlug } from "@/components/onboarding/onboarding-steps";

/** `?step=experience` opens that step (the review page's edit links). */
export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
    const { step } = await searchParams;
    return <OnboardingWizard initialStep={stepFromSlug(step)} />;
}
