import Link from "next/link";
import Image from "next/image";
import { Star, MapPin, Clock } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { formatDistance, formatRating } from "@/lib/utils/format";
import type { Provider } from "@/types";

interface ListCardProps {
  provider: Provider;
  heroImage?: string;
  isOpenNow?: boolean;
}

export function ListCard({ provider, heroImage, isOpenNow }: ListCardProps) {
  return (
    <Link href={`/providers/${provider.id}`}>
      <div className="flex gap-4 p-4 bg-card rounded-2xl border border-[rgba(255,255,255,0.08)] hover:border-accent/30 transition-all duration-200">
        {/* Avatar */}
        <div className="relative w-16 h-16 flex-shrink-0 rounded-xl overflow-hidden bg-bg3">
          {heroImage ? (
            <Image
              src={heroImage}
              alt={provider.business_name}
              fill
              className="object-cover"
              sizes="64px"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-2xl">✨</div>
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-start justify-between gap-2">
            <p className="font-medium text-text truncate">{provider.business_name}</p>
            {provider.is_verified && (
              <Badge variant="teal" className="flex-shrink-0 text-[10px]">✓ Verified</Badge>
            )}
          </div>

          <p className="text-xs text-muted capitalize">
            {provider.service_category?.join(" · ") ?? "Beauty"}
          </p>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              <Star size={11} className="text-accent fill-accent" />
              <span className="text-xs text-text">{formatRating(provider.avg_rating)}</span>
              <span className="text-xs text-muted">({provider.total_bookings})</span>
            </div>

            {provider.distance_km !== undefined && (
              <div className="flex items-center gap-0.5 text-muted">
                <MapPin size={10} />
                <span className="text-xs">{formatDistance(provider.distance_km)}</span>
              </div>
            )}

            {isOpenNow && (
              <div className="flex items-center gap-1 text-teal">
                <Clock size={10} />
                <span className="text-xs font-medium">Open now</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
