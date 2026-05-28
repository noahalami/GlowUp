import { createServerClient } from "@/lib/supabase/server";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { formatBookingDate, formatBookingTime, formatCents } from "@/lib/utils/format";

interface Props {
  params: { id: string };
}

export default async function ConfirmationPage({ params }: Props) {
  const supabase = createServerClient();

  const { data: booking } = await supabase
    .from("bookings")
    .select("*, services(*), providers(business_name)")
    .eq("id", params.id)
    .single();

  if (!booking) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center p-4">
        <p className="text-muted">Booking not found.</p>
      </div>
    );
  }

  const svc = booking.services as { name: string; duration_minutes: number } | null;
  const prov = booking.providers as { business_name: string } | null;

  return (
    <div className="min-h-screen bg-bg flex flex-col items-center justify-center p-6 text-center">
      <div className="space-y-6 max-w-sm w-full">
        <div className="flex justify-center">
          <CheckCircle2 size={64} className="text-teal" />
        </div>

        <div className="space-y-1">
          <h1 className="font-serif text-3xl text-text">You&apos;re Booked!</h1>
          <p className="text-muted text-sm">
            Your appointment has been confirmed.
          </p>
        </div>

        <div className="p-4 bg-card border border-[rgba(255,255,255,0.08)] rounded-2xl text-left space-y-3">
          <p className="font-medium text-text">{svc?.name}</p>
          <p className="text-sm text-muted">{prov?.business_name}</p>
          <div className="border-t border-[rgba(255,255,255,0.06)] pt-3 space-y-1.5 text-sm">
            <div className="flex justify-between text-muted">
              <span>Date</span>
              <span className="text-text">{formatBookingDate(booking.starts_at)}</span>
            </div>
            <div className="flex justify-between text-muted">
              <span>Time</span>
              <span className="text-text">{formatBookingTime(booking.starts_at)}</span>
            </div>
            <div className="flex justify-between text-muted">
              <span>Total</span>
              <span className="text-accent font-medium">{formatCents(booking.total_cents)}</span>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <Link
            href="/bookings"
            className="block w-full py-3 bg-accent text-bg font-medium rounded-xl text-center"
          >
            View My Bookings
          </Link>
          <Link
            href="/discover"
            className="block w-full py-3 bg-bg3 border border-[rgba(255,255,255,0.08)] text-text rounded-xl text-center text-sm"
          >
            Back to Discover
          </Link>
        </div>
      </div>
    </div>
  );
}
