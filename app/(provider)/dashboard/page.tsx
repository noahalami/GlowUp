"use client";

import { useEffect, useState, useCallback } from "react";
import { format } from "date-fns";
import {
  DollarSign,
  Calendar,
  Star,
  Clock,
  Plus,
  CheckCircle,
  UserX,
  Bell,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/lib/hooks/useUser";
import { ProviderSidebar, ProviderBottomNav } from "@/components/provider/ProviderNav";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatCents, formatBookingTime } from "@/lib/utils/format";
import type { Booking, Provider, Service } from "@/types";

type BookingWithDetails = Booking & {
  services?: Service;
  profiles?: { full_name: string | null; avatar_url: string | null };
};

interface Stats {
  todayRevenue: number;
  weekBookings: number;
  avgRating: number;
  upcoming: number;
}

export default function ProviderDashboard() {
  const { user } = useUser();
  const supabase = createClient();

  const [provider, setProvider] = useState<Provider | null>(null);
  const [todayBookings, setTodayBookings] = useState<BookingWithDetails[]>([]);
  const [pendingBookings, setPendingBookings] = useState<BookingWithDetails[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!user) return;

    // Get provider record
    const { data: prov } = await supabase
      .from("providers")
      .select("*")
      .eq("user_id", user.id)
      .single();

    if (!prov) return;
    setProvider(prov as Provider);

    const today = format(new Date(), "yyyy-MM-dd");
    const weekStart = format(
      new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      "yyyy-MM-dd"
    );

    const [todayRes, pendingRes, weekRes] = await Promise.all([
      supabase
        .from("bookings")
        .select("*, services(*), profiles(full_name, avatar_url)")
        .eq("provider_id", prov.id)
        .gte("starts_at", `${today}T00:00:00`)
        .lte("starts_at", `${today}T23:59:59`)
        .order("starts_at"),
      supabase
        .from("bookings")
        .select("*, services(*), profiles(full_name, avatar_url)")
        .eq("provider_id", prov.id)
        .eq("status", "pending")
        .order("created_at", { ascending: false }),
      supabase
        .from("bookings")
        .select("total_cents, status")
        .eq("provider_id", prov.id)
        .gte("starts_at", `${weekStart}T00:00:00`),
    ]);

    setTodayBookings((todayRes.data as BookingWithDetails[]) ?? []);
    setPendingBookings((pendingRes.data as BookingWithDetails[]) ?? []);

    const weekData = (weekRes.data ?? []) as { total_cents: number; status: string }[];
    const todayData = todayRes.data?.filter((b) => b.status === "completed") ?? [];
    const todayRevenue = todayData.reduce(
      (sum: number, b: { total_cents: number }) => sum + b.total_cents,
      0
    );
    const weekBookings = weekData.length;
    const upcoming = weekData.filter((b) => b.status === "confirmed").length;

    setStats({
      todayRevenue,
      weekBookings,
      avgRating: prov.avg_rating ?? 0,
      upcoming,
    });

    setLoading(false);
  }, [user, supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Real-time bookings subscription
  useEffect(() => {
    if (!provider?.id) return;

    const channel = supabase
      .channel("bookings-realtime")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "bookings",
          filter: `provider_id=eq.${provider.id}`,
        },
        async (payload) => {
          const booking = payload.new as Booking;

          // Get consumer name
          const { data: profile } = await supabase
            .from("profiles")
            .select("full_name")
            .eq("id", booking.consumer_id)
            .single();

          const { data: service } = await supabase
            .from("services")
            .select("name")
            .eq("id", booking.service_id)
            .single();

          toast.success(
            `New booking from ${profile?.full_name ?? "a client"} for ${service?.name ?? "a service"} on ${format(new Date(booking.starts_at), "MMM d")}`,
            { icon: <Bell size={16} /> }
          );

          loadData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [provider?.id, supabase, loadData]);

  async function updateBookingStatus(bookingId: string, status: "completed" | "no_show" | "confirmed") {
    const { error } = await supabase
      .from("bookings")
      .update({ status })
      .eq("id", bookingId);

    if (error) {
      toast.error("Failed to update booking");
      return;
    }

    toast.success(`Booking marked as ${status.replace("_", " ")}`);
    loadData();
  }

  function statusBadgeVariant(status: string) {
    switch (status) {
      case "confirmed": return "teal";
      case "completed": return "success";
      case "pending": return "accent";
      case "no_show":
      case "cancelled": return "danger";
      default: return "muted";
    }
  }

  return (
    <div className="flex min-h-screen bg-bg">
      <ProviderSidebar />

      <main className="flex-1 pb-20 md:pb-6">
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-bg/90 backdrop-blur-md border-b border-[rgba(255,255,255,0.06)] px-4 md:px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-serif text-xl text-text">Dashboard</h1>
              <p className="text-xs text-muted">
                {format(new Date(), "EEEE, MMMM d")}
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => window.location.href = "/provider/calendar"}
            >
              <Plus size={14} />
              Add Block
            </Button>
          </div>
        </header>

        <div className="px-4 md:px-6 py-5 space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {loading
              ? Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-24" />
                ))
              : [
                  {
                    label: "Today&apos;s Revenue",
                    value: formatCents(stats?.todayRevenue ?? 0),
                    icon: <DollarSign size={16} className="text-accent" />,
                  },
                  {
                    label: "This Week",
                    value: `${stats?.weekBookings ?? 0} bookings`,
                    icon: <Calendar size={16} className="text-teal" />,
                  },
                  {
                    label: "Avg Rating",
                    value: stats?.avgRating?.toFixed(1) ?? "—",
                    icon: <Star size={16} className="text-accent" />,
                  },
                  {
                    label: "Upcoming",
                    value: `${stats?.upcoming ?? 0}`,
                    icon: <Clock size={16} className="text-pink" />,
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="p-4 bg-card border border-[rgba(255,255,255,0.08)] rounded-2xl space-y-2"
                  >
                    {stat.icon}
                    <p className="font-semibold text-text text-lg">{stat.value}</p>
                    <p className="text-xs text-muted">{stat.label}</p>
                  </div>
                ))}
          </div>

          {/* Pending Actions */}
          {pendingBookings.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-serif text-lg text-text">
                Pending Confirmation
                <span className="ml-2 text-xs text-pink font-sans">
                  {pendingBookings.length} pending
                </span>
              </h2>
              <div className="space-y-2">
                {pendingBookings.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between p-3 bg-card border border-[rgba(255,255,255,0.08)] rounded-xl"
                  >
                    <div>
                      <p className="text-sm font-medium text-text">
                        {b.profiles?.full_name ?? "Client"}
                      </p>
                      <p className="text-xs text-muted">
                        {b.services?.name} · {format(new Date(b.starts_at), "MMM d, h:mm a")}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateBookingStatus(b.id, "confirmed")}
                    >
                      Confirm
                    </Button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Today's Appointments */}
          <section className="space-y-3">
            <h2 className="font-serif text-lg text-text">Today&apos;s Appointments</h2>

            {loading ? (
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-20" />
                ))}
              </div>
            ) : todayBookings.length === 0 ? (
              <div className="p-6 text-center bg-card border border-[rgba(255,255,255,0.08)] rounded-2xl">
                <p className="text-muted text-sm">No appointments today. Enjoy your day!</p>
              </div>
            ) : (
              <div className="space-y-3">
                {todayBookings.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 bg-card border border-[rgba(255,255,255,0.08)] rounded-2xl space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <p className="font-medium text-text text-sm">
                          {b.profiles?.full_name ?? "Client"}
                        </p>
                        <p className="text-xs text-muted">
                          {b.services?.name}
                        </p>
                        <p className="text-xs text-muted">
                          {formatBookingTime(b.starts_at)} — {formatCents(b.total_cents)}
                        </p>
                      </div>
                      <Badge variant={statusBadgeVariant(b.status) as "teal" | "success" | "accent" | "danger" | "muted"}>
                        {b.status.replace("_", " ")}
                      </Badge>
                    </div>

                    {b.status === "confirmed" && (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          className="flex-1"
                          onClick={() => updateBookingStatus(b.id, "completed")}
                        >
                          <CheckCircle size={13} />
                          Mark Complete
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => updateBookingStatus(b.id, "no_show")}
                        >
                          <UserX size={13} />
                          No Show
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Quick links */}
          <section className="grid grid-cols-2 gap-3">
            {[
              { label: "Add Blocked Time", href: "/provider/calendar", emoji: "🚫" },
              { label: "View Calendar", href: "/provider/calendar", emoji: "📅" },
              { label: "Add Portfolio Photo", href: "/provider/portfolio", emoji: "📸" },
              { label: "Settings", href: "/provider/settings", emoji: "⚙️" },
            ].map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="flex items-center gap-3 p-3 bg-card border border-[rgba(255,255,255,0.08)] rounded-xl hover:border-accent/30 transition-colors"
              >
                <span className="text-xl">{link.emoji}</span>
                <span className="text-sm text-text">{link.label}</span>
              </a>
            ))}
          </section>
        </div>
      </main>

      <ProviderBottomNav />
    </div>
  );
}
