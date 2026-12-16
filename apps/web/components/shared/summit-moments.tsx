"use client";

import Image from "next/image";
import { ArrowRight, Image as ImageIcon } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import GalleryModal, { useGalleryModal } from "@/components/shared/gallery-modal";

// Placeholder photos until hosts and teams can upload a gallery.
const DEFAULT_PHOTOS = [
    { src: "/images/mountain-philosophy.png", alt: "Summit at sunset" },
    { src: "/images/trek-memories-1.png", alt: "Trekker on the ridge at sunrise" },
    { src: "/images/trek-memories-2.png", alt: "Mountain meadow" },
    { src: "/images/safety-manifesto.png", alt: "Valley trail" },
    { src: "/images/trek-memories-4.png", alt: "Campfire stories" },
];

interface SummitMomentsProps {
    title?: string;
    photos?: { src: string; alt: string }[];
    /** Defaults to a padded page section; pass classes to sit inside a column. */
    className?: string;
    /** "View All" pill that opens the photo grid. */
    showViewAll?: boolean;
}

/** "Summit Moments": one large photo beside a 2x2 grid, all 1:1, and the full set in the gallery modal. With fewer than five photos the large one keeps its size. */
export function SummitMoments({ title = "Summit Moments", photos = DEFAULT_PHOTOS, className, showViewAll = false }: SummitMomentsProps) {
    const { props: galleryProps, openGallery } = useGalleryModal(photos.map((photo) => photo.src));
    if (!photos.length) return null;

    const [hero, ...rest] = photos;
    const tiles = rest.slice(0, 4);

    return (
        <section className={cn("w-full px-4 sm:px-6 lg:px-8 mt-16", className)}>
            <div className="mb-5 flex items-center justify-between gap-4">
                <h2 className="text-2xl font-bold text-foreground">{title}</h2>
                {showViewAll && (
                    <button
                        type="button"
                        onClick={() => openGallery(0, true)}
                        className="group inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-4 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-white cursor-pointer"
                    >
                        View All
                        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </button>
                )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 md:grid-rows-2 gap-3 md:gap-4">
                <Tile
                    photo={hero!}
                    onClick={() => openGallery(0)}
                    className="col-span-2 aspect-square md:row-span-2"
                    priority
                />
                {tiles.map((photo, index) => {
                    const isLast = index === tiles.length - 1 && photos.length > 1;
                    return (
                        <Tile
                            key={`${photo.src}-${index}`}
                            photo={photo}
                            onClick={() => openGallery(isLast ? 0 : index + 1, isLast)}
                            className="aspect-square"
                        >
                            {isLast && (
                                <span className="absolute inset-0 flex items-center justify-center bg-black/45">
                                    <span className="h-11 font-lato inline-flex items-center gap-1.5 rounded-lg border border-white/70 bg-black/20 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm">
                                        <ImageIcon className="size-4" />
                                        <span className="pt-0.5"> Show all photos</span>
                                    </span>
                                </span>
                            )}
                        </Tile>
                    );
                })}
            </div>

            <GalleryModal {...galleryProps} title={title} />
        </section>
    );
}

function Tile({
    photo,
    onClick,
    className,
    priority,
    children,
}: {
    photo: { src: string; alt: string };
    onClick: () => void;
    className?: string;
    priority?: boolean;
    children?: React.ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={cn("group relative overflow-hidden rounded-xl bg-zinc-100 cursor-pointer", className)}
        >
            <Image
                src={photo.src}
                alt={photo.alt}
                fill
                priority={priority}
                sizes="(max-width: 768px) 50vw, 25vw"
                className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
            {children}
        </button>
    );
}
