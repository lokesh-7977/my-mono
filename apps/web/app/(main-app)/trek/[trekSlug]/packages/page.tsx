import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/shared/navbar";
import { Footer } from "@/components/shared/footer";
import Breadcrumb from "@/components/shared/breadcrumb";
import { Skeleton } from "@/components/shared/skeleton";
import { TrekPackagesHeader } from "@/components/trek/packages/trek-packages-header";
import { PackageFilterBar } from "@/components/trek/packages/package-filter-bar";
import { PackageCount, PackageResults, PackageResultsSkeleton } from "@/components/trek/packages/package-results";
import { activeFilters, toListingParams } from "@/components/trek/packages/package-filters";
import { getTrekBySlug } from "@/api/trek/trek.api";
import { toLocationCrumbs, toNearbyPlaces } from "@/lib/location-content";
import { MAX_PAGES } from "@/lib/trek-package-listing";
import Divider from "@repo/ui/components/divider";
import { FitnessSafetySections } from "@/components/trek/trek-details/fitness-safety-sections";
import { FaqMission } from "@/components/home/faq-mission";
import { NearbyPlaces } from "@/components/shared/nearby-places";
import { FeaturedTreks, FeaturedTreksSkeleton } from "@/components/trek/trek-details/featured-treks";

type SearchParams = Record<string, string | string[] | undefined>;

interface TrekPackagesPageProps {
    params: Promise<{ trekSlug: string }>;
    searchParams: Promise<SearchParams>;
}

const pageCount = (params: SearchParams) => {
    const raw = Number(Array.isArray(params.page) ? params.page[0] : params.page);
    return Number.isInteger(raw) && raw > 1 ? Math.min(raw, MAX_PAGES) : 1;
};

export async function generateMetadata({ params }: TrekPackagesPageProps): Promise<Metadata> {
    const trek = await getTrekBySlug((await params).trekSlug);
    if (!trek) return { title: "Trek not found | Scoutripper" };
    return {
        title: `${trek.name} packages | Scoutripper`,
        description: `Compare every ${trek.name} package: prices, dates, trek leaders and ratings.`,
        // Filtered and paged views are the same page for search engines.
        alternates: { canonical: `/trek/${trek.slug}/packages` },
    };
}

export default async function TrekPackagesPage({ params, searchParams }: TrekPackagesPageProps) {
    const { trekSlug } = await params;
    const query = await searchParams;
    const trek = await getTrekBySlug(trekSlug);
    if (!trek) notFound();

    const pages = pageCount(query);
    // Filters + sort only. Keying the Suspense boundaries on it shows the
    // shimmer on a filter change, while Load More keeps the current cards.
    const listingQuery = new URLSearchParams(toListingParams(query)).toString();

    const nextQuery = new URLSearchParams(
        Object.entries(query).flatMap(([key, value]) =>
            value === undefined ? [] : (Array.isArray(value) ? value : [value]).map((entry) => [key, entry] as [string, string]),
        ),
    );
    nextQuery.set("page", String(pages + 1));

    return (
        <div className="bg-white min-h-screen">
            <Navbar />
            <main>
                <Breadcrumb
                    items={[
                        { label: "Treks", href: "/treks" },
                        ...toLocationCrumbs(trek.locationAncestors),
                        { label: trek.name, href: `/trek/${trek.slug}` },
                        { label: "Packages" },
                    ]}
                    backHref={`/trek/${trek.slug}`}
                    backLabel={trek.name}
                />

                <TrekPackagesHeader
                    trek={{
                        name: trek.name,
                        slug: trek.slug,
                        coverImageUrl: trek.coverImageUrl,
                        locationName: trek.location.name,
                        durationDays: trek.durationDays,
                        difficulty: trek.difficulty,
                    }}
                    count={
                        <Suspense key={listingQuery} fallback={<Skeleton className="inline-block h-4 w-20 align-middle" />}>
                            <PackageCount trekId={trek.id} listingQuery={listingQuery} pages={pages} />
                        </Suspense>
                    }
                />

                <div className="max-w-360 mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <PackageFilterBar />
                    <Suspense key={listingQuery} fallback={<PackageResultsSkeleton />}>
                        <PackageResults
                            trek={trek}
                            listingQuery={listingQuery}
                            pages={pages}
                            nextHref={`?${nextQuery.toString()}`}
                            hasFilters={activeFilters(query).length > 0}
                        />
                    </Suspense>
                </div>

                {/* Same trek context as the trek page, below the listing. */}
                <Divider className="mt-4" />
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
                <Suspense fallback={<FeaturedTreksSkeleton />}>
                    <FeaturedTreks excludeId={trek.id} />
                </Suspense>
            </main>
            <Footer />
        </div>
    );
}
