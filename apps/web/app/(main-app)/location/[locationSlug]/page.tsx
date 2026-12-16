import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Breadcrumb from "@/components/shared/breadcrumb";
import { Footer } from "@/components/shared/footer";
import { CarouselSection } from "@/components/shared/carousel-section";
import { TrekCard } from "@/components/shared/trek-card";
import { BlogInspiration } from "@/components/home/blog-inspiration";
import { LocationHero } from "@/components/location/location-hero";
import { LocationOverview } from "@/components/location/location-overview";
import { LocationBackdrop } from "@/components/location/location-backdrop";
import { LocationHighlights } from "@/components/location/location-highlights";
import { LocationGeneralInfoSection } from "@/components/location/location-general-info";
import { NearbyPlaces } from "@/components/shared/nearby-places";
import { getLocationPageBySlug } from "@/api/location/location.api";
import { toLocationCrumbs, toLocationData, toNearbyPlaces } from "@/lib/location-content";

import Divider from "@repo/ui/components/divider";

interface LocationPageProps {
  params: Promise<{ locationSlug: string }>;
}

// Popular trek cards carry live prices; re-render at most every 5 minutes
// instead of serving the first-ever render indefinitely.
export const revalidate = 300;

export async function generateMetadata({ params }: LocationPageProps): Promise<Metadata> {
  const { locationSlug } = await params;
  const page = await getLocationPageBySlug(locationSlug);

  if (!page) {
    return { title: "Location not found | Scoutripper" };
  }

  const location = toLocationData(page);

  return {
    title: `${location.name} | Scoutripper`,
    description: location.tagline,
    alternates: { canonical: `/location/${page.slug}` },
  };
}

export default async function LocationPage({ params }: LocationPageProps) {
  const { locationSlug } = await params;
  const page = await getLocationPageBySlug(locationSlug);

  if (!page) {
    notFound();
  }

  const location = toLocationData(page);
  const nearbyPlaces = toNearbyPlaces(page.nearbyPlaces);
  // Parent levels link to their own pages; the last crumb is this location.
  const crumbs = toLocationCrumbs(page.ancestors.slice(0, -1));

  return (
    <div>      <main>
        <Breadcrumb items={[...crumbs, { label: location.name }]} />

        <div className="max-w-360 pt-4 px-4 sm:px-6 lg:px-8 mx-auto">
          <LocationHero slug={location.slug} name={location.name} tagline={location.tagline} heroImage={location.heroImage} />
          <LocationOverview name={location.name} whatToKnow={location.whatToKnow} />
          <Divider className="my-6" />
          <LocationBackdrop title={location.backdropTitle} description={location.backdrop} />
          <Divider className="my-6" />
          <LocationHighlights highlights={location.highlights} />
        </div>
        <LocationGeneralInfoSection info={location.generalInfo} />

        <NearbyPlaces places={nearbyPlaces} />

        {page.popularTreks.length > 0 && (
          <CarouselSection title="Most Popular Treks" subtitle={`Treks in and around ${location.name}`}>
            {page.popularTreks.map((trek, index) => (
              <TrekCard
                key={trek.id}
                id={trek.id}
                slug={trek.slug}
                title={trek.name}
                image={trek.coverImageUrl ?? "/trek-category-bg.png"}
                location={trek.locationName ?? ""}
                durationDays={trek.durationDays}
                distanceKm={trek.distanceKm}
                maxAltitudeFt={trek.maxAltitudeFt}
                rating={trek.rating}
                price={trek.startingPrice}
                className="shrink-0 snap-start w-[calc(50%-12px)] md:w-[calc(33.333%-16px)] lg:w-[calc(25%-18px)]"
                priority={index < 2}
              />
            ))}
          </CarouselSection>
        )}
        <BlogInspiration />
      </main>
      <Footer />
    </div>
  );
}
