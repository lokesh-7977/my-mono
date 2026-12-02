import { notFound } from "next/navigation";
import { Navbar } from "@/components/shared/navbar";
import { Footer } from "@/components/shared/footer";
import { Metadata } from "next";
import Breadcrumb from "@/components/shared/breadcrumb";
import { TrekStats } from "@/components/trek/trek-details/trek-stats";
import { TrekContent } from "@/components/trek/trek-details/trek-content";
import StickySidebar from "@/components/shared/sticky-sidebar";
import { TrekItinerary } from "@/components/trek/trek-details/trek-itinerary";
import TrekHighlights from "@/components/trek/trek-details/trek-highlights";
import { FeaturedPackages } from "@/components/trek/trek-details/featured-packages";
import { TrekInfoSections } from "@/components/trek/trek-details/trek-info-sections";
import { FitnessSafetySections } from "@/components/trek/trek-details/fitness-safety-sections";
import Divider from "@repo/ui/components/divider";
import { FaqMission } from "@/components/home/faq-mission";
import { FeaturedTreks } from "@/components/trek/trek-details/featured-treks";
import BookingCTA from "@/components/trek/trek-details/booking-cta";
import NeedHelpCard from "@/components/shared/need-help-card";
import { TrekGallery } from "@/components/trek/trek-gallery";
import { NearbyPlaces } from "@/components/shared/nearby-places";
import { toLocationCrumbs, toNearbyPlaces } from "@/lib/location-content";
import { getTrekBySlug } from "@/api/trek/trek.api";
import { getPackagesForTrek } from "@/api/package/package.api";

interface TrekPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
    params: Promise<{ trekSlug: string }>;
}

// Without this, Next treats the route as fully static (no dynamic APIs used)
// and serves the first-ever render forever — trek content edited later (by
// an admin, or this session's seed scripts) would never show up.
export const revalidate = 300;

export async function generateMetadata({ params }: TrekPageProps): Promise<Metadata> {
    const { trekSlug } = await params;
    const trek = await getTrekBySlug(trekSlug);

    if (!trek) {
        return {
            title: "Trek not found | Scoutripper",
        };
    }

    return {
        title: `${trek.name} | Scoutripper`,
        description: trek.shortDescription ?? trek.description,
    };
}

export default async function TrekPage({ params, searchParams }: TrekPageProps) {
    const { trekSlug } = await params;
    const trek = await getTrekBySlug(trekSlug);

    if (!trek) {
        notFound();
    }

    const filters = await searchParams;
    const listing = await getPackagesForTrek(trek.id, filters);
    const pageLink = (page: number) => {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) {
        for (const entry of Array.isArray(value) ? value : [value]) {
          if (entry) query.append(key, entry);
        }
      }
      query.set("page", String(page));
      return `?${query.toString()}`;
    };
    const packageCards = listing.packages.map(pkg => ({
      id: pkg.id, href: `/trek/${trek.slug}/${pkg.id}`, title: pkg.title ?? trek.name,
      image: pkg.image ?? "/trek-category-bg.png", durationDays: pkg.durationDays ?? trek.durationDays,
      distanceKm: pkg.distanceKm ?? undefined, maxAltitudeFt: pkg.maxAltitudeFt ?? undefined,
      price: pkg.startingPrice, rating: pkg.rating ?? undefined,
      guideName: pkg.guide.name ?? undefined, guideAvatarUrl: pkg.guide.avatarUrl ?? undefined, tags: pkg.tags,
    }));

    const galleryImages = Array.from(
        new Set([trek.coverImageUrl, ...trek.galleryImages].filter(Boolean)),
    ) as string[];

    return (
        <div className="bg-white min-h-screen">
            <Navbar />
            <main>
                <Breadcrumb
                    items={[
                        { label: "Treks", href: "/treks" },
                        ...toLocationCrumbs(trek.locationAncestors),
                        { label: trek.name },
                    ]}
                    backHref="/treks"
                    backLabel="All Treks"
                />
                <TrekGallery
                    title={trek.name}
                    location={trek.location.name}
                    images={galleryImages.length > 0 ? galleryImages : undefined}
                    quote={trek.tagline ?? undefined}
                    tag={trek.beginnerFriendly ? "Beginner Friendly" : undefined}
                />

                <div className="w-full max-w-360 mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr_400px] gap-10 lg:gap-12 mt-7">
                        <div className="lg:col-span-2 flex flex-col gap-6">
                            <TrekStats
                                durationDays={trek.durationDays}
                                distinctRoutes={trek.distinctRoutes}
                                maxAltitude={trek.maxAltitude}
                                difficulty={trek.difficulty}
                            />
                            <TrekContent
                                trekName={trek.name}
                                description={trek.overview ?? trek.description}
                                summary={trek.summary ?? null}
                            />
                            <TrekHighlights trekName={trek.name} highlights={trek.highlights ?? []} />
                            <TrekItinerary
                                trekName={trek.name}
                                routes={trek.routes}
                                fallbackImage={trek.coverImageUrl}
                            />
                        </div>
                        <div className="lg:col-span-1">
                            <StickySidebar >
                                <BookingCTA startingPrice={trek.startingPrice} currency={trek.currency} />
                                <NeedHelpCard />
                            </StickySidebar>
                        </div>
                    </div>
                </div>
                <Divider className="mt-9.5" />
                <form className="max-w-360 mx-auto flex flex-wrap gap-4 px-8 pt-6">
                  <label>Sort<select name="sort" defaultValue={String(filters.sort ?? "bookings_desc")} className="block border rounded p-2"><option value="bookings_desc">Most booked</option><option value="price_asc">Price low to high</option><option value="price_desc">Price high to low</option><option value="rating_desc">Highest rated</option><option value="newest">Newest</option></select></label>
                  <label>Minimum price<input name="minPrice" defaultValue={String(filters.minPrice ?? "")} type="number" min="0" className="block border rounded p-2" /></label>
                  <label>Maximum price<input name="maxPrice" defaultValue={String(filters.maxPrice ?? "")} type="number" min="0" className="block border rounded p-2" /></label>
                  <label>Minimum rating<input name="minRating" defaultValue={String(filters.minRating ?? "")} type="number" min="1" max="5" step="0.1" className="block border rounded p-2" /></label>
                  <label>Difficulty<select name="difficulty" defaultValue={String(filters.difficulty ?? "")} className="block border rounded p-2"><option value="">All</option><option value="EASY">Easy</option><option value="MODERATE">Moderate</option><option value="DIFFICULT">Difficult</option></select></label>
                  <label>Minimum days<input name="minDuration" defaultValue={String(filters.minDuration ?? "")} type="number" className="block border rounded p-2" /></label>
                  <label>Maximum days<input name="maxDuration" defaultValue={String(filters.maxDuration ?? "")} type="number" className="block border rounded p-2" /></label>
                  <label>Departures from<input name="startDate" defaultValue={String(filters.startDate ?? "")} type="date" className="block border rounded p-2" /></label>
                  <label>Departures until<input name="endDate" defaultValue={String(filters.endDate ?? "")} type="date" className="block border rounded p-2" /></label>
                  <label>Tag slug<input name="tag" defaultValue={String(filters.tag ?? "")} type="text" className="block border rounded p-2" /></label>
                  <button className="rounded bg-primary text-white px-4" type="submit">Filter packages</button>
                </form>
                <nav aria-label="Package pages" className="flex gap-4 px-8 py-4">
                  {listing.page > 1 && <a href={pageLink(listing.page - 1)}>Previous packages</a>}
                  {listing.hasNextPage && <a href={pageLink(listing.page + 1)}>More packages</a>}
                </nav>
                {packageCards.length === 0 && <p className="px-8 py-6">No packages match these filters.</p>}
                {packageCards.length > 0 && (
                    <>
                        <FeaturedPackages packages={packageCards} />
                        <Divider className="mt-9.5" />
                    </>
                )}
                <TrekInfoSections trekSlug={trek.slug} transportOptions={trek.howToReach}
                    trekName={trek.name}
                    howToReach={
                        trek.howToReach.length
                            ? trek.howToReach.map((option) => `${option.mode}: ${option.description}`).join("\n\n")
                            : null
                    }
                    permitInfo={trek.permitInfo}
                    difficulty={trek.difficulty}
                />
                <FitnessSafetySections
                    trekName={trek.name}
                    fitnessInfo={trek.fitnessInfo}
                    safetyInfo={trek.safetyInfo}
                    difficulty={trek.difficulty}
                />
                <Divider />
                <FaqMission
                    heading={`${trek.name} FAQs`}
                    faqs={trek.faqs.map((faq) => ({ question: faq.question, answer: faq.answer }))}
                />
                <Divider />
                <NearbyPlaces places={toNearbyPlaces(trek.nearbyLocations)} />
                <FeaturedTreks />
            </main>
            <Footer />
        </div>
    );
}
