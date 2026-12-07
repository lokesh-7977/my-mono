import { Briefcase, MapPin, ShieldCheck, Users } from "lucide-react";
import { TeamSection } from "./team-section";
import type { TeamFactIcon, TeamProfile } from "./team-data";
import { OutlineLink } from "@/components/shared/outline-link";

const FACT_ICONS: Record<TeamFactIcon, typeof MapPin> = {
    location: MapPin,
    team: Users,
    specialty: Briefcase,
    verified: ShieldCheck,
};

/** About: quick facts, story paragraphs and a link to the full story. */
export function TeamAbout({ team }: { team: Pick<TeamProfile, "name" | "facts" | "about" | "storyHref"> }) {
    return (
        <TeamSection title={`About ${team.name}`}>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3">
                {team.facts.map((fact) => {
                    const Icon = FACT_ICONS[fact.icon];
                    return (
                        <li key={fact.text} className="flex items-center gap-2 text-sm text-foreground/70">
                            <Icon className="size-4 shrink-0 text-foreground/50" />
                            {fact.text}
                        </li>
                    );
                })}
            </ul>

            <div className="mt-6 space-y-4 text-base leading-relaxed text-foreground/60">
                {team.about.map((paragraph, index) => (
                    <p key={index}>{paragraph}</p>
                ))}
            </div>

            <OutlineLink href={team.storyHref} className="mt-6">
                Read full story
            </OutlineLink>
        </TeamSection>
    );
}
