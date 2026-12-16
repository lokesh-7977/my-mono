import ScheduleEditor from "@/components/trek/trek-edit/schedule-editor";

/** A package's departure calendar. The segment is the package id. */
export default async function DeparturesPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    return (
        <main className="min-h-screen flex flex-col">
            <ScheduleEditor packageId={slug} />
        </main>
    );
}
