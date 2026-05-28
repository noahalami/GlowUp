"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { CategoryChips } from "@/components/ui/CategoryChips";
import { InspoCard } from "@/components/consumer/InspoCard";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import type { ServiceCategory, PortfolioItem, Provider } from "@/types";

type InspoItem = PortfolioItem & { providers?: Provider };

const PAGE_SIZE = 20;

export default function ExplorePage() {
  const supabase = createClient();
  const [category, setCategory] = useState<ServiceCategory | "all">("all");
  const [items, setItems] = useState<InspoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);
  const [bottomSheet, setBottomSheet] = useState<InspoItem | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);

  const loadItems = useCallback(
    async (reset = false) => {
      if (loadingRef.current) return;
      loadingRef.current = true;
      setLoading(true);

      const currentOffset = reset ? 0 : offset;

      let query = supabase
        .from("portfolio_items")
        .select("*, providers!inner(*, avg_rating)")
        .order("avg_rating", { ascending: false, foreignTable: "providers" })
        .range(currentOffset, currentOffset + PAGE_SIZE - 1);

      if (category !== "all") {
        query = query.eq("service_category", category);
      }

      const { data } = await query;
      const newItems = (data as InspoItem[]) ?? [];

      if (reset) {
        setItems(newItems);
        setOffset(newItems.length);
      } else {
        setItems((prev) => [...prev, ...newItems]);
        setOffset((prev) => prev + newItems.length);
      }

      setHasMore(newItems.length === PAGE_SIZE);
      setLoading(false);
      loadingRef.current = false;
    },
    [category, offset, supabase]
  );

  // Reset on category change
  useEffect(() => {
    setOffset(0);
    setItems([]);
    setHasMore(true);
    loadItems(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  // Intersection Observer for infinite scroll
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loadingRef.current) {
          loadItems();
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadItems]);

  // Split items into two columns for masonry
  const col1 = items.filter((_, i) => i % 2 === 0);
  const col2 = items.filter((_, i) => i % 2 !== 0);

  return (
    <>
      {/* Bottom sheet */}
      {bottomSheet && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60 backdrop-blur-sm"
          onClick={() => setBottomSheet(null)}
        >
          <div
            className="bg-bg2 rounded-t-3xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Image */}
            <div className="relative h-64 w-full">
              <Image
                src={bottomSheet.image_url}
                alt={bottomSheet.caption ?? "Photo"}
                fill
                className="object-cover"
              />
              <button
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/40 flex items-center justify-center"
                onClick={() => setBottomSheet(null)}
              >
                <X size={16} className="text-white" />
              </button>
            </div>

            {/* Provider info */}
            <div className="p-5 space-y-4">
              {bottomSheet.providers && (
                <div>
                  <p className="font-serif text-lg text-text">
                    {bottomSheet.providers.business_name}
                  </p>
                  <p className="text-sm text-muted capitalize mt-0.5">
                    {bottomSheet.providers.service_category?.join(", ")}
                  </p>
                </div>
              )}

              {bottomSheet.caption && (
                <p className="text-sm text-muted">{bottomSheet.caption}</p>
              )}

              <div className="grid grid-cols-2 gap-3">
                {bottomSheet.providers && (
                  <Link href={`/providers/${bottomSheet.providers.id}`}>
                    <Button variant="secondary" fullWidth>
                      View Profile
                    </Button>
                  </Link>
                )}
                {bottomSheet.providers && (
                  <Link href={`/book/${bottomSheet.providers.id}`}>
                    <Button fullWidth>Book Now</Button>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="min-h-screen bg-bg">
        {/* Header */}
        <header className="sticky top-0 z-40 bg-bg/90 backdrop-blur-md border-b border-[rgba(255,255,255,0.06)] px-4 py-4 space-y-3">
          <h1 className="font-serif text-2xl text-text">Explore</h1>
          <CategoryChips selected={category} onChange={setCategory} />
        </header>

        {/* Masonry grid */}
        <div className="px-3 pt-4 pb-8">
          <div className="flex gap-2">
            {/* Column 1 */}
            <div className="flex-1 space-y-2">
              {col1.map((item) => (
                <InspoCard key={item.id} item={item} onTap={setBottomSheet} />
              ))}
              {loading &&
                col1.length === 0 &&
                Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-48 w-full" />
                ))}
            </div>
            {/* Column 2 */}
            <div className="flex-1 space-y-2 mt-6">
              {col2.map((item) => (
                <InspoCard key={item.id} item={item} onTap={setBottomSheet} />
              ))}
            </div>
          </div>

          {/* Sentinel for infinite scroll */}
          <div ref={sentinelRef} className="h-8" />

          {loading && items.length > 0 && (
            <div className="text-center py-4 text-muted text-sm">Loading more...</div>
          )}

          {!hasMore && items.length > 0 && (
            <div className="text-center py-4 text-muted text-sm">
              You&apos;ve seen it all!
            </div>
          )}
        </div>
      </div>
    </>
  );
}
