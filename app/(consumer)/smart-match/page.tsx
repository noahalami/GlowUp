"use client";

import { useState, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { Upload, Sparkles, Star, MapPin } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { getCurrentPosition } from "@/lib/utils/geolocation";
import { formatDistance, formatRating } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

interface MatchResult {
  provider: {
    id: string;
    business_name: string;
    service_category: string[];
    specialties: string[];
    avg_rating: number;
    city: string | null;
    distance_km?: number;
  };
  match_score: number;
  matched_tags: string[];
}

function matchColor(score: number): string {
  if (score >= 90) return "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
  if (score >= 75) return "text-yellow-400 bg-yellow-500/10 border-yellow-500/20";
  return "text-muted bg-bg3 border-[rgba(255,255,255,0.08)]";
}

export default function SmartMatchPage() {
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<MatchResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function handleFile(f: File) {
    if (!f.type.startsWith("image/")) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setResults(null);
    setError(null);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  }

  async function findMatches() {
    if (!file) return;
    setLoading(true);
    setError(null);

    const coords = await getCurrentPosition();
    const formData = new FormData();
    formData.append("image", file);
    formData.append("lat", coords.lat.toString());
    formData.append("lng", coords.lng.toString());

    const res = await fetch("/api/smart-match", {
      method: "POST",
      body: formData,
    });

    if (res.status === 503) {
      setError("AI_UNAVAILABLE");
      setLoading(false);
      return;
    }

    const data = await res.json();
    if (data.error) {
      setError(data.error);
    } else {
      setResults(data.results);
    }
    setLoading(false);
  }

  return (
    <div className="min-h-screen bg-bg">
      {/* Header */}
      <header className="px-4 pt-12 pb-6 space-y-2">
        <div className="flex items-center gap-2">
          <Sparkles size={20} className="text-accent" />
          <span className="text-xs font-medium text-accent uppercase tracking-wider">
            AI Smart Match
          </span>
        </div>
        <h1 className="font-serif text-3xl text-text">Find Your Look</h1>
        <p className="text-muted text-sm leading-relaxed">
          Upload a photo of the style you want. Our AI will find the best matching providers
          near you.
        </p>
      </header>

      <div className="px-4 space-y-6 pb-12">
        {/* Upload zone */}
        <div
          className={cn(
            "relative border-2 border-dashed rounded-2xl overflow-hidden transition-colors",
            preview ? "border-accent/40" : "border-[rgba(255,255,255,0.12)] hover:border-accent/30"
          )}
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          onClick={() => !preview && inputRef.current?.click()}
        >
          {preview ? (
            <div className="relative h-64 w-full">
              <Image
                src={preview}
                alt="Preview"
                fill
                className="object-cover"
              />
              <button
                className="absolute bottom-3 right-3 px-3 py-1.5 bg-black/50 backdrop-blur-sm text-white text-xs rounded-lg hover:bg-black/70"
                onClick={(e) => {
                  e.stopPropagation();
                  setPreview(null);
                  setFile(null);
                  setResults(null);
                  inputRef.current?.click();
                }}
              >
                Change photo
              </button>
            </div>
          ) : (
            <div className="h-48 flex flex-col items-center justify-center gap-3 cursor-pointer">
              <div className="w-12 h-12 rounded-2xl bg-accent/10 flex items-center justify-center">
                <Upload size={20} className="text-accent" />
              </div>
              <div className="text-center">
                <p className="text-sm font-medium text-text">
                  Tap to upload or drag & drop
                </p>
                <p className="text-xs text-muted mt-0.5">JPG, PNG, WEBP</p>
              </div>
            </div>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />

        {/* Find Matches button */}
        {file && !loading && !results && (
          <Button fullWidth size="lg" onClick={findMatches}>
            <Sparkles size={16} />
            Find Matches
          </Button>
        )}

        {/* Loading state */}
        {loading && (
          <div className="flex flex-col items-center gap-4 py-8">
            <div className="w-12 h-12 rounded-full border-2 border-accent border-t-transparent animate-spin" />
            <p className="text-sm text-muted animate-pulse">Analyzing your style...</p>
          </div>
        )}

        {/* Error state */}
        {error === "AI_UNAVAILABLE" && (
          <div className="p-4 bg-bg3 border border-[rgba(255,255,255,0.08)] rounded-2xl space-y-3 text-center">
            <p className="text-lg">🤖</p>
            <p className="font-medium text-text text-sm">
              Our AI is taking a break
            </p>
            <p className="text-xs text-muted">
              Try browsing by category instead
            </p>
            <Link href="/discover">
              <Button variant="secondary" className="mt-2">
                Browse Providers
              </Button>
            </Link>
          </div>
        )}

        {/* Results */}
        {results && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <h2 className="font-serif text-xl text-text">Your Matches</h2>
              <span className="text-xs text-muted">({results.length} providers)</span>
            </div>

            {results.length === 0 ? (
              <div className="text-center py-8 space-y-2">
                <p className="text-muted text-sm">No matching providers found nearby.</p>
                <Link href="/discover">
                  <Button variant="secondary" size="sm">
                    Browse All Providers
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {results.map((result) => (
                  <div
                    key={result.provider.id}
                    className="p-4 bg-card border border-[rgba(255,255,255,0.08)] rounded-2xl space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-text">
                          {result.provider.business_name}
                        </p>
                        <p className="text-xs text-muted capitalize mt-0.5">
                          {result.provider.service_category?.join(", ")}
                        </p>
                      </div>
                      <div
                        className={cn(
                          "flex-shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold border",
                          matchColor(result.match_score)
                        )}
                      >
                        {result.match_score}% match
                      </div>
                    </div>

                    {/* Stats */}
                    <div className="flex items-center gap-3 text-xs text-muted">
                      <div className="flex items-center gap-1">
                        <Star size={11} className="text-accent fill-accent" />
                        <span>{formatRating(result.provider.avg_rating)}</span>
                      </div>
                      {result.provider.distance_km !== undefined && (
                        <div className="flex items-center gap-0.5">
                          <MapPin size={10} />
                          <span>{formatDistance(result.provider.distance_km)}</span>
                        </div>
                      )}
                    </div>

                    {/* Matched tags */}
                    {result.matched_tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {result.matched_tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 bg-accent/10 border border-accent/20 rounded-full text-[11px] text-accent"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    <Link href={`/book/${result.provider.id}`}>
                      <Button fullWidth variant="outline" size="sm">
                        Book This Artist
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
