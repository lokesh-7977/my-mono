import type { ReactNode } from "react";
import { SectionHeader } from "@/components/shared/section-header";
import { TrekCard } from "@/components/shared/trek-card";
import { CardSkeletons } from "@/components/shared/card-skeleton";
import { getFeaturedTreks } from "@/api/trek/trek.api";
import { toTrekCard } from "@/lib/trek-card";

/** Heading and grid, shared by the section and its skeleton so nothing moves when the cards arrive. */
function FeaturedTreksLayout({ children }: { children: ReactNode }) {
  return (
    <section className="w-full max-w-360 mx-auto px-4 sm:px-6 lg:px-8 py-16 bg-white">
      <SectionHeader
        title="Featured Treks"
        subtitle="Handpicked Treks for the Ultimate Experience"
        actionType="button"
        buttonText="View all"
        buttonHref="/treks"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">{children}</div>
    </section>
  );
}

export async function FeaturedTreks() {
  const treks = (await getFeaturedTreks()).map(toTrekCard);
  if (!treks.length) return null;
  return (
    <FeaturedTreksLayout>
      {treks.map((trek, index) => (
        <TrekCard key={trek.id} {...trek} priority={index < 2} />
      ))}
    </FeaturedTreksLayout>
  );
}

/** Suspense fallback for FeaturedTreks: same heading, two rows of shimmering cards, as many as the API sends today (8). */
export function FeaturedTreksSkeleton() {
  return (
    <FeaturedTreksLayout>
      <CardSkeletons count={8} variant="trek" />
    </FeaturedTreksLayout>
  );
}
