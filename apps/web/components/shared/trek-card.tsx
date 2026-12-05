import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Heart, MapPin, Star } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";

interface TrekCardProps {
  id: string;
  slug: string;
  title: string;
  image: string;
  location: string;
  durationDays: number;
  distanceKm: number | null;
  maxAltitudeFt: number | null;
  rating: number | null;
  price: number | null;
  oldPrice?: number;
  priority?: boolean;
  className?: string;
}

export function TrekCard({
  slug,
  title,
  image,
  location,
  durationDays,
  distanceKm,
  maxAltitudeFt,
  rating,
  price,
  oldPrice,
  priority,
  className,
}: TrekCardProps) {
  // A trek with no open, upcoming departure has nothing to book: don't list it.
  if (price == null) return null;

  return (
    <Link href={`/trek/${slug}`}
      className={cn("group flex flex-col pb-2", className ? className : "w-full")}>
      {/* Image Container */}
      <div className="relative w-full aspect-4/3 rounded-xl overflow-hidden mb-4">
        <Image
          src={image}
          alt={title}
          fill
          className="object-cover group-hover:scale-105 transition-transform duration-500"
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          priority={priority}
        />

        {/* Favorite Button */}
        <button className="absolute group/wishlist top-3 right-3 w-8 h-8 rounded-full bg-black/20 backdrop-blur-md flex items-center justify-center text-white hover:bg-primary transition-colors z-10">
          <Heart className="w-4 h-4 group-hover/wishlist:fill-white transition-all duration-300" />
        </button>

        {/* Rating Badge */}
        {rating !== null && (
          <div className="absolute bottom-3 left-3 bg-white rounded-md px-2 py-1 flex items-center gap-1 shadow-md z-10">
            <Star className="w-3.5 h-3.5 fill-[#FFB800] text-[#FFB800]" />
            <span className="text-xs font-bold text-foreground">{rating}</span>
          </div>
        )}
      </div>

      {/* Meta Info */}
      <div className="text-sm font-normal text-neutral-400 mb-1">
        {[distanceKm != null ? `${distanceKm} km` : null, durationDays ? `${durationDays} Days` : null, maxAltitudeFt != null ? `${maxAltitudeFt.toLocaleString()} ft` : null].filter(Boolean).join(" • ")}
      </div>

      {/* Title */}
      <h3 className="text-lg font-bold text-foreground mb-1 group-hover:text-primary transition-colors line-clamp-1">
        {title}
      </h3>

      {/* Location */}
      <div className="flex items-center gap-1.5 mb-2">
        <MapPin className="w-3.5 h-3.5 text-primary" />
        <span className="text-meta font-medium text-primary">{location}</span>
      </div>

      {/* Bottom Row / Pricing */}
      <div className="flex items-center justify-between mt-auto ml-auto">
        {/* Price */}
        <div className="flex flex-col items-end text-zinc-800">
          <span className="text-caption font-semibold text-zinc-400">Starting from</span>
          <div className="flex items-center gap-1.5">
            {oldPrice && (
              <span className="text-xs font-semibold text-red-500 line-through">
                ₹{oldPrice.toLocaleString()}/-
              </span>
            )}
            <span className="text-body font-bold text-foreground">
              INR {price.toLocaleString()}<span className="text-xs font-semibold">/trekker</span>
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
