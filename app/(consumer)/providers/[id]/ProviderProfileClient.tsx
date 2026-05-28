"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Heart,
  BadgeCheck,
  Star,
  Clock,
  DollarSign,
  ChevronRight,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/lib/hooks/useUser";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { StarRating } from "@/components/ui/StarRating";
import { formatCents, formatDuration, formatRating } from "@/lib/utils/format";
import type { Provider, Service, PortfolioItem, Review } from "@/types";

interface Props {
  provider: Provider;
  services: Service[];
  portfolio: PortfolioItem[];
  reviews: Review[];
}

export function ProviderProfileClient({ provider, services, portfolio, reviews }: Props) {
  const { user } = useUser();
  const supabase = createClient();

  const [saved, setSaved] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [showAllPortfolio, setShowAllPortfolio] = useState(false);

  const heroImage = portfolio[0]?.image_url;
  const displayedPortfolio = showAllPortfolio ? portfolio : portfolio.slice(0, 9);
  const avgRating = reviews.length
    ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
    : provider.avg_rating;

  async function toggleSave() {
    if (!user) {
      toast.error("Sign in to save providers");
      return;
    }

    const newSaved = !saved;
    setSaved(newSaved); // optimistic

    if (newSaved) {
      const { error } = await supabase
        .from("saved_providers")
        .insert({ consumer_id: user.id, provider_id: provider.id });
      if (error) {
        setSaved(false);
        toast.error("Failed to save");
      }
    } else {
      const { error } = await supabase
        .from("saved_providers")
        .delete()
        .eq("consumer_id", user.id)
        .eq("provider_id", provider.id);
      if (error) {
        setSaved(true);
        toast.error("Failed to unsave");
      }
    }
  }

  return (
    <>
      {/* Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <button
            className="absolute top-4 right-4 text-white/70 hover:text-white"
            onClick={() => setLightboxImage(null)}
          >
            <X size={24} />
          </button>
          <div className="relative max-w-2xl w-full max-h-[80vh] aspect-square">
            <Image
              src={lightboxImage}
              alt="Portfolio"
              fill
              className="object-contain"
            />
          </div>
        </div>
      )}

      <div className="min-h-screen bg-bg pb-28">
        {/* Hero */}
        <div className="relative h-72">
          {heroImage ? (
            <Image
              src={heroImage}
              alt={provider.business_name}
              fill
              className="object-cover"
              priority
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-bg2 to-bg3" />
          )}

          {/* Gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-bg" />

          {/* Nav buttons */}
          <div className="absolute top-0 left-0 right-0 flex items-center justify-between p-4 pt-10">
            <Link href="/discover">
              <div className="w-9 h-9 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center">
                <ArrowLeft size={18} className="text-white" />
              </div>
            </Link>
            <button onClick={toggleSave}>
              <div className="w-9 h-9 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center">
                <Heart
                  size={18}
                  className={saved ? "text-pink fill-pink" : "text-white"}
                />
              </div>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="px-4 -mt-4 space-y-6">
          {/* Provider info */}
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="font-serif text-2xl text-text">{provider.business_name}</h1>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-muted text-sm capitalize">
                    {provider.service_category?.join(", ")}
                  </span>
                  {provider.is_verified && (
                    <Badge variant="teal">
                      <BadgeCheck size={11} />
                      Verified
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: "Rating", value: formatRating(avgRating), icon: <Star size={14} className="text-accent" /> },
                { label: "Bookings", value: provider.total_bookings.toString(), icon: <Clock size={14} className="text-teal" /> },
                { label: "Reviews", value: reviews.length.toString(), icon: <Star size={14} className="text-pink" /> },
                { label: "City", value: provider.city ?? "—", icon: null },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-card border border-[rgba(255,255,255,0.08)] rounded-xl p-2.5 text-center"
                >
                  {stat.icon && <div className="flex justify-center mb-1">{stat.icon}</div>}
                  <p className="text-sm font-semibold text-text">{stat.value}</p>
                  <p className="text-[10px] text-muted">{stat.label}</p>
                </div>
              ))}
            </div>

            {/* Bio */}
            {provider.bio && (
              <p className="text-sm text-muted leading-relaxed">{provider.bio}</p>
            )}

            {/* Specialties */}
            {provider.specialties?.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {provider.specialties.map((tag) => (
                  <span
                    key={tag}
                    className="px-3 py-1 bg-bg3 border border-[rgba(255,255,255,0.08)] rounded-full text-xs text-muted"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Services */}
          <section className="space-y-3">
            <h2 className="font-serif text-lg text-text">Services</h2>
            {services.length === 0 ? (
              <p className="text-muted text-sm">No services listed yet.</p>
            ) : (
              <div className="space-y-2">
                {services.map((service) => (
                  <div
                    key={service.id}
                    className="flex items-start justify-between p-4 bg-card border border-[rgba(255,255,255,0.08)] rounded-xl"
                  >
                    <div className="flex-1 space-y-1">
                      <p className="font-medium text-text text-sm">{service.name}</p>
                      {service.description && (
                        <p className="text-xs text-muted">{service.description}</p>
                      )}
                      <div className="flex items-center gap-3 text-xs text-muted">
                        <span className="flex items-center gap-1">
                          <Clock size={11} />
                          {formatDuration(service.duration_minutes)}
                        </span>
                        {service.deposit_cents && (
                          <span className="flex items-center gap-1">
                            <DollarSign size={11} />
                            {formatCents(service.deposit_cents)} deposit
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right ml-4">
                      <p className="font-semibold text-accent text-sm">
                        {formatCents(service.price_cents)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Portfolio */}
          {portfolio.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-serif text-lg text-text">Portfolio</h2>
              <div className="grid grid-cols-3 gap-1.5">
                {displayedPortfolio.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setLightboxImage(item.image_url)}
                    className="relative aspect-square rounded-lg overflow-hidden bg-bg3 hover:opacity-90 transition-opacity"
                  >
                    <Image
                      src={item.image_url}
                      alt={item.caption ?? "Portfolio"}
                      fill
                      className="object-cover"
                      sizes="(max-width: 640px) 33vw, 200px"
                    />
                  </button>
                ))}
              </div>

              {portfolio.length > 9 && !showAllPortfolio && (
                <button
                  onClick={() => setShowAllPortfolio(true)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 bg-bg3 rounded-xl text-sm text-muted hover:text-text transition-colors"
                >
                  View all {portfolio.length} photos
                  <ChevronRight size={14} />
                </button>
              )}
            </section>
          )}

          {/* Reviews */}
          {reviews.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-3">
                <h2 className="font-serif text-lg text-text">Reviews</h2>
                <div className="flex items-center gap-1.5">
                  <StarRating rating={avgRating} size={14} />
                  <span className="text-sm font-medium text-text">{formatRating(avgRating)}</span>
                  <span className="text-xs text-muted">({reviews.length})</span>
                </div>
              </div>

              <div className="space-y-3">
                {reviews.map((review) => (
                  <div
                    key={review.id}
                    className="p-4 bg-card border border-[rgba(255,255,255,0.08)] rounded-xl space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-text">
                        {(review as Review & { profiles?: { full_name: string } }).profiles?.full_name ?? "Anonymous"}
                      </p>
                      <StarRating rating={review.rating} size={12} />
                    </div>
                    {review.body && (
                      <p className="text-sm text-muted">{review.body}</p>
                    )}
                    {review.photo_url && (
                      <div className="relative h-32 rounded-lg overflow-hidden">
                        <Image
                          src={review.photo_url}
                          alt="Review photo"
                          fill
                          className="object-cover"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Sticky CTA */}
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-bg/90 backdrop-blur-md border-t border-[rgba(255,255,255,0.06)]">
          <Link href={`/book/${provider.id}`}>
            <Button fullWidth size="lg">
              Book an Appointment
            </Button>
          </Link>
        </div>
      </div>
    </>
  );
}
