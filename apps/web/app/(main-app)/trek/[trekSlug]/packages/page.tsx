import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDown } from "lucide-react";
import { Navbar } from "@/components/shared/navbar";
import { Footer } from "@/components/shared/footer";
import Breadcrumb from "@/components/shared/breadcrumb";
import { PackageCard } from "@/components/shared/package-card";
import { OutlineLink } from "@/components/shared/outline-link";
import { TrekPackagesHeader } from "@/components/trek/packages/trek-packages-header";
import { PackageFilterBar } from "@/components/trek/packages/package-filter-bar";
import { activeFilters, toListingParams } from "@/components/trek/packages/package-filters";
import { getTrekBySlug } from "@/api/trek/trek.api";
import { getPackagesForTrek } from "@/api/package/package.api";
import { toLocationCrumbs, toNearbyPlaces } from "@/lib/location-content";
import Divider from "@repo/ui/components/divider";
import { FitnessSafetySections } from "@/components/trek/trek-details/fitness-safety-sections";
import { FaqMission } from "@/components/home/faq-mission";
import { NearbyPlaces } from "@/components/shared/nearby-places";
import { FeaturedTreks } from "@/components/trek/trek-details/featured-treks";
import { toListingPackageCards } from "@/lib/trek-package-cards";

type SearchParams = Record<string, string | string[] | undefined>;

interface TrekPackagesPageProps {
    params: Promise<{ trekSlug: string }>;
    searchParams: Promise<SearchParams>;
}

const PAGE_SIZE = 20;
/** "Load more" re-fetches pages 1..n; cap n so a hand-edited URL can't fan out. */
const MAX_PAGES = 10;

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
    const listingParams = toListingParams(query);
    const results = await Promise.all(
        Array.from({ length: pages }, (_, index) =>
            getPackagesForTrek(trek.id, { ...listingParams, page: String(index + 1), limit: String(PAGE_SIZE) }),
        ),
    );
    const last = results[results.length - 1]!;
    const cards = toListingPackageCards(trek, results.flatMap((result) => result.packages));

    const nextQuery = new URLSearchParams(
        Object.entries(query).flatMap(([key, value]) =>
            value === undefined ? [] : (Array.isArray(value) ? value : [value]).map((entry) => [key, entry] as [string, string]),
        ),
    );
    nextQuery.set("page", String(pages + 1));
    const canLoadMore = last.hasNextPage && pages < MAX_PAGES;
    const hasFilters = activeFilters(query).length > 0;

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
                    total={last.total}
                />

                <div className="max-w-360 mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <PackageFilterBar />

                    {cards.length > 0 ? (
                        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-x-5 gap-y-8">
                            {cards.map((card, index) => (
                                <PackageCard key={card.id} {...card} priority={index < 5} className="w-full" />
                            ))}
                        </div>
                    ) : (
                        <div className="mt-12 flex flex-col items-center gap-4 rounded-2xl border border-dashed border-zinc-300 px-6 py-16 text-center">
                            <p className="text-base font-semibold text-foreground">
                                {hasFilters ? "No packages match these filters." : `No open packages for ${trek.name} yet.`}
                            </p>
                            {hasFilters && <OutlineLink href={`/trek/${trek.slug}/packages`}>Clear filters</OutlineLink>}
                        </div>
                    )}

                    {canLoadMore && (
                        <div className="mt-10 flex justify-center">
                            <Link
                                href={`?${nextQuery.toString()}`}
                                scroll={false}
                                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-5 text-sm font-bold text-white transition-colors hover:bg-primary/90"
                            >
                                Load More
                                <ArrowDown className="size-4" />
                            </Link>
                        </div>
                    )}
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
                <FeaturedTreks />
            </main>
            <Footer />
        </div>
    );
}
