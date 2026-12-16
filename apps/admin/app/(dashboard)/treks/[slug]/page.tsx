import { ActivityInsights } from "@/components/activities/insights/activity-insights";

/** One package: its bookings and departures. The segment is the package id, as in /treks/{id}/edit. */
export default async function ActivityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <ActivityInsights packageId={slug} />;
}
