"use client";

import { cn } from "@/lib/utils/cn";
import type { ServiceCategory } from "@/types";

const CATEGORIES: { value: ServiceCategory | "all"; label: string; emoji: string }[] = [
  { value: "all", label: "All", emoji: "✨" },
  { value: "tattoo", label: "Tattoo", emoji: "🖊️" },
  { value: "hair", label: "Hair", emoji: "💇" },
  { value: "nails", label: "Nails", emoji: "💅" },
  { value: "massage", label: "Massage", emoji: "💆" },
  { value: "barber", label: "Barber", emoji: "✂️" },
  { value: "skincare", label: "Skincare", emoji: "🧴" },
];

interface CategoryChipsProps {
  selected: ServiceCategory | "all";
  onChange: (value: ServiceCategory | "all") => void;
  className?: string;
}

export function CategoryChips({ selected, onChange, className }: CategoryChipsProps) {
  return (
    <div
      className={cn(
        "flex gap-2 overflow-x-auto no-scrollbar py-1",
        className
      )}
    >
      {CATEGORIES.map((cat) => (
        <button
          key={cat.value}
          onClick={() => onChange(cat.value)}
          className={cn(
            "flex-shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium",
            "border transition-all duration-200",
            selected === cat.value
              ? "bg-accent text-bg border-accent"
              : "bg-bg3 text-muted border-[rgba(255,255,255,0.08)] hover:border-accent/40 hover:text-text"
          )}
        >
          <span>{cat.emoji}</span>
          {cat.label}
        </button>
      ))}
    </div>
  );
}

export { CATEGORIES };
