"use client";

import Image from "next/image";
import Link from "next/link";
import { Heart, MapPin } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/lib/hooks/useUser";
import { formatDistance } from "@/lib/utils/format";
import type { PortfolioItem, Provider } from "@/types";

interface InspoCardProps {
  item: PortfolioItem & { providers?: Provider };
  onTap: (item: PortfolioItem & { providers?: Provider }) => void;
}

export function InspoCard({ item, onTap }: InspoCardProps) {
  const { user } = useUser();
  const supabase = createClient();
  const [saved, setSaved] = useState(false);

  async function handleSave(e: React.MouseEvent) {
    e.stopPropagation();
    if (!user) {
      toast.error("Sign in to save");
      return;
    }
    if (!item.providers?.id) return;

    const newSaved = !saved;
    setSaved(newSaved);

    if (newSaved) {
      const { error } = await supabase
        .from("saved_providers")
        .insert({ consumer_id: user.id, provider_id: item.providers.id });
      if (error) setSaved(false);
    } else {
      const { error } = await supabase
        .from("saved_providers")
        .delete()
        .eq("consumer_id", user.id)
        .eq("provider_id", item.providers.id);
      if (error) setSaved(true);
    }
  }

  return (
    <div
      className="relative rounded-2xl overflow-hidden bg-card border border-[rgba(255,255,255,0.08)] cursor-pointer"
      onClick={() => onTap(item)}
    >
      {/* Image */}
      <div className="relative w-full" style={{ paddingBottom: `${60 + Math.random() * 60}%` }}>
        <Image
          src={item.image_url}
          alt={item.caption ?? "Portfolio photo"}
          fill
          className="object-cover"
          sizes="(max-width: 640px) 50vw, 300px"
        />

        {/* Heart button */}
        <button
          onClick={handleSave}
          className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center"
        >
          <Heart
            size={13}
            className={saved ? "text-pink fill-pink" : "text-white"}
          />
        </button>
      </div>

      {/* Info */}
      <div className="p-2.5 space-y-1.5">
        {item.service_category && (
          <p className="text-[11px] font-medium text-muted uppercase tracking-wider">
            {item.service_category}
          </p>
        )}
        {item.providers && (
          <p className="text-xs font-medium text-text truncate">
            {item.providers.business_name}
          </p>
        )}
        {item.providers?.distance_km !== undefined && (
          <div className="flex items-center gap-0.5 text-muted">
            <MapPin size={9} />
            <span className="text-[11px]">{formatDistance(item.providers.distance_km!)}</span>
          </div>
        )}

        {item.providers && (
          <Link
            href={`/book/${item.providers.id}${item.service_category ? `?category=${item.service_category}` : ""}`}
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1 text-accent text-[11px] font-medium hover:underline mt-1"
          >
            Book this look →
          </Link>
        )}
      </div>
    </div>
  );
}
