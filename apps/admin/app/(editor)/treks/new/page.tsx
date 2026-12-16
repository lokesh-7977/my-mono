import { TrekCreateWizard } from "@/components/trek/trek-create/trek-create-wizard";

/** `?draft={id}` continues that draft. */
export default async function NewTrekPage({ searchParams }: { searchParams: Promise<{ draft?: string | string[] }> }) {
    const { draft } = await searchParams;
    return <TrekCreateWizard initialDraftId={typeof draft === "string" && draft ? draft : undefined} />;
}
