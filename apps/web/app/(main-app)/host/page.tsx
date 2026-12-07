import { Footer } from "@/components/shared/footer";
import { Navbar } from "@/components/shared/navbar";
import { HostProfileHeader } from "@/components/host/host-profile-header";
import { CertificationsSection } from "@/components/host/certifications-section";
import { SustainabilityImpact } from "@/components/host/sustainability-impact";
import { HOST_PROFILE } from "@/components/host/host-profile-data";
import Divider from "@repo/ui/components/divider";
import { FeaturedPackages } from "@/components/trek/trek-details/featured-packages";
import { SummitMoments } from "@/components/shared/summit-moments";
import { ReviewsSection } from "@/components/shared/reviews/reviews-section";
import { SAMPLE_REVIEWS, SAMPLE_REVIEW_SUMMARY } from "@/components/shared/reviews/sample-reviews";

export default function HostPage() {
    return (
        <div>
            <Navbar />
            <main>
                <HostProfileHeader host={HOST_PROFILE} />
                <div className="max-w-330 mx-auto">
                    <CertificationsSection certifications={HOST_PROFILE.certifications} />
                    <SustainabilityImpact sustainability={HOST_PROFILE.sustainability} />
                    <SummitMoments />
                </div>
                <Divider className="mt-20" />
                {/* Sample packages until the API can list packages by host. */}
                <FeaturedPackages title="Available Packages" showMasterTrek />
                <Divider />
                <div className="mx-auto max-w-360">
                    <ReviewsSection
                        title="What Trekkers Say about Himalayan Ascents"
                        summary={SAMPLE_REVIEW_SUMMARY}
                        reviews={SAMPLE_REVIEWS}
                        viewAllHref="#reviews"
                        calculationHref="#reviews"
                    />
                </div>
            </main>
            <Footer />
        </div>
    );
}
