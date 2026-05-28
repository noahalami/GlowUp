import Link from "next/link";
import Image from "next/image";
import { Star, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { formatDistance, formatRating } from "@/lib/utils/format";
import type { Provider } from "@/types";

interface ProviderCardProps {
  provider: Provider;
  heroImage?: string;
}

export function ProviderCard({ provider, heroImage }: ProviderCardProps) {
  return (
    <Link href={`/providers/${provider.id}`}>
      <div className="flex-shrink-0 w-48 rounded-2xl overflow-hidden bg-card border border-[rgba(255,255,255,0.08)] hover:border-accent/30 transition-all duration-200 hover:scale-[1.02]">
        {/* Hero image */}
        <div className="relative h-36 bg-bg3">
          {heroImage ? (
            <Image
              src={heroImage}
              alt={provider.business_name}
              fill
              className="object-cover"
              sizes="192px"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-3xl">
              ✨
            </div>
          )}
          {provider.is_verified && (
            <div className="absolute top-2 right-2">
              <Badge variant="teal" className="text-[10px] px-1.5 py-0.5">✓</Badge>
            </div>
          )}
        </div>

        {/* Info */}
        <div className="p-3 space-y-1">
          <p className="font-medium text-sm text-text truncate">
            {provider.business_name}
          </p>
          <p className="text-xs text-muted capitalize">
            {provider.service_category?.[0] ?? "Beauty"}
          </p>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1">
              <Star size={11} className="text-accent fill-accent" />
              <span className="text-xs text-text">
                {formatRating(provider.avg_rating)}
              </span>
            </div>
            {provider.distance_km !== undefined && (
              <div className="flex items-center gap-0.5 text-muted">
                <MapPin size={10} />
                <span className="text-xs">{formatDistance(provider.distance_km)}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
