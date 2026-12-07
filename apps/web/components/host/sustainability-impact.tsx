import Link from "next/link";
import { ArrowRight, Leaf } from "lucide-react";
import type { HostProfile } from "@/lib/host-profile";

/** "Leaving it better than we found it" impact block. */
export function SustainabilityImpact({ sustainability }: { sustainability: NonNullable<HostProfile["sustainability"]> }) {
    return (
        <section className="w-full px-4 sm:px-6 lg:px-8 mt-16">
            <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_auto] items-center gap-8 rounded-2xl border border-magic-green/40 bg-magic-green/5 p-8 lg:p-10">
                <div className="pr-5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-magic-green/15 px-3 py-1 text-xs font-semibold text-emerald-700">
                        <Leaf className="size-3.5" />
                        Sustainability Impact
                    </span>
                    <h2 className="mt-4 text-3xl font-bold leading-tight text-foreground">
                        Leaving it better than we
                        <br className="hidden sm:block" /> found it.
                    </h2>
                    <p className="mt-3 text-base text-foreground/60">{sustainability.summary}</p>
                    <Link
                        href={sustainability.guidelinesHref}
                        className="group mt-6 inline-flex items-center gap-1 text-sm font-bold text-emerald-600"
                    >
                        Read Eco-Guidelines
                        <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                    </Link>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    {sustainability.stats.map((stat) => (
                        <div key={stat.label} className="flex min-w-40 flex-col items-center justify-center rounded-xl bg-white px-6 py-7 text-center shadow-sm">
                            <span className="text-4xl font-bold text-emerald-600">
                                {stat.value}
                                {stat.unit && <span className="ml-0.5 text-lg">{stat.unit}</span>}
                            </span>
                            <span className="mt-2 text-sm text-foreground/60">{stat.label}</span>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
