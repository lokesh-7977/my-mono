import { Suspense } from "react";
import { SearchBarMobile } from "@/components/shared/search-bar-mobile";
import { SearchBar } from "@/components/shared/search-bar";
import { HeroSection } from "@/components/home/hero-section";
import { ExploreCategories } from "@/components/home/explore-categories";
import { FeaturedTreks, FeaturedTreksSkeleton } from "@/components/home/featured-treks";
import { UpcomingDepartures, UpcomingDeparturesSkeleton } from "@/components/home/upcoming-departures";
import { Destinations } from "@/components/home/destinations";
import { DifficultySelector } from "@/components/home/difficulty-selector";
import { PromoBanners } from "@/components/home/promo-banners";
import { Testimonials } from "@/components/home/testimonials";
import { BlogInspiration } from "@/components/home/blog-inspiration";
import { FaqMission } from "@/components/home/faq-mission";
import { Footer } from "@/components/shared/footer";

const slideitems = [
  {
    title: "Hampta Pass Trek",
    img: "https://images.scoutripper.com/treks/hampta-pass-trek/beauty-of-hampta-pass-trek.jpg",
    href: "/treks/hampta-pass-trek",
    subtext: "A dramatic crossover trek across the Himalayas",
  },
  {
    title: "Kashmir Great Lakes Trek",
    img: "https://images.scoutripper.com/treks/kashmir-great-lake-trek/Kashmir Great Lakes-bg.png",
    href: "/treks/kashmir-great-lakes-trek",
    subtext: "A walking dream through heaven",
  },
  {
    title: "Triund Trek",
    img: "https://images.scoutripper.com/treks/triund-trek/camps-in-triund.png",
    href: "/treks/triund-trek",
    subtext: "Your perfect first Himalayan trekking experience",
  },
  {
    title: "Kedarnath Dham",
    img: "https://images.scoutripper.com/treks/kedarnath-dham/kedarnath-dham-view-of-kedarnath-temple.png",
    href: "/treks/kedarnath-dham",
    subtext: "Spiritual journey through the Himalayas",
  },
  {
    title: "Kareri Lake Trek",
    img: "https://images.scoutripper.com/treks/kareri-lake-trek/kareri-lake-trek-summer.webp",
    href: "/treks/kareri-lake-trek",
    subtext: "Trek through pine forests to a pristine Himalayan lake",
  },
];

export default function Home() {
  return (
    <div>
      <main>
        <HeroSection slides={slideitems} />
        <SearchBarMobile className="-mt-14.5 hidden max-search:block" />
        <SearchBar className="-mt-9 max-search:hidden" />

        {/* Added spacing above the next section due to the overlapping search bar */}
        <div className="pt-20">
          <ExploreCategories />
        </div>
        <Suspense fallback={<FeaturedTreksSkeleton />}>
          <FeaturedTreks />
        </Suspense>
        <Suspense fallback={<UpcomingDeparturesSkeleton />}>
          <UpcomingDepartures />
        </Suspense>
        <Destinations />
        <DifficultySelector />
        <PromoBanners />
        {/* Curated Experiences goes here (components/home/curated-experiences.tsx). We'll wire it in once the client gives the thumbs up. */}
        <Testimonials />
        <BlogInspiration />
        <FaqMission />
      </main>
      <Footer />
    </div>
  );
}
