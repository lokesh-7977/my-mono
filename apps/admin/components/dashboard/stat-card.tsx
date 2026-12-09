import type { LucideIcon } from "lucide-react";
import { TrendingUp } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import type { StatTone } from "./dashboard-data";

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: string;
  badge?: { label: string; tone: StatTone };
}

const BADGE_TONE: Record<StatTone, string> = {
  up: "bg-primary/15 text-primary",
  warning: "bg-orange-100 text-orange-600",
};

export function StatCard({ icon: Icon, label, value, badge }: StatCardProps) {
  return (
    <div className="flex flex-col rounded-xl bg-primary/10 p-4">
      <div className="mb-5 flex items-start justify-between">
        <span className="flex size-9 items-center justify-center rounded-lg bg-white text-foreground">
          <Icon className="size-4.5" />
        </span>
        {badge && (
          <span className={cn("flex items-center gap-1 rounded-full px-2 py-0.5 text-caption font-semibold", BADGE_TONE[badge.tone])}>
            {badge.tone === "up" && badge.label.startsWith("+") && !badge.label.includes(" ") && <TrendingUp className="size-3" />}
            {badge.label}
          </span>
        )}
      </div>
      <p className="text-sm text-primary">{label}</p>
      <p className="text-2xl font-bold text-foreground">{value}</p>
    </div>
  );
}
