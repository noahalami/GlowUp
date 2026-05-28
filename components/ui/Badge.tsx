import { cn } from "@/lib/utils/cn";

interface BadgeProps {
  children: React.ReactNode;
  variant?: "default" | "teal" | "accent" | "pink" | "muted" | "success" | "danger";
  className?: string;
}

const variants = {
  default: "bg-bg3 text-text border border-[rgba(255,255,255,0.08)]",
  teal: "bg-teal/10 text-teal border border-teal/20",
  accent: "bg-accent/10 text-accent border border-accent/20",
  pink: "bg-pink/10 text-pink border border-pink/20",
  muted: "bg-bg3 text-muted",
  success: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20",
  danger: "bg-red-500/10 text-red-400 border border-red-500/20",
};

export function Badge({ children, variant = "default", className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium",
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
