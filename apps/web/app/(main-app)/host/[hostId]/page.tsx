import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Footer } from "@/components/shared/footer";
import { HostProfileHeader } from "@/components/host/host-profile-header";
import { CertificationsSection } from "@/components/host/certifications-section";
import { SustainabilityImpact } from "@/components/host/sustainability-impact";
import Divider from "@repo/ui/components/divider";
import { FeaturedPackages } from "@/components/trek/trek-details/featured-packages";
import { SummitMoments } from "@/components/shared/summit-moments";
import { getLanguages } from "@/api/language/language.api";
import { getVendorPublicProfile } from "@/api/vendor/vendor.api";
import { toHostProfile } from "@/lib/host-profile";

interface HostPageProps {
    params: Promise<{ hostId: string }>;
}

// Packages, prices and certifications change as the host edits them.
export const revalidate = 300;

/** cache(): the page and its metadata share one set of requests. */
const loadHost = cache(async (hostId: string) => {
    // Without the language list the page still works: it only leaves "Speaks" out.
    const [vendor, languages] = await Promise.all([getVendorPublicProfile(hostId), getLanguages().catch(() => [])]);
    return vendor ? toHostProfile(vendor, languages) : null;
});

export async function generateMetadata({ params }: HostPageProps): Promise<Metadata> {
    const host = await loadHost((await params).hostId);
    if (!host) return { title: "Host not found | Scoutripper" };
    return {
        title: `${host.name} | Scoutripper`,
        description: host.bio ?? `${host.name}${host.profession ? `, ${host.profession}` : ""} on Scoutripper.`,
        alternates: { canonical: `/host/${host.id}` },
    };
}

export default async function HostPage({ params }: HostPageProps) {
    const host = await loadHost((await params).hostId);
    if (!host) notFound();

    return (
        <div>
            <main>
                <HostProfileHeader host={host} />
                <div className="max-w-330 mx-auto">
                    <CertificationsSection certifications={host.certifications} />
                    {host.sustainability && <SustainabilityImpact sustainability={host.sustainability} />}
                    <SummitMoments photos={host.photos} />
                </div>
                {host.packages.length > 0 && (
                    <>
                        <Divider className="mt-20" />
                        <FeaturedPackages title="Available Packages" packages={host.packages} />
                    </>
                )}
                {/* Host reviews: not in the API yet (reviews need bookings first). */}
            </main>
            <Footer />
        </div>
    );
}
