import Image from "next/image";
import { BadgeCheck, Briefcase, Globe, MapPin } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import type { ChipTone, HostProfile } from "@/lib/host-profile";
import { ProfileCard, type ProfileStat } from "@/components/shared/profile-card";

const CHIP_TONE: Record<ChipTone, string> = {
    blue: "bg-blue-50 text-blue-600",
    green: "bg-magic-green/10 text-emerald-700",
    purple: "bg-violet-50 text-violet-600",
};

/** Banner, overlapping profile card and About Me. */
export function HostProfileHeader({ host }: { host: HostProfile }) {
    // Only stats the host actually has; rating joins once host reviews exist.
    const stats: ProfileStat[] = [];
    if (host.treksLed != null) stats.push({ value: String(host.treksLed), label: "Treks Led" });
    if (host.experienceYears != null) stats.push({ value: String(host.experienceYears), label: "Years exp" });
    const infoCards = [
        host.languages.length ? { icon: <Globe className="size-5" />, label: "Speaks", value: host.languages.join(", ") } : null,
        host.profession ? { icon: <Briefcase className="size-5" />, label: "Profession", value: host.profession } : null,
    ].filter((card) => card !== null);

    return (
        <section className="w-full">
            <div className="relative h-56 md:h-72 lg:h-80 w-full overflow-hidden">
                <Image src={host.bannerUrl} alt="" fill priority className="object-cover" sizes="100vw" />
            </div>

            <div className="max-w-330 mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-8 lg:gap-12">
                    {/* Profile card overlaps the banner */}
                    <ProfileCard
                        name={host.name}
                        avatarUrl={host.avatarUrl}
                        verified={host.verified}
                        subtitle={
                            host.location && (
                                <span className="flex items-center gap-1">
                                    <MapPin className="size-3.5" />
                                    {host.location}
                                </span>
                            )
                        }
                        stats={stats}
                        ctaLabel={`Contact ${host.firstName}`}
                        className="relative z-10 -mt-28 lg:-mt-36 self-start"
                    />

                    {/* About */}
                    <div className="pt-2 lg:pt-6">
                        {host.chips.length > 0 && (
                        <div className="mb-5 flex flex-wrap gap-2">
                            {host.chips.map((chip) => (
                                <span
                                    key={chip.label}
                                    className={cn("flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold", CHIP_TONE[chip.tone])}
                                >
                                    <BadgeCheck className="size-3.5" />
                                    {chip.label}
                                </span>
                            ))}
                        </div>
                        )}

                        <h2 className="text-2xl font-bold text-foreground">About Me</h2>
                        {host.bio ? (
                            host.bio.split(/\n\s*\n/).map((paragraph, index) => (
                                <p
                                    key={index}
                                    className={index === 0 ? "mt-3 text-lg font-semibold leading-relaxed text-foreground" : "mt-4 text-base leading-relaxed text-foreground/60"}
                                >
                                    {paragraph}
                                </p>
                            ))
                        ) : (
                            <p className="mt-3 text-base text-foreground/50">{host.firstName} hasn&apos;t written an introduction yet.</p>
                        )}

                        {infoCards.length > 0 && (
                            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {infoCards.map((card) => (
                                    <InfoCard key={card.label} icon={card.icon} label={card.label} value={card.value} />
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}

function InfoCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
    return (
        <div className="flex items-center gap-3 rounded-xl border border-zinc-200 p-4">
            <span className="text-primary">{icon}</span>
            <div className="flex flex-col">
                <span className="text-caption font-semibold text-foreground/50">{label}</span>
                <span className="text-sm font-bold text-foreground">{value}</span>
            </div>
        </div>
    );
}
