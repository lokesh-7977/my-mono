import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { CalendarDays, MapPin, Mountain } from "lucide-react";
import type { TrekDifficulty } from "@/api/trek/trek.types";
import { DIFFICULTY_LABEL } from "@/lib/difficulty";

interface TrekPackagesHeaderProps {
  trek: {
    name: string;
    slug: string;
    coverImageUrl: string | null;
    locationName: string;
    durationDays: number;
    difficulty: TrekDifficulty;
  };
  /** Package count; a slot so the page can stream it in. */
  count: ReactNode;
}

/** Trek summary band above the package listing. */
export function TrekPackagesHeader({ trek, count }: TrekPackagesHeaderProps) {
  return (
    <div className="w-full bg-zinc-100">
      <div className="max-w-360 mx-auto flex items-center gap-5 px-4 py-6 sm:px-6 lg:px-8">
        <div className="relative h-25 w-40 shrink-0 overflow-hidden rounded-xl bg-zinc-200">
          {trek.coverImageUrl && <Image src={trek.coverImageUrl} alt={trek.name} fill sizes="112px" className="object-cover" priority />}
        </div>
        <div className="min-w-0">
          <h1 className="text-title font-bold text-foreground">
            <Link href={`/trek/${trek.slug}`} className="hover:text-primary transition-colors">
              {trek.name}
            </Link>
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-meta text-foreground/50">
            <span className="flex items-center gap-1 text-primary">
              <MapPin className="size-3.5" />
              {trek.locationName}
            </span>
            <span className="flex items-center gap-1">
              <CalendarDays className="size-3.5" />
              {trek.durationDays} days
            </span>
            <span className="flex items-center gap-1">
              <Mountain className="size-3.5" />
              {DIFFICULTY_LABEL[trek.difficulty]}
            </span>
            {count}
          </p>
        </div>
      </div>
    </div>
  );
}
