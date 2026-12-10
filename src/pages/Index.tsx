import { useT } from "@/i18n";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MapPin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import SEO from "@/components/SEO";
import { generateOrganizationSchema, generateWebsiteSchema } from "@/utils/structuredData";
import { Skeleton } from "@/components/ui/skeleton";
import HomeBanners from "@/components/HomeBanners";
import { sortHomeEvents } from "@/lib/homeEvents";
import RamadanHabitTracker from "@/components/RamadanHabitTracker";


export default function Index() {
  const { t } = useT();
  const { profile } = useAuth();
  // Event fields vary by the generated Supabase schema used by this legacy page.
  const [events, setEvents] = useState<any[]>([]); // eslint-disable-line @typescript-eslint/no-explicit-any
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const loadIndexEvents = async () => {
      setLoading(true);
      const now = new Date();
      const select = "id,title,venue,poster_url,gender,starts_at,ends_at,status";

      const [upcomingResult, pastResult] = await Promise.all([
        supabase
          .from("events")
          .select(select)
          .in("status", ["active", "finished"])
          .gte("starts_at", now.toISOString())
          .order("starts_at", { ascending: true })
          .limit(6),
        supabase
          .from("events")
          .select(select)
          .in("status", ["active", "finished"])
          .lt("starts_at", now.toISOString())
          .order("starts_at", { ascending: false })
          .limit(6),
      ]);

      if (upcomingResult.error) console.error("loadIndexEvents upcoming error", upcomingResult.error);
      if (pastResult.error) console.error("loadIndexEvents past error", pastResult.error);

      if (!cancelled) {
        const orderedEvents = sortHomeEvents(
          [...(upcomingResult.data ?? []), ...(pastResult.data ?? [])],
          now,
        );
        setEvents(orderedEvents.slice(0, 6));
        setLoading(false);
      }
    };

    void loadIndexEvents();
    return () => {
      cancelled = true;
    };
  }, []);

  // Combine organization and website schema
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      generateOrganizationSchema(),
      generateWebsiteSchema(),
    ],
  };

  return (
    <>
      <SEO 
        title="Teras Dakwah — Tiket Kajian & Event Islami"
        description="Platform tiket Teras Dakwah. Temukan kajian, talkshow, dan event Islami terbaru di kota terdekatmu."
        keywords="kajian islam, event islami, talkshow islam, tiket event, dakwah, ceramah, ustadz"
        url="https://terasdakwah.com"
        structuredData={structuredData}
      />
      <div className="min-h-screen bg-background pb-24">
        <Header />
        <HomeBanners />
        <section className="container mt-4 md:mt-6" aria-label={t("Habit Tracker Ramadan")}>
          <RamadanHabitTracker />
        </section>
        <section className="container mt-4 md:mt-6">
          <div className="flex items-end justify-between">
            <h2 className="font-display text-2xl md:text-3xl font-semibold text-foreground">{t("Event terbaru")}</h2>
            <Link to="/event" className="text-sm text-accent hover:underline">{t("Lihat semua →")}</Link>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6">
            {loading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="space-y-3">
                  <Skeleton className="aspect-[3/4] w-full rounded-2xl" />
                  <div className="space-y-2 px-1">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              ))
            ) : (
              <>
                {events.map((e) => {
                  const locked = profile?.gender && e.gender !== "ALL" && e.gender !== profile.gender;
                  return (
                    <Link
                      to={`/event/${e.id}`}
                      key={e.id}
                      className="group relative cursor-pointer overflow-hidden rounded-2xl bg-card transition-all duration-300 hover:-translate-y-1"
                      style={{ boxShadow: "var(--shadow-card)" }}
                    >
                      <div className="aspect-[3/4] overflow-hidden">
                        {e.poster_url ? (
                          <img src={e.poster_url} alt={e.title} loading="lazy" decoding="async" className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${locked ? "grayscale" : ""}`} />
                        ) : (
                          <div className="flex h-full items-center justify-center bg-muted text-muted-foreground">No poster</div>
                        )}
                      </div>
                      {e.gender !== "ALL" && (
                        <div className="absolute right-2 top-2 rounded-full bg-card/90 px-2.5 py-1 text-[10px] font-semibold text-foreground">
                          {e.gender === "L" ? t("Khusus Ikhwan") : t("Khusus Akhwat")}
                        </div>
                      )}

                      <div className="space-y-2 p-4">
                        <h3 className="line-clamp-2 font-semibold text-sm md:text-base text-foreground group-hover:text-accent transition-colors">{e.title}</h3>
                        <div className="flex items-center gap-1.5 text-xs md:text-sm text-muted-foreground">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-accent" />
                          <span className="line-clamp-1">{e.venue}</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
                {!events.length && (
                  <p className="col-span-full py-12 text-center text-sm text-muted-foreground">{t("Belum ada event.")}</p>
                )}
              </>
            )}
          </div>
        </section>

        <footer className="container mt-12 flex flex-col items-center gap-6 border-t border-border/60 pt-6 pb-3">
          <div className="flex flex-col items-center gap-4">
            <a 
              href="https://profile.terasdakwah.com" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-xs font-semibold text-foreground hover:text-accent transition-colors"
            >
              {t("Tentang Kami")}
            </a>
            <a 
              href="https://sedekah.terasdakwah.com" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-xs font-semibold text-foreground hover:text-accent transition-colors"
            >
              {t("Program Kebaikan")}
            </a>
          </div>
          
          <p className="text-xs text-muted-foreground">© 2014 Teras Dakwah</p>
        </footer>

        <BottomNav />
      </div>
    </>
  );
}
