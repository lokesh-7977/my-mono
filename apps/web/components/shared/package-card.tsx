import Image from "next/image";
import Link from "next/link";
import { Heart, MapPin, Star } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";

interface PackageCardProps {
  slug?: string;
  href?: string;
  title: string;
  image: string;
  durationDays: number;
  distanceKm?: number;
  maxAltitudeFt?: number;
  rating?: number;
  price: number | null;
  tags?: { key: string; label: string }[];
  guideName?: string;
  guideAvatarUrl?: string;
  masterTrekName?: string;
  priority?: boolean;
  className?: string;
}

export function PackageCard({
  // tags = [],
  slug,
  href,
  title,
  image,
  durationDays,
  distanceKm,
  maxAltitudeFt,
  rating,
  price,
  guideName,
  guideAvatarUrl,
  masterTrekName,
  priority,
  className,
}: PackageCardProps) {
  const destination = href ?? (slug ? `/trek/${slug}` : undefined);
  const classes = cn("group flex flex-col pb-2", className ? className : "w-full");

  const content = (
    <>
      <div className="relative w-full aspect-5/4 rounded-xl overflow-hidden mb-4">
        <Image
          src={image}
          alt={title}
          fill
          className="object-cover group-hover:scale-105 transition-transform duration-500"
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          priority={priority}
        />

        <button className="absolute group/wishlist top-3 right-3 w-8 h-8 rounded-full bg-black/20 backdrop-blur-md flex items-center justify-center text-white hover:bg-primary transition-colors z-10">
          <Heart className="w-4 h-4 group-hover/wishlist:fill-white transition-all duration-300" />
        </button>

        {rating != null && (
          <div className="absolute bottom-3 left-3 bg-white rounded-md px-2 py-1 flex items-center gap-1 shadow-md z-10">
            <Star className="w-3.5 h-3.5 fill-[#FFB800] text-[#FFB800]" />
            <span className="text-xs font-bold text-foreground">{rating}</span>
          </div>
        )}
      </div>

      {/* <div className="flex flex-wrap gap-2">{tags.map(tag => <span key={tag.key} className="text-xs bg-secondary rounded px-2 py-1">{tag.label}</span>)}</div> */}
      <div className="text-sm font-normal text-neutral-400 mb-1">
        {[
          distanceKm ? `${distanceKm} km` : null,
          `${durationDays} Days`,
          maxAltitudeFt ? `${maxAltitudeFt.toLocaleString()} ft` : null,
        ]
          .filter(Boolean)
          .join(" • ")}
      </div>

      <h3
        className={cn(
          "text-lg font-bold text-foreground group-hover:text-primary transition-colors line-clamp-2",
          masterTrekName ? "mb-2" : "mb-4",
        )}
      >
        {title}
      </h3>

      {masterTrekName && (
        <div className="flex items-center gap-1.5 mb-4">
          <MapPin className="w-3.5 h-3.5 text-primary" />
          <span className="text-meta font-medium text-primary">{masterTrekName}</span>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 mt-auto">
        {guideName && (
          <div className="flex items-center gap-2 min-w-0">
            <div className="size-6 rounded-full overflow-hidden relative shrink-0 bg-zinc-200">
              {guideAvatarUrl && <Image src={guideAvatarUrl} alt={guideName} fill className="object-cover" />}
            </div>
            <span className="text-sm font-semibold text-primary truncate">{guideName}</span>
          </div>
        )}

        <div className="flex flex-col items-end shrink-0 ml-auto">
          <span className="text-caption font-semibold text-zinc-400">Starting from</span>
          <span className="text-body font-bold text-foreground">
            ₹{price?.toLocaleString() ?? "?"}<span className="text-xs font-semibold">/trekker</span>
          </span>
        </div>
      </div>
    </>
  );

  // Without a destination the card still renders, just not as a link.
  return destination ? (
    <Link href={destination} className={classes}>
      {content}
    </Link>
  ) : (
    <div className={classes}>{content}</div>
  );
}
