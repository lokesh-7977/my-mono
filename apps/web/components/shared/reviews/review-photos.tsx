"use client";

import Image from "next/image";
import GalleryModal, { useGalleryModal } from "@/components/shared/gallery-modal";

/** Review thumbnails; each opens the shared gallery at that photo. */
export function ReviewPhotos({ photos, title }: { photos: string[]; title: string }) {
    const { props: galleryProps, openGallery } = useGalleryModal(photos);
    if (!photos.length) return null;

    return (
        <>
            <div className="flex flex-wrap gap-2">
                {photos.map((src, index) => (
                    <button
                        key={`${src}-${index}`}
                        type="button"
                        onClick={() => openGallery(index)}
                        aria-label={`Open photo ${index + 1} of ${photos.length}`}
                        className="relative size-20 overflow-hidden rounded-lg bg-zinc-100 cursor-pointer"
                    >
                        <Image src={src} alt="" fill sizes="80px" className="object-cover transition-transform duration-300 hover:scale-105" />
                    </button>
                ))}
            </div>
            <GalleryModal {...galleryProps} title={title} />
        </>
    );
}
