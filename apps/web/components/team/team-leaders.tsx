import { CarouselSection } from "@/components/shared/carousel-section";
import { TrekLeaderCard } from "./trek-leader-card";
import type { TeamProfile } from "./team-data";

/** Meet Our Trek Leaders: the shared carousel (arrows only) of leader cards. */
export function TeamLeaders({ leaders }: { leaders: TeamProfile["leaders"] }) {
    if (!leaders.length) return null;

    return (
        <CarouselSection title="Meet Our Trek Leaders" showViewAll={false} scrollAmount={280} className="max-w-none px-0 sm:px-0 lg:px-0 py-10">
            {leaders.map((leader) => (
                <TrekLeaderCard
                    key={leader.id}
                    leader={leader}
                    className="shrink-0 snap-start w-[calc(80%-12px)] sm:w-[calc(50%-12px)] md:w-[calc(33.333%-16px)]"
                />
            ))}
        </CarouselSection>
    );
}
