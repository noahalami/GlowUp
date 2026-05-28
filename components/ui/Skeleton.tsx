import { cn } from "@/lib/utils/cn";

interface SkeletonProps {
  className?: string;
  rounded?: boolean;
}

export function Skeleton({ className, rounded }: SkeletonProps) {
  return (
    <div
      className={cn(
        "skeleton",
        rounded ? "rounded-full" : "rounded-xl",
        className
      )}
    />
  );
}

export function ProviderCardSkeleton() {
  return (
    <div className="flex-shrink-0 w-48 rounded-2xl overflow-hidden bg-card border border-[rgba(255,255,255,0.08)]">
      <Skeleton className="h-36 rounded-none" />
      <div className="p-3 space-y-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-3 w-24" />
      </div>
    </div>
  );
}

export function ListCardSkeleton() {
  return (
    <div className="flex gap-3 p-4 bg-card rounded-2xl border border-[rgba(255,255,255,0.08)]">
      <Skeleton className="w-16 h-16 flex-shrink-0" rounded />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-3 w-20" />
      </div>
    </div>
  );
}
