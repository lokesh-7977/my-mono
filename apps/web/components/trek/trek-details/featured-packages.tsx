import { CarouselSection } from "@/components/shared/carousel-section";
import { PackageCard } from "@/components/shared/package-card";
import type { PackageCardData } from "@/lib/trek-package-cards";

interface FeaturedPackagesProps {
  title?: string;
  packages: PackageCardData[];
  /** "View All" destination, e.g. the trek's full package listing. */
  viewAllHref?: string;
  /** For links to the section. */
  id?: string;
}

/** Horizontal carousel of package cards. */
export function FeaturedPackages({ title = "Featured Packages", packages, viewAllHref, id }: FeaturedPackagesProps) {
  return (
    <CarouselSection id={id} title={title} viewAllHref={viewAllHref}>
      {packages.map((pkg, index) => (
        <PackageCard className="w-73.75 shrink-0" key={pkg.id} {...pkg} priority={index < 2} />
      ))}
    </CarouselSection>
  );
}
