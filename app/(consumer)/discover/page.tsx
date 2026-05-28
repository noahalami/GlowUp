"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Search, MapPin, Sparkles, Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/lib/hooks/useUser";
import { getCurrentPosition, reverseGeocode } from "@/lib/utils/geolocation";
import { ProviderCard } from "@/components/consumer/ProviderCard";
import { ListCard } from "@/components/consumer/ListCard";
import { SearchModal } from "@/components/consumer/SearchModal";
import { CategoryChips } from "@/components/ui/CategoryChips";
import { ProviderCardSkeleton, ListCardSkeleton } from "@/components/ui/Skeleton";
import type { Provider, ServiceCategory, PortfolioItem, AvailabilityTemplate } from "@/types";

interface ProviderWithPortfolio extends Provider {
  portfolio_items?: PortfolioItem[];
}

export default function DiscoverPage() {
  const { user } = useUser();
  const supabase = createClient();

  const [category, setCategory] = useState<ServiceCategory | "all">("all");
  const [showSearch, setShowSearch] = useState(false);
  const [cityName, setCityName] = useState("Your Location");
  const [nearbyProviders, setNearbyProviders] = useState<ProviderWithPortfolio[]>([]);
  const [openProviders, setOpenProviders] = useState<ProviderWithPortfolio[]>([]);
  const [heroImages, setHeroImages] = useState<Record<string, string>>({});
  const [loadingNearby, setLoadingNearby] = useState(true);
  const [loadingOpen, setLoadingOpen] = useState(true);
  const [waitlistAlert, setWaitlistAlert] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      const coords = await getCurrentPosition();
      const city = await reverseGeocode(coords.lat, coords.lng);
      setCityName(city);

      // Fetch nearby providers via RPC
      const cat = category === "all" ? null : category;
      const { data: nearby } = await supabase.rpc("get_providers_near", {
        p_lat: coords.lat,
        p_lng: coords.lng,
        p_radius_km: 25,
        p_category: cat,
      });

      const providerList = (nearby as Provider[]) ?? [];
      setNearbyProviders(providerList);
      setLoadingNearby(false);

      // Fetch hero images for each provider
      if (providerList.length > 0) {
        const ids = providerList.map((p) => p.id);
        const { data: portfolio } = await supabase
          .from("portfolio_items")
          .select("provider_id, image_url")
          .in("provider_id", ids)
          .order("sort_order", { ascending: true });

        const imageMap: Record<string, string> = {};
        (portfolio ?? []).forEach((item) => {
          if (!imageMap[item.provider_id]) {
            imageMap[item.provider_id] = item.image_url;
          }
        });
        setHeroImages(imageMap);
      }

      // Fetch "open right now" providers
      const now = new Date();
      const dayOfWeek = now.getDay();
      const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

      const { data: availability } = await supabase
        .from("availability_templates")
        .select("provider_id, start_time, end_time")
        .eq("day_of_week", dayOfWeek)
        .lte("start_time", currentTime)
        .gte("end_time", currentTime);

      if (availability && availability.length > 0) {
        const openIds = availability.map((a: AvailabilityTemplate) => a.provider_id);
        const openList = providerList.filter((p) => openIds.includes(p.id));
        setOpenProviders(openList);
      }
      setLoadingOpen(false);

      // Check waitlist alerts for this user
      if (user) {
        const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
        const { data: cancelled } = await supabase
          .from("bookings")
          .select("provider_id, providers(business_name)")
          .eq("status", "cancelled")
          .gte("updated_at", twoHoursAgo)
          .in(
            "provider_id",
            (
              await supabase
                .from("saved_providers")
                .select("provider_id")
                .eq("consumer_id", user.id)
            ).data?.map((s) => s.provider_id) ?? []
          )
          .limit(1);

        if (cancelled && cancelled.length > 0) {
          const b = cancelled[0] as { providers?: { business_name: string } };
          setWaitlistAlert(
            `A slot just opened at ${b.providers?.business_name ?? "a saved provider"}!`
          );
        }
      }
    }

    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, user]);

  return (
    <>
      {showSearch && <SearchModal onClose={() => setShowSearch(false)} />}

      <div className="min-h-screen bg-bg pb-20">
        {/* Top bar */}
        <header className="sticky top-0 z-40 bg-bg/90 backdrop-blur-md border-b border-[rgba(255,255,255,0.06)]">
          <div className="flex items-center justify-between px-4 py-3">
            <div>
              <h1 className="font-serif text-2xl text-accent">GlowUp</h1>
              <div className="flex items-center gap-1 text-muted text-xs">
                <MapPin size={10} />
                <span>{cityName}</span>
              </div>
            </div>

            <Link href="/profile">
              <div className="w-9 h-9 rounded-full bg-bg3 border border-[rgba(255,255,255,0.08)] flex items-center justify-center overflow-hidden">
                {user?.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatar_url}
                    alt="avatar"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-muted text-sm">
                    {user?.full_name?.[0]?.toUpperCase() ?? "?"}
                  </span>
                )}
              </div>
            </Link>
          </div>

          {/* Search input */}
          <div className="px-4 pb-3">
            <button
              onClick={() => setShowSearch(true)}
              className="w-full flex items-center gap-3 px-4 py-2.5 bg-bg3 rounded-xl border border-[rgba(255,255,255,0.08)] text-muted text-sm hover:border-accent/30 transition-colors"
            >
              <Search size={16} />
              <span>Search providers, styles...</span>
            </button>
          </div>
        </header>

        <div className="px-4 space-y-6 pt-4">
          {/* Category chips */}
          <CategoryChips
            selected={category}
            onChange={setCategory}
          />

          {/* Waitlist alert */}
          {waitlistAlert && (
            <div className="flex items-center gap-3 p-4 bg-teal/10 border border-teal/20 rounded-2xl">
              <Bell size={18} className="text-teal flex-shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-medium text-teal">{waitlistAlert}</p>
                <p className="text-xs text-teal/70 mt-0.5">Tap to book before it fills up</p>
              </div>
            </div>
          )}

          {/* Hero banner — AI Smart Match */}
          <Link href="/smart-match">
            <div className="relative overflow-hidden rounded-2xl p-5 bg-gradient-to-br from-accent/20 via-accent2/15 to-pink/10 border border-accent/20">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Sparkles size={18} className="text-accent" />
                  <span className="text-xs font-medium text-accent uppercase tracking-wider">
                    AI Smart Match
                  </span>
                </div>
                <h2 className="font-serif text-xl text-text">
                  Upload a photo, find your look
                </h2>
                <p className="text-xs text-muted">
                  Our AI matches your inspiration to local providers
                </p>
              </div>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 text-4xl opacity-30">
                🪄
              </div>
            </div>
          </Link>

          {/* Top Rated Near You */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg text-text">Top Rated Near You</h2>
              <Link href="/explore" className="text-xs text-accent">
                See all
              </Link>
            </div>

            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
              {loadingNearby
                ? Array.from({ length: 4 }).map((_, i) => (
                    <ProviderCardSkeleton key={i} />
                  ))
                : nearbyProviders.slice(0, 8).map((provider) => (
                    <ProviderCard
                      key={provider.id}
                      provider={provider}
                      heroImage={heroImages[provider.id]}
                    />
                  ))}

              {!loadingNearby && nearbyProviders.length === 0 && (
                <p className="text-muted text-sm py-4">
                  No providers found nearby. Try expanding your search.
                </p>
              )}
            </div>
          </section>

          {/* Open Right Now */}
          <section className="space-y-3">
            <h2 className="font-serif text-lg text-text">Open Right Now</h2>

            <div className="space-y-3">
              {loadingOpen
                ? Array.from({ length: 3 }).map((_, i) => (
                    <ListCardSkeleton key={i} />
                  ))
                : openProviders.map((provider) => (
                    <ListCard
                      key={provider.id}
                      provider={provider}
                      heroImage={heroImages[provider.id]}
                      isOpenNow
                    />
                  ))}

              {!loadingOpen && openProviders.length === 0 && (
                <div className="text-center py-6 text-muted text-sm">
                  No providers open right now. Check back soon!
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
