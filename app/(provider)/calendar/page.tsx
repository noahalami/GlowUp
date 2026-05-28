"use client";

import { useState, useEffect, useCallback } from "react";
import {
  format,
  startOfWeek,
  addDays,
  addWeeks,
  subWeeks,
  isSameDay,
  parseISO,
} from "date-fns";
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/lib/hooks/useUser";
import { ProviderSidebar, ProviderBottomNav } from "@/components/provider/ProviderNav";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { Booking, BlockedTime, Provider, Service } from "@/types";

const HOURS = Array.from({ length: 15 }, (_, i) => i + 7); // 7am to 9pm

type BookingWithDetails = Booking & {
  services?: Service;
  profiles?: { full_name: string | null };
};

function bookingColor(status: string): string {
  switch (status) {
    case "confirmed": return "bg-teal/20 border-teal/40 text-teal";
    case "completed": return "bg-emerald-500/20 border-emerald-500/40 text-emerald-400";
    case "cancelled": return "bg-red-500/20 border-red-500/40 text-red-400 line-through";
    default: return "bg-accent/20 border-accent/40 text-accent";
  }
}

export default function CalendarPage() {
  const { user } = useUser();
  const supabase = createClient();

  const [weekStart, setWeekStart] = useState(() =>
    startOfWeek(new Date(), { weekStartsOn: 1 })
  );
  const [provider, setProvider] = useState<Provider | null>(null);
  const [bookings, setBookings] = useState<BookingWithDetails[]>([]);
  const [blockedTimes, setBlockedTimes] = useState<BlockedTime[]>([]);
  const [selectedBooking, setSelectedBooking] = useState<BookingWithDetails | null>(null);
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [providerNotes, setProviderNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);

  // Mobile: day view
  const [selectedDay, setSelectedDay] = useState(new Date());
  const isMobile = typeof window !== "undefined" && window.innerWidth < 768;

  // Block modal state
  const [blockForm, setBlockForm] = useState({
    startDate: format(new Date(), "yyyy-MM-dd"),
    startTime: "12:00",
    endDate: format(new Date(), "yyyy-MM-dd"),
    endTime: "13:00",
    reason: "Lunch break",
  });

  const loadData = useCallback(async () => {
    if (!user) return;

    const { data: prov } = await supabase
      .from("providers")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (!prov) return;
    setProvider(prov as Provider);

    const weekEnd = addDays(weekStart, 6);
    const startStr = weekStart.toISOString();
    const endStr = new Date(weekEnd.setHours(23, 59, 59)).toISOString();

    const [bRes, btRes] = await Promise.all([
      supabase
        .from("bookings")
        .select("*, services(*), profiles(full_name)")
        .eq("provider_id", prov.id)
        .gte("starts_at", startStr)
        .lte("starts_at", endStr),
      supabase
        .from("blocked_times")
        .select("*")
        .eq("provider_id", prov.id)
        .gte("start_at", startStr)
        .lte("start_at", endStr),
    ]);

    setBookings((bRes.data as BookingWithDetails[]) ?? []);
    setBlockedTimes((btRes.data as BlockedTime[]) ?? []);
  }, [user, weekStart, supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function saveProviderNotes() {
    if (!selectedBooking) return;
    setSavingNotes(true);

    const { error } = await supabase
      .from("bookings")
      .update({ provider_notes: providerNotes })
      .eq("id", selectedBooking.id);

    if (error) {
      toast.error("Failed to save notes");
    } else {
      toast.success("Notes saved");
      setSelectedBooking({ ...selectedBooking, provider_notes: providerNotes });
    }
    setSavingNotes(false);
  }

  async function updateStatus(status: "completed" | "cancelled") {
    if (!selectedBooking) return;

    const { error } = await supabase
      .from("bookings")
      .update({ status })
      .eq("id", selectedBooking.id);

    if (error) {
      toast.error("Failed to update");
      return;
    }

    toast.success(`Booking ${status}`);
    setSelectedBooking(null);
    loadData();
  }

  async function addBlockedTime() {
    if (!provider) return;

    const { error } = await supabase.from("blocked_times").insert({
      provider_id: provider.id,
      start_at: `${blockForm.startDate}T${blockForm.startTime}:00`,
      end_at: `${blockForm.endDate}T${blockForm.endTime}:00`,
      reason: blockForm.reason || null,
    });

    if (error) {
      toast.error("Failed to add block");
      return;
    }

    toast.success("Blocked time added");
    setShowBlockModal(false);
    loadData();
  }

  // Calculate vertical position for a booking block
  function getTopPercent(time: string): number {
    const d = parseISO(time);
    const hour = d.getHours() + d.getMinutes() / 60;
    return ((hour - 7) / 15) * 100;
  }

  function getHeightPercent(start: string, end: string): number {
    const startD = parseISO(start);
    const endD = parseISO(end);
    const durationHrs = (endD.getTime() - startD.getTime()) / (1000 * 60 * 60);
    return (durationHrs / 15) * 100;
  }

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  return (
    <div className="flex min-h-screen bg-bg">
      <ProviderSidebar />

      {/* Block time modal */}
      {showBlockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-bg2 border border-[rgba(255,255,255,0.08)] rounded-2xl p-5 w-full max-w-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-medium text-text">Add Blocked Time</h3>
              <button onClick={() => setShowBlockModal(false)}>
                <X size={18} className="text-muted hover:text-text" />
              </button>
            </div>

            <Input
              label="Reason"
              value={blockForm.reason}
              onChange={(e) => setBlockForm((f) => ({ ...f, reason: e.target.value }))}
            />

            <div className="grid grid-cols-2 gap-2">
              <Input
                label="Start Date"
                type="date"
                value={blockForm.startDate}
                onChange={(e) => setBlockForm((f) => ({ ...f, startDate: e.target.value }))}
              />
              <Input
                label="Start Time"
                type="time"
                value={blockForm.startTime}
                onChange={(e) => setBlockForm((f) => ({ ...f, startTime: e.target.value }))}
              />
              <Input
                label="End Date"
                type="date"
                value={blockForm.endDate}
                onChange={(e) => setBlockForm((f) => ({ ...f, endDate: e.target.value }))}
              />
              <Input
                label="End Time"
                type="time"
                value={blockForm.endTime}
                onChange={(e) => setBlockForm((f) => ({ ...f, endTime: e.target.value }))}
              />
            </div>

            <Button fullWidth onClick={addBlockedTime}>
              Add Block
            </Button>
          </div>
        </div>
      )}

      {/* Booking detail side panel */}
      {selectedBooking && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          onClick={() => setSelectedBooking(null)}
        >
          <div
            className="w-full max-w-sm bg-bg2 border-l border-[rgba(255,255,255,0.08)] p-5 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-medium text-text">Booking Details</h3>
              <button onClick={() => setSelectedBooking(null)}>
                <X size={18} className="text-muted hover:text-text" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="p-3 bg-card rounded-xl space-y-1.5">
                <p className="font-medium text-text">
                  {selectedBooking.profiles?.full_name ?? "Client"}
                </p>
                <p className="text-sm text-muted">{selectedBooking.services?.name}</p>
                <p className="text-sm text-muted">
                  {format(parseISO(selectedBooking.starts_at), "EEE MMM d, h:mm a")}
                </p>
                {selectedBooking.consumer_notes && (
                  <div className="pt-2 border-t border-[rgba(255,255,255,0.06)]">
                    <p className="text-xs text-muted font-medium mb-1">Client notes:</p>
                    <p className="text-sm text-text">{selectedBooking.consumer_notes}</p>
                  </div>
                )}
              </div>

              {/* Provider notes */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-text/80">
                  Private Notes (only visible to you)
                </label>
                <textarea
                  value={providerNotes}
                  onChange={(e) => setProviderNotes(e.target.value)}
                  placeholder="Add private notes..."
                  rows={3}
                  className="w-full bg-bg3 text-text border border-[rgba(255,255,255,0.08)] rounded-xl px-4 py-3 text-sm placeholder:text-muted focus:outline-none focus:border-accent resize-none transition-colors"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  loading={savingNotes}
                  onClick={saveProviderNotes}
                >
                  Save Notes
                </Button>
              </div>

              {/* Actions */}
              {selectedBooking.status === "confirmed" && (
                <div className="space-y-2">
                  <Button
                    fullWidth
                    variant="secondary"
                    onClick={() => updateStatus("completed")}
                  >
                    Mark Complete
                  </Button>
                  <Button
                    fullWidth
                    variant="danger"
                    onClick={() => updateStatus("cancelled")}
                  >
                    Cancel Booking
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 pb-20 md:pb-6 overflow-hidden">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-bg/90 backdrop-blur-md border-b border-[rgba(255,255,255,0.06)] px-4 md:px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button onClick={() => setWeekStart((w) => subWeeks(w, 1))}>
                <ChevronLeft size={18} className="text-muted hover:text-text" />
              </button>
              <span className="text-sm font-medium text-text">
                {format(weekStart, "MMM d")} — {format(addDays(weekStart, 6), "MMM d, yyyy")}
              </span>
              <button onClick={() => setWeekStart((w) => addWeeks(w, 1))}>
                <ChevronRight size={18} className="text-muted hover:text-text" />
              </button>
              <button
                onClick={() => setWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }))}
                className="text-xs text-accent hover:underline"
              >
                Today
              </button>
            </div>
            <Button size="sm" onClick={() => setShowBlockModal(true)}>
              <Plus size={14} />
              Block Time
            </Button>
          </div>
        </header>

        {/* Calendar grid */}
        <div className="overflow-auto h-[calc(100vh-80px)]">
          <div className="min-w-[700px]">
            {/* Day headers */}
            <div className="flex border-b border-[rgba(255,255,255,0.06)] sticky top-0 bg-bg z-10">
              <div className="w-14 flex-shrink-0" />
              {weekDays.map((day) => (
                <div
                  key={day.toString()}
                  className={`flex-1 text-center py-2 text-xs font-medium border-l border-[rgba(255,255,255,0.06)] ${
                    isSameDay(day, new Date())
                      ? "text-accent"
                      : "text-muted"
                  }`}
                >
                  <div>{format(day, "EEE")}</div>
                  <div
                    className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-sm mt-0.5 ${
                      isSameDay(day, new Date())
                        ? "bg-accent text-bg font-semibold"
                        : ""
                    }`}
                  >
                    {format(day, "d")}
                  </div>
                </div>
              ))}
            </div>

            {/* Time grid */}
            <div className="relative flex">
              {/* Time labels */}
              <div className="w-14 flex-shrink-0">
                {HOURS.map((h) => (
                  <div
                    key={h}
                    className="h-16 flex items-start justify-end pr-2 pt-0.5"
                  >
                    <span className="text-[10px] text-muted">
                      {format(new Date().setHours(h, 0), "h a")}
                    </span>
                  </div>
                ))}
              </div>

              {/* Day columns */}
              {weekDays.map((day) => {
                const dayBookings = bookings.filter((b) =>
                  isSameDay(parseISO(b.starts_at), day)
                );
                const dayBlocks = blockedTimes.filter((bt) =>
                  isSameDay(parseISO(bt.start_at), day)
                );

                return (
                  <div
                    key={day.toString()}
                    className="flex-1 relative border-l border-[rgba(255,255,255,0.06)]"
                    style={{ height: `${HOURS.length * 64}px` }}
                  >
                    {/* Hour lines */}
                    {HOURS.map((h) => (
                      <div
                        key={h}
                        className="absolute left-0 right-0 border-t border-[rgba(255,255,255,0.04)]"
                        style={{ top: `${(h - 7) * 64}px` }}
                      />
                    ))}

                    {/* Booking blocks */}
                    {dayBookings.map((b) => {
                      const top = getTopPercent(b.starts_at);
                      const height = getHeightPercent(b.starts_at, b.ends_at);
                      return (
                        <button
                          key={b.id}
                          onClick={() => {
                            setSelectedBooking(b);
                            setProviderNotes(b.provider_notes ?? "");
                          }}
                          className={`absolute left-0.5 right-0.5 rounded-lg border px-1.5 py-1 text-left overflow-hidden transition-opacity hover:opacity-80 ${bookingColor(b.status)}`}
                          style={{
                            top: `${(top / 100) * HOURS.length * 64}px`,
                            height: `${Math.max((height / 100) * HOURS.length * 64, 24)}px`,
                          }}
                        >
                          <p className="text-[10px] font-medium truncate">
                            {b.profiles?.full_name ?? "Client"}
                          </p>
                          <p className="text-[9px] truncate opacity-80">
                            {b.services?.name}
                          </p>
                        </button>
                      );
                    })}

                    {/* Blocked time blocks */}
                    {dayBlocks.map((bt) => {
                      const top = getTopPercent(bt.start_at);
                      const height = getHeightPercent(bt.start_at, bt.end_at);
                      return (
                        <div
                          key={bt.id}
                          className="absolute left-0.5 right-0.5 rounded-lg border bg-bg3/60 border-[rgba(255,255,255,0.1)] px-1.5 py-1 overflow-hidden"
                          style={{
                            top: `${(top / 100) * HOURS.length * 64}px`,
                            height: `${Math.max((height / 100) * HOURS.length * 64, 24)}px`,
                          }}
                        >
                          <p className="text-[10px] text-muted truncate">
                            {bt.reason ?? "Blocked"}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </main>

      <ProviderBottomNav />
    </div>
  );
}
