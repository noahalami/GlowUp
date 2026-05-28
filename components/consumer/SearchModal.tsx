"use client";

import { useState, useEffect, useRef } from "react";
import { Search, X } from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { Provider } from "@/types";

interface SearchModalProps {
  onClose: () => void;
}

export function SearchModal({ onClose }: SearchModalProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const supabase = createClient();

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (query.trim().length < 2) {
        setResults([]);
        return;
      }

      setLoading(true);
      const { data } = await supabase
        .from("providers")
        .select("*")
        .eq("is_active", true)
        .or(
          `business_name.ilike.%${query}%,specialties.cs.{"${query}"}`
        )
        .limit(10);

      setResults((data as Provider[]) ?? []);
      setLoading(false);
    }, 300);

    return () => clearTimeout(timer);
  }, [query, supabase]);

  return (
    <div className="fixed inset-0 z-50 bg-bg/95 backdrop-blur-sm flex flex-col">
      {/* Search bar */}
      <div className="flex items-center gap-3 p-4 border-b border-[rgba(255,255,255,0.08)]">
        <Search size={18} className="text-muted flex-shrink-0" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search providers, styles, services..."
          className="flex-1 bg-transparent text-text placeholder:text-muted outline-none text-base"
        />
        <button onClick={onClose} className="text-muted hover:text-text transition-colors">
          <X size={20} />
        </button>
      </div>

      {/* Results */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {loading && (
          <div className="text-center py-8 text-muted text-sm">Searching...</div>
        )}

        {!loading && query.length >= 2 && results.length === 0 && (
          <div className="text-center py-8 text-muted text-sm">
            No results for &ldquo;{query}&rdquo;
          </div>
        )}

        {results.map((provider) => (
          <Link
            key={provider.id}
            href={`/providers/${provider.id}`}
            onClick={onClose}
          >
            <div className="flex items-center gap-3 p-3 rounded-xl hover:bg-bg3 transition-colors">
              <div className="w-10 h-10 rounded-lg bg-bg3 flex items-center justify-center text-lg flex-shrink-0">
                ✨
              </div>
              <div>
                <p className="text-sm font-medium text-text">{provider.business_name}</p>
                <p className="text-xs text-muted capitalize">
                  {provider.service_category?.[0]} · {provider.city}
                </p>
              </div>
            </div>
          </Link>
        ))}

        {!query && (
          <div className="text-center py-12 space-y-2">
            <p className="text-muted text-sm">Search for tattoo artists, hairstylists, nail techs...</p>
          </div>
        )}
      </div>
    </div>
  );
}
