import { BriefcaseMedical, Leaf, Mountain } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import type { CertificationIcon, HostProfile } from "./host-profile-data";

const ICONS: Record<CertificationIcon, { icon: typeof Leaf; tone: string }> = {
    "first-aid": { icon: BriefcaseMedical, tone: "bg-blue-50 text-blue-600" },
    mountain: { icon: Mountain, tone: "bg-violet-50 text-violet-600" },
    leaf: { icon: Leaf, tone: "bg-magic-green/10 text-emerald-600" },
};

/** Trust & Certifications cards. */
export function CertificationsSection({ certifications }: { certifications: HostProfile["certifications"] }) {
    if (!certifications.length) return null;

    return (
        <section className="w-full px-4 sm:px-6 lg:px-8 mt-16">
            <h2 className="text-2xl font-bold text-foreground mb-6">Trust &amp; Certifications</h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {certifications.map((cert) => {
                    const { icon: Icon, tone } = ICONS[cert.icon];
                    return (
                        <div key={cert.title} className="rounded-xl border border-zinc-200 p-6">
                            <span className={cn("flex size-10 items-center justify-center rounded-full", tone)}>
                                <Icon className="size-5" />
                            </span>
                            <h3 className="mt-5 text-base font-bold text-foreground">{cert.title}</h3>
                            <p className="mt-1 text-sm text-foreground/50">{cert.detail}</p>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
