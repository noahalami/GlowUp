export type ServiceCategory =
  | "tattoo"
  | "hair"
  | "nails"
  | "massage"
  | "barber"
  | "skincare"
  | "other";

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "no_show";

export type UserRole = "consumer" | "provider";

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  created_at: string;
}

export interface Provider {
  id: string;
  user_id: string;
  business_name: string;
  bio: string | null;
  service_category: ServiceCategory[];
  specialties: string[];
  address: string | null;
  city: string | null;
  state: string | null;
  lat: number | null;
  lng: number | null;
  stripe_account_id: string | null;
  stripe_onboarded: boolean;
  is_verified: boolean;
  is_active: boolean;
  avg_rating: number;
  total_bookings: number;
  created_at: string;
  // Computed fields from RPC
  distance_km?: number;
}

export interface ProviderWithProfile extends Provider {
  profiles?: Profile;
}

export interface Service {
  id: string;
  provider_id: string;
  name: string;
  description: string | null;
  price_cents: number;
  deposit_cents: number | null;
  duration_minutes: number;
  is_active: boolean;
  created_at: string;
}

export interface AvailabilityTemplate {
  id: string;
  provider_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
}

export interface BlockedTime {
  id: string;
  provider_id: string;
  start_at: string;
  end_at: string;
  reason: string | null;
  created_at: string;
}

export interface Booking {
  id: string;
  consumer_id: string;
  provider_id: string;
  service_id: string;
  status: BookingStatus;
  starts_at: string;
  ends_at: string;
  total_cents: number;
  deposit_cents: number;
  stripe_payment_intent_id: string | null;
  stripe_deposit_intent_id: string | null;
  consumer_notes: string | null;
  provider_notes: string | null;
  created_at: string;
  // Joined
  services?: Service;
  providers?: Provider;
  profiles?: Profile;
}

export interface PortfolioItem {
  id: string;
  provider_id: string;
  image_url: string;
  caption: string | null;
  service_category: string | null;
  sort_order: number;
  created_at: string;
}

export interface Review {
  id: string;
  booking_id: string;
  consumer_id: string;
  provider_id: string;
  rating: number;
  body: string | null;
  photo_url: string | null;
  created_at: string;
  // Joined
  profiles?: Profile;
}

export interface WaitlistEntry {
  id: string;
  consumer_id: string;
  provider_id: string;
  service_id: string;
  desired_date: string | null;
  notified_at: string | null;
  created_at: string;
  providers?: Provider;
  services?: Service;
}

export interface SavedProvider {
  id: string;
  consumer_id: string;
  provider_id: string;
  created_at: string;
  providers?: Provider;
}

export interface TimeSlot {
  slot_start: string;
  slot_end: string;
}
