import Image from "next/image";
import { Apple, BadgeCheck } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import type { LeaderCredentialIcon, TeamLeader } from "./team-data";

const CREDENTIAL_ICONS: Record<LeaderCredentialIcon, typeof Apple> = {
    certified: BadgeCheck,
    nutrition: Apple,
};

/** Photo, name, role, short bio and one credential. */
export function TrekLeaderCard({ leader, className }: { leader: TeamLeader; className?: string }) {
    const CredentialIcon = CREDENTIAL_ICONS[leader.credential.icon];

    return (
        <article className={cn("overflow-hidden rounded-xl border border-zinc-200 bg-white", className)}>
            <div className="relative aspect-4/3 bg-zinc-100">
                <Image src={leader.photoUrl} alt={leader.name} fill sizes="(max-width: 768px) 80vw, 260px" className="object-cover" />
            </div>
            <div className="p-4">
                <h3 className="text-base font-bold text-foreground">{leader.name}</h3>
                <p className="text-xs font-medium text-primary">{leader.title}</p>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-foreground/50">{leader.bio}</p>
                <p className="mt-3 flex items-center gap-1 text-xs font-semibold text-emerald-600">
                    <CredentialIcon className="size-3.5" />
                    <span className="pt-0.5">{leader.credential.label}</span>
                </p>
            </div>
        </article>
    );
}
