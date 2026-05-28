"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Calendar,
  Users,
  Scissors,
  Image,
  BarChart2,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

const NAV_ITEMS = [
  { label: "Dashboard", href: "/provider/dashboard", icon: LayoutDashboard },
  { label: "Calendar", href: "/provider/calendar", icon: Calendar },
  { label: "Clients", href: "/provider/clients", icon: Users },
  { label: "Services", href: "/provider/services", icon: Scissors },
  { label: "Portfolio", href: "/provider/portfolio", icon: Image },
  { label: "Analytics", href: "/provider/analytics", icon: BarChart2 },
  { label: "Settings", href: "/provider/settings", icon: Settings },
];

export function ProviderSidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden md:flex flex-col w-56 min-h-screen bg-bg2 border-r border-[rgba(255,255,255,0.06)] pt-8 pb-6 px-3">
      <Link href="/provider/dashboard" className="px-3 mb-8">
        <h1 className="font-serif text-2xl text-accent">GlowUp</h1>
        <p className="text-xs text-muted mt-0.5">Provider Dashboard</p>
      </Link>

      <nav className="space-y-1 flex-1">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all",
                active
                  ? "bg-accent/10 text-accent font-medium"
                  : "text-muted hover:text-text hover:bg-bg3"
              )}
            >
              <item.icon size={16} />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

export function ProviderBottomNav() {
  const pathname = usePathname();
  const mobileItems = NAV_ITEMS.slice(0, 5);

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-bg2/95 backdrop-blur-md border-t border-[rgba(255,255,255,0.06)] flex">
      {mobileItems.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex-1 flex flex-col items-center gap-0.5 py-2.5 transition-colors",
              active ? "text-accent" : "text-muted hover:text-text"
            )}
          >
            <item.icon size={18} />
            <span className="text-[10px]">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
