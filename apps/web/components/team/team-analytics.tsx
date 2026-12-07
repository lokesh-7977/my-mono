import { CalendarCheck, ShieldCheck, Zap } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { TeamSection } from "./team-section";
import type { TeamMetricIcon, TeamProfile } from "./team-data";

const METRIC_ICONS: Record<TeamMetricIcon, typeof Zap> = {
    response: Zap,
    completion: CalendarCheck,
    safety: ShieldCheck,
};

/** Trust & Operational Analytics: response, completion and safety metrics. */
export function TeamAnalytics({ metrics }: { metrics: TeamProfile["metrics"] }) {
    if (!metrics.length) return null;

    return (
        <TeamSection title="Trust & Operational Analytics">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {metrics.map((metric) => {
                    const Icon = METRIC_ICONS[metric.icon];
                    return (
                        <div key={metric.label} className="rounded-xl border border-zinc-200 p-5">
                            <p className="flex items-center gap-1.5 text-xs font-medium text-foreground/50">
                                <Icon className="size-3.5" />
                                {metric.label}
                            </p>
                            <p className={cn("mt-2 text-2xl font-bold", metric.positive ? "text-emerald-600" : "text-foreground")}>
                                {metric.value}
                            </p>
                            <p className="mt-1 text-xs text-foreground/50">{metric.caption}</p>
                        </div>
                    );
                })}
            </div>
        </TeamSection>
    );
}
