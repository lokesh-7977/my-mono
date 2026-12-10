import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { stepFromSlug } from "@/components/onboarding/onboarding-steps";
import { requireEditableOnboarding } from "@/lib/auth/server-session";

/** `?step=experience` opens that step (the review page's edit links). */
export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
    // Locked once submitted: the review page shows the status instead.
    await requireEditableOnboarding();
    const { step } = await searchParams;
    return <OnboardingWizard initialStep={stepFromSlug(step)} />;
}
