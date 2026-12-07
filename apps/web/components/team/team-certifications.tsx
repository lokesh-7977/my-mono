import { Award, BriefcaseMedical, Leaf, LifeBuoy } from "lucide-react";
import { TeamSection } from "./team-section";
import type { TeamCertIcon, TeamProfile } from "./team-data";

const CERT_ICONS: Record<TeamCertIcon, typeof Leaf> = {
    "first-aid": BriefcaseMedical,
    license: Award,
    leaf: Leaf,
    rescue: LifeBuoy,
};

/** Certifications & Trust: two-column list of credentials. */
export function TeamCertifications({ certifications }: { certifications: TeamProfile["certifications"] }) {
    if (!certifications.length) return null;

    return (
        <TeamSection title="Certifications & Trust">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {certifications.map((cert) => {
                    const Icon = CERT_ICONS[cert.icon];
                    return (
                        <div key={cert.title} className="flex items-start gap-3 rounded-xl border border-zinc-200 p-4">
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <Icon className="size-4" />
                            </span>
                            <div>
                                <h3 className="text-sm font-bold text-foreground">{cert.title}</h3>
                                <p className="mt-0.5 text-xs text-foreground/50">{cert.description}</p>
                            </div>
                        </div>
                    );
                })}
            </div>
        </TeamSection>
    );
}
