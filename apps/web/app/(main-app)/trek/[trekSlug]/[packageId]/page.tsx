import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Footer } from "@/components/shared/footer";
import { Metadata } from "next";
import Breadcrumb from "@/components/shared/breadcrumb";
import StickySidebar from "@/components/shared/sticky-sidebar";
import { PackageGallery } from "@/components/trek/package-details/package-gallery";
import PackageHeader from "@/components/trek/package-details/package-header";
import { PackageStats } from "@/components/trek/package-details/package-stats";
import Divider from "@repo/ui/components/divider";
import PackageIntro from "@/components/trek/package-details/package-intro";
import PackageItinerary from "@/components/trek/package-details/package-itinerary";
import { PackageInfoSections } from "@/components/trek/package-details/package-info-sections";
import { FitnessSafetySections } from "@/components/trek/package-details/fitness-safety-sections";
import BookingWidget from "@/components/trek/package-details/booking-widget";
import { getPackageById } from "@/api/package/package.api";
import { toLocationCrumbs, toNearbyPlaces } from "@/lib/location-content";
import { PackageProvider } from "@/components/trek/package-details/package-provider";
import { NearbyPlaces } from "@/components/shared/nearby-places";
import { FeaturedTreks, FeaturedTreksSkeleton } from "@/components/trek/trek-details/featured-treks";
import { adultStartingPrice } from "@/lib/adult-price";
import { childPolicyOf } from "@/lib/child-policy";
import { isQualification } from "@/lib/qualifications";

interface TrekPackagePageProps {
    params: Promise<{ trekSlug: string; packageId: string }>;
}

// Package prices and open dates change as vendors edit them; without this the
// route would be served from its first-ever render indefinitely.
export const revalidate = 300;

export async function generateMetadata({ params }: TrekPackagePageProps): Promise<Metadata> {
    const { packageId } = await params;
    const pkg = await getPackageById(packageId);

    if (!pkg) {
        return {
            title: "Package not found | Scoutripper",
        };
    }

    return {
        title: `${pkg.title ?? pkg.trekInfo.name} | Scoutripper`,
        description: pkg.trekInfo.overview ?? pkg.description ?? undefined,
    };
}

export default async function TrekPackagePage({ params }: TrekPackagePageProps) {
    const { trekSlug, packageId } = await params;
    const pkg = await getPackageById(packageId);

    if (!pkg) {
        notFound();
    }

    const title = pkg.title ?? pkg.trekInfo.name;
    // What an adult pays: the API's startingPrice also counts child prices (public-pages checklist).
    const fromPrice = adultStartingPrice(pkg.schedules);
    const galleryImages = Array.from(new Set(pkg.galleryImages.filter(Boolean)));

    // Tags are resolved and capped by the API (platform, computed, vendor, derived);
    // the location chip is page-level data.
    const headerBadges = Array.from(new Set(
        [...pkg.tags.map((tag) => tag.label), pkg.location?.name].filter((label): label is string => Boolean(label)),
    ));
    // A stat card only shows when the vendor entered that leg.
    const ascent = pkg.ascentDistanceKm != null || pkg.ascentTime
        ? { distanceKm: pkg.ascentDistanceKm, time: pkg.ascentTime }
        : null;
    const descent = pkg.descentDistanceKm != null || pkg.descentTime
        ? { distanceKm: pkg.descentDistanceKm, time: pkg.descentTime }
        : null;

    return (
        <div className="bg-white min-h-screen">
            <main>
                <Breadcrumb
                    items={[
                        { label: "Treks", href: "/treks" },
                        ...toLocationCrumbs(pkg.locationAncestors),
                        { label: pkg.trekInfo.name, href: `/trek/${trekSlug}` },
                        { label: title },
                    ]}
                    backHref={`/trek/${trekSlug}`}
                    backLabel={pkg.trekInfo.name}
                />
                <div className="w-full max-w-360 mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr_400px] gap-10 lg:gap-12 mt-7">
                        <div className="lg:col-span-2 flex flex-col gap-6">
                            <PackageGallery title={title} images={galleryImages} />
                            <PackageHeader title={title} badges={headerBadges} />
                            <PackageStats
                                maxAltitude={pkg.trekInfo.maxAltitude}
                                ascent={ascent}
                                descent={descent}
                                difficulty={pkg.difficulty ?? undefined}
                            />
                            <Divider />
                            <PackageIntro description={pkg.trekInfo.overview ?? pkg.description ?? ""} />
                            <PackageItinerary
                                packageTitle={title}
                                days={pkg.itineraryDays}
                                fallbackImage={galleryImages[0]}
                            />
                            <PackageInfoSections
                                inclusions={pkg.inclusions}
                                exclusions={pkg.exclusions}
                                highlights={pkg.highlights}
                            />
                            {pkg.trekLeader.name && (
                                <PackageProvider
                                    name={pkg.trekLeader.name}
                                    avatarUrl={pkg.trekLeader.avatarUrl}
                                    badges={pkg.trekLeader.badges.filter(isQualification)}
                                    experienceYears={pkg.trekLeader.experienceYears}
                                    bio={pkg.trekLeader.bio}
                                    rating={pkg.trekLeader.rating}
                                    reviewCount={pkg.trekLeader.reviewCount}
                                    quote={pkg.trekLeader.quote}
                                    href={pkg.trekLeader.hostId ? `/host/${pkg.trekLeader.hostId}` : null}
                                />
                            )}
                        </div>
                        <div className="lg:col-span-1">
                            <StickySidebar >
                                <BookingWidget
                                    packageId={pkg.id}
                                    startingPrice={fromPrice?.price ?? null}
                                    currency={fromPrice?.currency ?? pkg.currency}
                                    schedules={pkg.schedules}
                                    childPolicy={childPolicyOf(pkg)}
                                />
                            </StickySidebar>
                        </div>
                    </div>
                </div>
                <Divider className="mt-9.5" />
                <FitnessSafetySections
                    trekName={pkg.trekInfo.name}
                    fitnessInfo={pkg.fitnessAndExperienceRequirement ?? pkg.trekInfo.fitnessInfo}
                    difficulty={pkg.difficulty ?? undefined}
                />
                <Divider />
                <NearbyPlaces places={toNearbyPlaces(pkg.nearbyLocations)} />
                <Suspense fallback={<FeaturedTreksSkeleton />}>
                    <FeaturedTreks />
                </Suspense>
            </main>
            <Footer />
        </div>
    )
}
