import type { Metadata } from "next";
import { Navbar } from "@/components/shared/navbar";
import { Footer } from "@/components/shared/footer";
import { ProfileCard, ratingStat } from "@/components/shared/profile-card";
import StickySidebar from "@/components/shared/sticky-sidebar";
import { TeamAbout } from "@/components/team/team-about";
import { TeamAnalytics } from "@/components/team/team-analytics";
import { TeamCertifications } from "@/components/team/team-certifications";
import { TeamLeaders } from "@/components/team/team-leaders";
import { TEAM_PROFILE } from "@/components/team/team-data";
import { UpcomingDepartures } from "@/components/shared/departures/upcoming-departures";
import { SummitMoments } from "@/components/shared/summit-moments";
import { ReviewsSection } from "@/components/shared/reviews/reviews-section";
import { SAMPLE_REVIEWS, SAMPLE_REVIEW_SUMMARY } from "@/components/shared/reviews/sample-reviews";
import Divider from "@repo/ui/components/divider";

export const metadata: Metadata = {
    title: `${TEAM_PROFILE.name} | Scoutripper`,
    description: TEAM_PROFILE.about[0],
};

export default function TeamPage() {
    const team = TEAM_PROFILE;

    return (
        <div>
            <Navbar />
            <Divider className="mb-10" />
            <main className="mx-auto">
                <div className="max-w-330 mx-auto px-4 sm:px-6 lg:px-8">

                    <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-10 lg:gap-14">
                        <StickySidebar className="self-start">
                            <ProfileCard
                                name={team.name}
                                avatarUrl={team.logoUrl}
                                verified={team.verified}
                                subtitle={team.tagline}
                                stats={[
                                    ratingStat(team.stats.rating),
                                    { value: team.stats.reviews, label: "Reviews" },
                                    { value: String(team.stats.yearsExperience), label: "Years exp" },
                                ]}
                                ctaLabel="Contact Organization"
                            />
                        </StickySidebar>

                        {/* The last section drops its bottom padding so both columns end level when the sticky card settles. */}
                        <div className="min-w-0 divide-y divide-zinc-200 *:last:pb-0">
                            <TeamAbout team={team} />
                            <TeamAnalytics metrics={team.metrics} />
                            <TeamCertifications certifications={team.certifications} />
                            <TeamLeaders leaders={team.leaders} />
                            <UpcomingDepartures
                                departures={team.departures.items}
                                total={team.departures.total}
                                viewAllHref="#departures"
                            />
                            <SummitMoments showViewAll className="mt-0 px-0 sm:px-0 lg:px-0 py-10" />
                        </div>
                    </div>
                </div>

                <Divider className="mt-16" />
                <div className="max-w-360 mx-auto px-4 sm:px-6 lg:px-8">
                    {/* Full width, below the two-column grid: same section as the host page. */}
                    <ReviewsSection
                        title={`What Trekkers Say about ${team.name}`}
                        summary={SAMPLE_REVIEW_SUMMARY}
                        reviews={SAMPLE_REVIEWS}
                        viewAllHref="#reviews"
                        className="px-0 sm:px-0 lg:px-0"
                    />
                </div>

            </main>
            <Footer />
        </div>
    );
}
