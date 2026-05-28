"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ArrowLeft, Check } from "lucide-react";
import { toast } from "sonner";
import { format, addDays } from "date-fns";
import { loadStripe } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/lib/hooks/useUser";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatCents, formatDuration, formatBookingDate, formatBookingTime } from "@/lib/utils/format";
import type { Provider, Service, TimeSlot } from "@/types";

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!);

const TOTAL_STEPS = 4;

interface BookingState {
  selectedService: Service | null;
  selectedDate: Date | null;
  selectedSlot: TimeSlot | null;
  notes: string;
  clientSecret: string | null;
}

export default function BookingPage({
  params,
}: {
  params: { provider_id: string };
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const step = parseInt(searchParams.get("step") ?? "1");

  const supabase = createClient();
  const { user } = useUser();

  const [provider, setProvider] = useState<Provider | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [booking, setBooking] = useState<BookingState>({
    selectedService: null,
    selectedDate: null,
    selectedSlot: null,
    notes: "",
    clientSecret: null,
  });

  const setStep = useCallback(
    (s: number) => {
      const url = new URL(window.location.href);
      url.searchParams.set("step", s.toString());
      router.push(url.toString());
    },
    [router]
  );

  useEffect(() => {
    async function load() {
      const [provRes, svcRes] = await Promise.all([
        supabase.from("providers").select("*").eq("id", params.provider_id).single(),
        supabase
          .from("services")
          .select("*")
          .eq("provider_id", params.provider_id)
          .eq("is_active", true),
      ]);
      if (provRes.data) setProvider(provRes.data as Provider);
      if (svcRes.data) setServices(svcRes.data as Service[]);
    }
    load();
  }, [params.provider_id, supabase]);

  async function loadSlots(date: Date, serviceId: string) {
    setLoadingSlots(true);
    const { data } = await supabase.rpc("get_available_slots", {
      p_provider_id: params.provider_id,
      p_date: format(date, "yyyy-MM-dd"),
      p_service_id: serviceId,
    });
    setSlots((data as TimeSlot[]) ?? []);
    setLoadingSlots(false);
  }

  async function proceedToPayment() {
    if (!booking.selectedService || !booking.selectedSlot) return;

    const depositAmount = booking.selectedService.deposit_cents ?? 0;
    if (depositAmount === 0) {
      // No deposit required — create booking directly
      await createBooking(null);
      return;
    }

    const res = await fetch("/api/create-payment-intent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider_id: params.provider_id,
        service_id: booking.selectedService.id,
        deposit_cents: depositAmount,
      }),
    });

    const data = await res.json();
    if (data.error) {
      toast.error(data.error);
      return;
    }

    setBooking((b) => ({ ...b, clientSecret: data.client_secret }));
    setStep(4);
  }

  async function createBooking(paymentIntentId: string | null) {
    if (!user || !booking.selectedService || !booking.selectedSlot) return;

    const { data, error } = await supabase.from("bookings").insert({
      consumer_id: user.id,
      provider_id: params.provider_id,
      service_id: booking.selectedService.id,
      starts_at: booking.selectedSlot.slot_start,
      ends_at: booking.selectedSlot.slot_end,
      total_cents: booking.selectedService.price_cents,
      deposit_cents: booking.selectedService.deposit_cents ?? 0,
      stripe_deposit_intent_id: paymentIntentId,
      consumer_notes: booking.notes || null,
      status: paymentIntentId ? "confirmed" : "pending",
    }).select().single();

    if (error) {
      toast.error("Failed to create booking");
      return;
    }

    router.push(`/bookings/${data.id}/confirmation`);
  }

  if (!provider) {
    return (
      <div className="min-h-screen bg-bg p-4 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-bg/90 backdrop-blur-md border-b border-[rgba(255,255,255,0.06)] px-4 py-3 space-y-3">
        <div className="flex items-center gap-3">
          <button onClick={() => (step > 1 ? setStep(step - 1) : router.back())}>
            <ArrowLeft size={20} className="text-muted hover:text-text transition-colors" />
          </button>
          <div>
            <h1 className="font-medium text-text text-sm">{provider.business_name}</h1>
            <p className="text-xs text-muted">
              {["Select Service", "Choose Time", "Review & Notes", "Payment"][step - 1]}
            </p>
          </div>
        </div>
        <ProgressBar steps={TOTAL_STEPS} current={step} />
      </header>

      <div className="p-4">
        {/* Step 1 — Service Selection */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="font-serif text-xl text-text">Choose a Service</h2>
            {services.length === 0 && (
              <p className="text-muted text-sm">No services available.</p>
            )}
            <div className="space-y-3">
              {services.map((svc) => (
                <button
                  key={svc.id}
                  onClick={() => {
                    setBooking((b) => ({ ...b, selectedService: svc }));
                    setStep(2);
                  }}
                  className={`w-full text-left p-4 rounded-2xl border transition-all ${
                    booking.selectedService?.id === svc.id
                      ? "border-accent bg-accent/10"
                      : "border-[rgba(255,255,255,0.08)] bg-card hover:border-accent/30"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <p className="font-medium text-text">{svc.name}</p>
                      {svc.description && (
                        <p className="text-xs text-muted">{svc.description}</p>
                      )}
                      <p className="text-xs text-muted">{formatDuration(svc.duration_minutes)}</p>
                      {svc.deposit_cents && (
                        <p className="text-xs text-teal">
                          {formatCents(svc.deposit_cents)} deposit required
                        </p>
                      )}
                    </div>
                    <p className="text-accent font-semibold">{formatCents(svc.price_cents)}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 2 — Date & Time */}
        {step === 2 && booking.selectedService && (
          <div className="space-y-5">
            <h2 className="font-serif text-xl text-text">Pick a Date & Time</h2>

            {/* Date picker */}
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {Array.from({ length: 14 }).map((_, i) => {
                const date = addDays(new Date(), i);
                const selected =
                  booking.selectedDate &&
                  format(booking.selectedDate, "yyyy-MM-dd") === format(date, "yyyy-MM-dd");

                return (
                  <button
                    key={i}
                    onClick={() => {
                      setBooking((b) => ({ ...b, selectedDate: date, selectedSlot: null }));
                      loadSlots(date, booking.selectedService!.id);
                    }}
                    className={`flex-shrink-0 flex flex-col items-center px-3 py-2.5 rounded-xl border transition-all ${
                      selected
                        ? "border-accent bg-accent/10"
                        : "border-[rgba(255,255,255,0.08)] bg-card hover:border-accent/30"
                    }`}
                  >
                    <span className="text-xs text-muted">{format(date, "EEE")}</span>
                    <span className={`text-lg font-semibold ${selected ? "text-accent" : "text-text"}`}>
                      {format(date, "d")}
                    </span>
                    <span className="text-[10px] text-muted">{format(date, "MMM")}</span>
                  </button>
                );
              })}
            </div>

            {/* Time slots */}
            {booking.selectedDate && (
              <div className="space-y-3">
                <p className="text-sm font-medium text-text">
                  Available times for {formatBookingDate(booking.selectedDate)}
                </p>
                {loadingSlots ? (
                  <div className="grid grid-cols-3 gap-2">
                    {Array.from({ length: 9 }).map((_, i) => (
                      <Skeleton key={i} className="h-10" />
                    ))}
                  </div>
                ) : slots.length === 0 ? (
                  <p className="text-muted text-sm">No available times on this day.</p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {slots.map((slot) => {
                      const selected =
                        booking.selectedSlot?.slot_start === slot.slot_start;
                      return (
                        <button
                          key={slot.slot_start}
                          onClick={() => setBooking((b) => ({ ...b, selectedSlot: slot }))}
                          className={`py-2.5 rounded-xl text-sm border transition-all ${
                            selected
                              ? "border-accent bg-accent/10 text-accent font-medium"
                              : "border-[rgba(255,255,255,0.08)] bg-card text-text hover:border-accent/30"
                          }`}
                        >
                          {formatBookingTime(slot.slot_start)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {booking.selectedSlot && (
              <Button fullWidth size="lg" onClick={() => setStep(3)}>
                Continue
              </Button>
            )}
          </div>
        )}

        {/* Step 3 — Review & Notes */}
        {step === 3 &&
          booking.selectedService &&
          booking.selectedDate &&
          booking.selectedSlot && (
            <div className="space-y-5">
              <h2 className="font-serif text-xl text-text">Review Your Booking</h2>

              {/* Summary card */}
              <div className="p-4 bg-card border border-[rgba(255,255,255,0.08)] rounded-2xl space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-medium text-text">{booking.selectedService.name}</p>
                    <p className="text-xs text-muted mt-0.5">
                      {provider.business_name}
                    </p>
                  </div>
                  <p className="text-accent font-semibold">
                    {formatCents(booking.selectedService.price_cents)}
                  </p>
                </div>
                <div className="border-t border-[rgba(255,255,255,0.06)] pt-3 space-y-1.5 text-sm">
                  <div className="flex justify-between text-muted">
                    <span>Date</span>
                    <span className="text-text">{formatBookingDate(booking.selectedSlot.slot_start)}</span>
                  </div>
                  <div className="flex justify-between text-muted">
                    <span>Time</span>
                    <span className="text-text">{formatBookingTime(booking.selectedSlot.slot_start)}</span>
                  </div>
                  <div className="flex justify-between text-muted">
                    <span>Duration</span>
                    <span className="text-text">{formatDuration(booking.selectedService.duration_minutes)}</span>
                  </div>
                  {booking.selectedService.deposit_cents && (
                    <>
                      <div className="border-t border-[rgba(255,255,255,0.06)] pt-2 mt-2 flex justify-between font-medium">
                        <span className="text-muted">Deposit due now</span>
                        <span className="text-accent">
                          {formatCents(booking.selectedService.deposit_cents)}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Deposit policy */}
              {booking.selectedService.deposit_cents && (
                <div className="p-3 bg-bg3 rounded-xl border border-[rgba(255,255,255,0.06)] text-xs text-muted leading-relaxed">
                  A deposit of{" "}
                  <span className="text-text">
                    {formatCents(booking.selectedService.deposit_cents)}
                  </span>{" "}
                  is charged now to secure your slot. It&apos;s applied to your total at checkout.
                  Cancellations 24+ hours before get a full refund. Under 24 hours, the deposit
                  is non-refundable.
                </div>
              )}

              {/* Notes */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-text/80">
                  Notes for your provider (optional)
                </label>
                <textarea
                  value={booking.notes}
                  onChange={(e) => setBooking((b) => ({ ...b, notes: e.target.value }))}
                  placeholder="Anything you'd like your provider to know?"
                  rows={3}
                  className="w-full bg-bg3 text-text border border-[rgba(255,255,255,0.08)] rounded-xl px-4 py-3 text-sm placeholder:text-muted focus:outline-none focus:border-accent transition-colors resize-none"
                />
              </div>

              <Button fullWidth size="lg" onClick={proceedToPayment}>
                {booking.selectedService.deposit_cents
                  ? `Pay Deposit — ${formatCents(booking.selectedService.deposit_cents)}`
                  : "Confirm Booking"}
              </Button>
            </div>
          )}

        {/* Step 4 — Payment */}
        {step === 4 && booking.clientSecret && booking.selectedService && (
          <div className="space-y-5">
            <h2 className="font-serif text-xl text-text">Secure Payment</h2>
            <Elements
              stripe={stripePromise}
              options={{
                clientSecret: booking.clientSecret,
                appearance: {
                  theme: "night",
                  variables: {
                    colorPrimary: "#e8b97a",
                    colorBackground: "#1e1c19",
                    colorText: "#f0ede8",
                    borderRadius: "12px",
                  },
                },
              }}
            >
              <PaymentForm
                depositCents={booking.selectedService.deposit_cents ?? 0}
                onSuccess={(paymentIntentId) => createBooking(paymentIntentId)}
              />
            </Elements>
          </div>
        )}
      </div>
    </div>
  );
}

function PaymentForm({
  depositCents,
  onSuccess,
}: {
  depositCents: number;
  onSuccess: (paymentIntentId: string) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;

    setLoading(true);
    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
    });

    if (error) {
      toast.error(error.message ?? "Payment failed");
      setLoading(false);
      return;
    }

    if (paymentIntent?.status === "succeeded") {
      onSuccess(paymentIntent.id);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement />
      <Button type="submit" fullWidth size="lg" loading={loading}>
        Pay {formatCents(depositCents)} Deposit
      </Button>
    </form>
  );
}
