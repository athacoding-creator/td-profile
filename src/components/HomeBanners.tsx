import { useCallback, useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { supabase } from "@/integrations/supabase/client";
import { hasBannerCta, type HomeBannerData } from "@/lib/homeBanner";

function BannerContent({ banner }: { banner: HomeBannerData }) {
  return (
    <div className="relative aspect-[4/1] w-full overflow-hidden rounded-lg bg-muted">
      <img
        src={banner.image_url}
        alt={banner.title || "Teras Dakwah"}
        decoding="async"
        className="h-full w-full object-cover"
      />
    </div>
  );
}

export function BannerImage({ banner }: { banner: HomeBannerData }) {
  const content = <BannerContent banner={banner} />;

  if (!hasBannerCta(banner)) return content;

  return (
    <a
      href={banner.cta_href ?? undefined}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={banner.title || banner.cta_label || "Buka banner"}
      className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      {content}
    </a>
  );
}

export default function HomeBanners() {
  const [banners, setBanners] = useState<HomeBannerData[]>([]);
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "start",
    containScroll: "trimSnaps",
    loop: true,
  });

  useEffect(() => {
    let cancelled = false;
    supabase
      .from("hero_slides")
      .select("id,title,image_url,cta_label,cta_href,sort_order,is_active")
      .eq("is_active", true)
      .order("sort_order")
      .order("created_at")
      .then(({ data, error }) => {
        if (error) console.error("Gagal memuat banner", error);
        if (!cancelled) setBanners(data ?? []);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const advanceBanner = useCallback(() => {
    emblaApi?.scrollNext();
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi || banners.length < 2) return;

    const interval = window.setInterval(advanceBanner, 5000);
    return () => window.clearInterval(interval);
  }, [advanceBanner, emblaApi, banners.length]);

  if (!banners.length) return null;

  return (
    <section aria-label="Banner Teras Dakwah" className="container mt-4">
      <div ref={emblaRef} className="overflow-hidden" aria-roledescription="carousel">
        <div className="flex touch-pan-y">
          {banners.map((banner) => (
            <div
              key={banner.id}
              className="min-w-0 flex-[0_0_100%] pl-0"
              role="group"
              aria-roledescription="slide"
              aria-label={banner.title || "Banner"}
            >
              <BannerImage banner={banner} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
