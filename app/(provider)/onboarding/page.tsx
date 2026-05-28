"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Plus, Trash2, MapPin, CheckCircle2, ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/lib/hooks/useUser";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { cn } from "@/lib/utils/cn";

const TOTAL_STEPS = 5;

const SERVICE_CATEGORIES = ["tattoo", "hair", "nails", "massage", "barber", "skincare"] as const;

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const basicInfoSchema = z.object({
  businessName: z.string().min(2, "Business name is required"),
  bio: z.string().max(300, "Max 300 characters"),
  categories: z.array(z.string()).min(1, "Select at least one category"),
  specialties: z.array(z.string()),
});

type BasicInfo = z.infer<typeof basicInfoSchema>;

interface AvailabilityDay {
  enabled: boolean;
  startTime: string;
  endTime: string;
}

interface ServiceForm {
  name: string;
  description: string;
  price: string;
  deposit: string;
  duration: string;
}

export default function OnboardingPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const step = parseInt(searchParams.get("step") ?? "1");
  const supabase = createClient();
  const { user } = useUser();

  // Step 1 data
  const [categories, setCategories] = useState<string[]>([]);
  const [specialties, setSpecialties] = useState<string[]>([]);
  const [specialtyInput, setSpecialtyInput] = useState("");

  // Step 2 data
  const [address, setAddress] = useState("");
  const [addressSuggestions, setAddressSuggestions] = useState<{ place_name: string; center: [number, number] }[]>([]);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [city, setCity] = useState("");
  const [state, setState] = useState("");

  // Step 3 data
  const [services, setServices] = useState<ServiceForm[]>([
    { name: "", description: "", price: "", deposit: "", duration: "" },
  ]);

  // Step 4 data
  const [availability, setAvailability] = useState<AvailabilityDay[]>(
    DAYS.map((_, i) => ({
      enabled: i >= 1 && i <= 5, // Mon-Fri
      startTime: "09:00",
      endTime: "18:00",
    }))
  );

  // Step 5 data
  const [stripeLoading, setStripeLoading] = useState(false);
  const [stripeConnected, setStripeConnected] = useState(false);

  const [providerId, setProviderId] = useState<string | null>(null);

  const { register: reg1, handleSubmit: sub1, watch: w1, formState: { errors: e1 } } = useForm<BasicInfo>({
    resolver: zodResolver(basicInfoSchema),
    defaultValues: { businessName: "", bio: "", categories: [], specialties: [] },
  });

  const bioValue = w1("bio");

  function setStep(s: number) {
    const url = new URL(window.location.href);
    url.searchParams.set("step", s.toString());
    router.push(url.toString());
  }

  // Handle Stripe return
  useEffect(() => {
    if (searchParams.get("stripe") === "success") {
      setStripeConnected(true);
      // Update stripe_onboarded in DB
      if (providerId && user) {
        supabase
          .from("providers")
          .update({ stripe_onboarded: true })
          .eq("id", providerId)
          .then(() => {
            toast.success("Bank account connected!");
          });
      }
    }
  }, [searchParams, providerId, user, supabase]);

  async function submitBasicInfo(data: BasicInfo) {
    if (!user) return;
    if (categories.length === 0) {
      toast.error("Select at least one service category");
      return;
    }

    const { data: provider, error } = await supabase
      .from("providers")
      .upsert(
        {
          user_id: user.id,
          business_name: data.businessName,
          bio: data.bio,
          service_category: categories,
          specialties: specialties,
        },
        { onConflict: "user_id" }
      )
      .select()
      .single();

    if (error) {
      toast.error(error.message);
      return;
    }

    setProviderId(provider.id);
    setStep(2);
  }

  async function submitLocation() {
    if (!coords || !providerId) {
      toast.error("Select an address first");
      return;
    }

    const { error } = await supabase
      .from("providers")
      .update({ address, city, state, lat: coords.lat, lng: coords.lng })
      .eq("id", providerId);

    if (error) {
      toast.error(error.message);
      return;
    }
    setStep(3);
  }

  async function submitServices() {
    if (!providerId) return;

    const valid = services.filter((s) => s.name && s.price && s.duration);
    if (valid.length === 0) {
      toast.error("Add at least one service");
      return;
    }

    const inserts = valid.map((s) => ({
      provider_id: providerId,
      name: s.name,
      description: s.description || null,
      price_cents: Math.round(parseFloat(s.price) * 100),
      deposit_cents: s.deposit ? Math.round(parseFloat(s.deposit) * 100) : null,
      duration_minutes: parseInt(s.duration),
    }));

    const { error } = await supabase.from("services").insert(inserts);
    if (error) {
      toast.error(error.message);
      return;
    }
    setStep(4);
  }

  async function submitAvailability() {
    if (!providerId) return;

    // Delete existing templates
    await supabase.from("availability_templates").delete().eq("provider_id", providerId);

    const templates = availability
      .map((day, i) => ({ ...day, dayOfWeek: i }))
      .filter((d) => d.enabled)
      .map((d) => ({
        provider_id: providerId,
        day_of_week: d.dayOfWeek,
        start_time: d.startTime,
        end_time: d.endTime,
      }));

    if (templates.length > 0) {
      const { error } = await supabase.from("availability_templates").insert(templates);
      if (error) {
        toast.error(error.message);
        return;
      }
    }
    setStep(5);
  }

  async function connectStripe() {
    setStripeLoading(true);
    const res = await fetch("/api/stripe/connect", { method: "POST" });
    const data = await res.json();
    if (data.error) {
      toast.error(data.error);
      setStripeLoading(false);
      return;
    }
    window.location.href = data.url;
  }

  async function fetchAddressSuggestions(query: string) {
    if (query.length < 3) {
      setAddressSuggestions([]);
      return;
    }
    const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
    if (!token) return;

    const res = await fetch(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?types=address,place&access_token=${token}&limit=5`
    );
    const data = await res.json();
    setAddressSuggestions(data.features ?? []);
  }

  function selectAddress(feature: { place_name: string; center: [number, number] }) {
    setAddress(feature.place_name);
    setCoords({ lat: feature.center[1], lng: feature.center[0] });

    // Parse city and state
    const parts = feature.place_name.split(",");
    if (parts.length >= 2) setCity(parts[parts.length - 3]?.trim() ?? "");
    if (parts.length >= 1) setState(parts[parts.length - 2]?.trim() ?? "");
    setAddressSuggestions([]);
  }

  async function useCurrentLocation() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude: lat, longitude: lng } = pos.coords;
      setCoords({ lat, lng });

      const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
      if (token) {
        const res = await fetch(
          `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?types=address&access_token=${token}&limit=1`
        );
        const data = await res.json();
        const feature = data.features?.[0];
        if (feature) {
          setAddress(feature.place_name);
          const parts = feature.place_name.split(",");
          if (parts.length >= 2) setCity(parts[parts.length - 3]?.trim() ?? "");
          if (parts.length >= 1) setState(parts[parts.length - 2]?.trim() ?? "");
        }
      }
    });
  }

  return (
    <div className="min-h-screen bg-bg">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-bg/90 backdrop-blur-md border-b border-[rgba(255,255,255,0.06)] px-4 py-4 space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="font-serif text-xl text-accent">GlowUp</h1>
          <span className="text-xs text-muted">Step {step} of {TOTAL_STEPS}</span>
        </div>
        <ProgressBar steps={TOTAL_STEPS} current={step} />
      </header>

      <div className="p-4 pb-12 max-w-lg mx-auto">

        {/* ── Step 1: Basic Info ── */}
        {step === 1 && (
          <form onSubmit={sub1(submitBasicInfo)} className="space-y-5">
            <div>
              <h2 className="font-serif text-2xl text-text">Set Up Your Profile</h2>
              <p className="text-muted text-sm mt-1">Tell clients about your business</p>
            </div>

            <Input
              label="Business Name"
              placeholder="e.g. Ink by Sofia"
              error={e1.businessName?.message}
              {...reg1("businessName")}
            />

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-text/80">Bio</label>
                <span className="text-xs text-muted">{bioValue?.length ?? 0}/300</span>
              </div>
              <textarea
                placeholder="Tell clients what makes you unique..."
                rows={3}
                maxLength={300}
                className="w-full bg-bg3 text-text border border-[rgba(255,255,255,0.08)] rounded-xl px-4 py-3 text-sm placeholder:text-muted focus:outline-none focus:border-accent resize-none transition-colors"
                {...reg1("bio")}
              />
              {e1.bio && <p className="text-xs text-red-400">{e1.bio.message}</p>}
            </div>

            {/* Service categories */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-text/80">Service Categories</label>
              <div className="flex flex-wrap gap-2">
                {SERVICE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() =>
                      setCategories((prev) =>
                        prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
                      )
                    }
                    className={cn(
                      "px-4 py-2 rounded-full text-sm border capitalize transition-all",
                      categories.includes(cat)
                        ? "border-accent bg-accent/10 text-accent"
                        : "border-[rgba(255,255,255,0.08)] bg-bg3 text-muted hover:border-accent/40"
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Specialties tag input */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-text/80">
                Specialties <span className="text-muted">(press Enter to add)</span>
              </label>
              <div className="flex flex-wrap gap-2 p-3 bg-bg3 rounded-xl border border-[rgba(255,255,255,0.08)] min-h-12">
                {specialties.map((tag) => (
                  <span
                    key={tag}
                    className="flex items-center gap-1 px-2.5 py-1 bg-accent/10 border border-accent/20 rounded-full text-xs text-accent"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => setSpecialties((s) => s.filter((t) => t !== tag))}
                    >
                      ×
                    </button>
                  </span>
                ))}
                <input
                  value={specialtyInput}
                  onChange={(e) => setSpecialtyInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const val = specialtyInput.trim();
                      if (val && !specialties.includes(val)) {
                        setSpecialties((s) => [...s, val]);
                      }
                      setSpecialtyInput("");
                    }
                  }}
                  placeholder="e.g. fine line, balayage..."
                  className="flex-1 bg-transparent text-sm text-text placeholder:text-muted outline-none min-w-24"
                />
              </div>
            </div>

            <Button type="submit" fullWidth size="lg">
              Continue
            </Button>
          </form>
        )}

        {/* ── Step 2: Location ── */}
        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-serif text-2xl text-text">Your Location</h2>
              <p className="text-muted text-sm mt-1">Help clients find you nearby</p>
            </div>

            <div className="space-y-2 relative">
              <label className="text-sm font-medium text-text/80">Business Address</label>
              <input
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  fetchAddressSuggestions(e.target.value);
                }}
                placeholder="123 Main St, City, State"
                className="w-full bg-bg3 text-text border border-[rgba(255,255,255,0.08)] rounded-xl px-4 py-2.5 text-sm placeholder:text-muted focus:outline-none focus:border-accent transition-colors"
              />

              {addressSuggestions.length > 0 && (
                <div className="absolute top-full left-0 right-0 z-10 mt-1 bg-card border border-[rgba(255,255,255,0.08)] rounded-xl overflow-hidden shadow-lg">
                  {addressSuggestions.map((s, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => selectAddress(s)}
                      className="w-full text-left px-4 py-2.5 text-sm text-text hover:bg-bg3 transition-colors border-b border-[rgba(255,255,255,0.04)] last:border-0"
                    >
                      {s.place_name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={useCurrentLocation}
              className="flex items-center gap-2 text-sm text-teal hover:text-teal/80 transition-colors"
            >
              <MapPin size={14} />
              Use my current location
            </button>

            {/* Map preview placeholder */}
            {coords && (
              <div className="h-40 bg-bg3 rounded-2xl border border-[rgba(255,255,255,0.08)] flex items-center justify-center">
                <div className="text-center text-muted text-sm space-y-1">
                  <MapPin size={24} className="mx-auto text-accent" />
                  <p>
                    {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                  </p>
                  {city && <p className="text-xs">{city}</p>}
                </div>
              </div>
            )}

            <Button fullWidth size="lg" onClick={submitLocation}>
              Continue
            </Button>
          </div>
        )}

        {/* ── Step 3: Services ── */}
        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-serif text-2xl text-text">Your Services</h2>
              <p className="text-muted text-sm mt-1">Add the services you offer</p>
            </div>

            {services.map((svc, i) => (
              <div
                key={i}
                className="p-4 bg-card border border-[rgba(255,255,255,0.08)] rounded-2xl space-y-3"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-text">Service {i + 1}</p>
                  {services.length > 1 && (
                    <button
                      onClick={() => setServices((s) => s.filter((_, idx) => idx !== i))}
                      className="text-muted hover:text-red-400 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>

                <Input
                  label="Service Name"
                  placeholder="e.g. Full Sleeve Tattoo Consultation"
                  value={svc.name}
                  onChange={(e) => {
                    const copy = [...services];
                    copy[i] = { ...copy[i], name: e.target.value };
                    setServices(copy);
                  }}
                />

                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-text/80">Description</label>
                  <textarea
                    placeholder="Brief description..."
                    rows={2}
                    value={svc.description}
                    onChange={(e) => {
                      const copy = [...services];
                      copy[i] = { ...copy[i], description: e.target.value };
                      setServices(copy);
                    }}
                    className="w-full bg-bg3 text-text border border-[rgba(255,255,255,0.08)] rounded-xl px-4 py-2.5 text-sm placeholder:text-muted focus:outline-none focus:border-accent resize-none transition-colors"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <Input
                    label="Price ($)"
                    type="number"
                    placeholder="150"
                    value={svc.price}
                    onChange={(e) => {
                      const copy = [...services];
                      copy[i] = { ...copy[i], price: e.target.value };
                      setServices(copy);
                    }}
                  />
                  <Input
                    label="Deposit ($)"
                    type="number"
                    placeholder="50"
                    value={svc.deposit}
                    onChange={(e) => {
                      const copy = [...services];
                      copy[i] = { ...copy[i], deposit: e.target.value };
                      setServices(copy);
                    }}
                  />
                  <Input
                    label="Duration (min)"
                    type="number"
                    placeholder="60"
                    value={svc.duration}
                    onChange={(e) => {
                      const copy = [...services];
                      copy[i] = { ...copy[i], duration: e.target.value };
                      setServices(copy);
                    }}
                  />
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                setServices((s) => [
                  ...s,
                  { name: "", description: "", price: "", deposit: "", duration: "" },
                ])
              }
              className="flex items-center gap-2 text-sm text-accent hover:text-accent/80 transition-colors"
            >
              <Plus size={14} />
              Add another service
            </button>

            <Button fullWidth size="lg" onClick={submitServices}>
              Continue
            </Button>
          </div>
        )}

        {/* ── Step 4: Availability ── */}
        {step === 4 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-serif text-2xl text-text">Your Schedule</h2>
              <p className="text-muted text-sm mt-1">Set your weekly availability</p>
            </div>

            <div className="space-y-2">
              {DAYS.map((day, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 p-3 bg-card border border-[rgba(255,255,255,0.08)] rounded-xl"
                >
                  {/* Toggle */}
                  <button
                    type="button"
                    onClick={() => {
                      const copy = [...availability];
                      copy[i] = { ...copy[i], enabled: !copy[i].enabled };
                      setAvailability(copy);
                    }}
                    className={cn(
                      "w-10 h-5 rounded-full transition-colors flex-shrink-0",
                      availability[i].enabled ? "bg-accent" : "bg-bg3"
                    )}
                  >
                    <div
                      className={cn(
                        "w-4 h-4 rounded-full bg-white shadow transition-transform mx-0.5",
                        availability[i].enabled ? "translate-x-5" : "translate-x-0"
                      )}
                    />
                  </button>

                  <span
                    className={cn(
                      "w-8 text-sm font-medium",
                      availability[i].enabled ? "text-text" : "text-muted"
                    )}
                  >
                    {day}
                  </span>

                  {availability[i].enabled && (
                    <div className="flex items-center gap-2 flex-1">
                      <input
                        type="time"
                        value={availability[i].startTime}
                        onChange={(e) => {
                          const copy = [...availability];
                          copy[i] = { ...copy[i], startTime: e.target.value };
                          setAvailability(copy);
                        }}
                        className="flex-1 bg-bg3 text-text border border-[rgba(255,255,255,0.08)] rounded-lg px-2 py-1 text-xs focus:outline-none focus:border-accent"
                      />
                      <span className="text-muted text-xs">to</span>
                      <input
                        type="time"
                        value={availability[i].endTime}
                        onChange={(e) => {
                          const copy = [...availability];
                          copy[i] = { ...copy[i], endTime: e.target.value };
                          setAvailability(copy);
                        }}
                        className="flex-1 bg-bg3 text-text border border-[rgba(255,255,255,0.08)] rounded-lg px-2 py-1 text-xs focus:outline-none focus:border-accent"
                      />
                    </div>
                  )}

                  {!availability[i].enabled && (
                    <span className="text-muted text-xs ml-2">Closed</span>
                  )}
                </div>
              ))}
            </div>

            <Button fullWidth size="lg" onClick={submitAvailability}>
              Continue
            </Button>
          </div>
        )}

        {/* ── Step 5: Stripe Connect ── */}
        {step === 5 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-serif text-2xl text-text">Get Paid</h2>
              <p className="text-muted text-sm mt-1">
                Connect your bank account to receive payouts directly
              </p>
            </div>

            <div className="p-4 bg-card border border-[rgba(255,255,255,0.08)] rounded-2xl space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-accent/10 flex items-center justify-center">
                  💳
                </div>
                <div>
                  <p className="text-sm font-medium text-text">Stripe Payments</p>
                  <p className="text-xs text-muted">Secure, instant payouts</p>
                </div>
              </div>
              <ul className="space-y-1.5 text-xs text-muted">
                <li>✓ Deposits go directly to your bank account</li>
                <li>✓ GlowUp takes a 10% platform fee</li>
                <li>✓ Payouts processed within 2 business days</li>
                <li>✓ Powered by Stripe — trusted by millions</li>
              </ul>
            </div>

            {stripeConnected ? (
              <div className="flex flex-col items-center gap-4 py-4">
                <CheckCircle2 size={48} className="text-teal" />
                <div className="text-center">
                  <p className="font-medium text-text">Bank account connected!</p>
                  <p className="text-xs text-muted mt-1">You&apos;re ready to accept bookings</p>
                </div>
                <Button
                  fullWidth
                  size="lg"
                  onClick={() => router.push("/provider/dashboard")}
                >
                  Go to Dashboard
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <Button
                  fullWidth
                  size="lg"
                  loading={stripeLoading}
                  onClick={connectStripe}
                >
                  <ExternalLink size={16} />
                  Connect Bank with Stripe
                </Button>
                <button
                  type="button"
                  onClick={() => router.push("/provider/dashboard")}
                  className="w-full text-center text-sm text-muted hover:text-text transition-colors py-2"
                >
                  Skip for now
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
