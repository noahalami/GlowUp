import { cn } from "@/lib/utils/cn";

interface ProgressBarProps {
  steps: number;
  current: number;
  className?: string;
}

export function ProgressBar({ steps, current, className }: ProgressBarProps) {
  return (
    <div className={cn("flex gap-1.5", className)}>
      {Array.from({ length: steps }).map((_, i) => (
        <div
          key={i}
          className={cn(
            "h-1 flex-1 rounded-full transition-all duration-300",
            i < current ? "bg-accent" : "bg-bg3"
          )}
        />
      ))}
    </div>
  );
}
