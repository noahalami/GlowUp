export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          role: string;
          full_name: string | null;
          avatar_url: string | null;
          phone: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          role: string;
          full_name?: string | null;
          avatar_url?: string | null;
          phone?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          role?: string;
          full_name?: string | null;
          avatar_url?: string | null;
          phone?: string | null;
          created_at?: string;
        };
      };
      providers: {
        Row: {
          id: string;
          user_id: string;
          business_name: string;
          bio: string | null;
          service_category: string[];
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
        };
        Insert: {
          id?: string;
          user_id: string;
          business_name: string;
          bio?: string | null;
          service_category?: string[];
          specialties?: string[];
          address?: string | null;
          city?: string | null;
          state?: string | null;
          lat?: number | null;
          lng?: number | null;
          stripe_account_id?: string | null;
          stripe_onboarded?: boolean;
          is_verified?: boolean;
          is_active?: boolean;
          avg_rating?: number;
          total_bookings?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          business_name?: string;
          bio?: string | null;
          service_category?: string[];
          specialties?: string[];
          address?: string | null;
          city?: string | null;
          state?: string | null;
          lat?: number | null;
          lng?: number | null;
          stripe_account_id?: string | null;
          stripe_onboarded?: boolean;
          is_verified?: boolean;
          is_active?: boolean;
          avg_rating?: number;
          total_bookings?: number;
          created_at?: string;
        };
      };
      services: {
        Row: {
          id: string;
          provider_id: string;
          name: string;
          description: string | null;
          price_cents: number;
          deposit_cents: number | null;
          duration_minutes: number;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          provider_id: string;
          name: string;
          description?: string | null;
          price_cents: number;
          deposit_cents?: number | null;
          duration_minutes: number;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          provider_id?: string;
          name?: string;
          description?: string | null;
          price_cents?: number;
          deposit_cents?: number | null;
          duration_minutes?: number;
          is_active?: boolean;
          created_at?: string;
        };
      };
      availability_templates: {
        Row: {
          id: string;
          provider_id: string;
          day_of_week: number;
          start_time: string;
          end_time: string;
        };
        Insert: {
          id?: string;
          provider_id: string;
          day_of_week: number;
          start_time: string;
          end_time: string;
        };
        Update: {
          id?: string;
          provider_id?: string;
          day_of_week?: number;
          start_time?: string;
          end_time?: string;
        };
      };
      blocked_times: {
        Row: {
          id: string;
          provider_id: string;
          start_at: string;
          end_at: string;
          reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          provider_id: string;
          start_at: string;
          end_at: string;
          reason?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          provider_id?: string;
          start_at?: string;
          end_at?: string;
          reason?: string | null;
          created_at?: string;
        };
      };
      bookings: {
        Row: {
          id: string;
          consumer_id: string;
          provider_id: string;
          service_id: string;
          status: string;
          starts_at: string;
          ends_at: string;
          total_cents: number;
          deposit_cents: number;
          stripe_payment_intent_id: string | null;
          stripe_deposit_intent_id: string | null;
          consumer_notes: string | null;
          provider_notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          consumer_id: string;
          provider_id: string;
          service_id: string;
          status?: string;
          starts_at: string;
          ends_at: string;
          total_cents: number;
          deposit_cents?: number;
          stripe_payment_intent_id?: string | null;
          stripe_deposit_intent_id?: string | null;
          consumer_notes?: string | null;
          provider_notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          consumer_id?: string;
          provider_id?: string;
          service_id?: string;
          status?: string;
          starts_at?: string;
          ends_at?: string;
          total_cents?: number;
          deposit_cents?: number;
          stripe_payment_intent_id?: string | null;
          stripe_deposit_intent_id?: string | null;
          consumer_notes?: string | null;
          provider_notes?: string | null;
          created_at?: string;
        };
      };
      portfolio_items: {
        Row: {
          id: string;
          provider_id: string;
          image_url: string;
          caption: string | null;
          service_category: string | null;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          provider_id: string;
          image_url: string;
          caption?: string | null;
          service_category?: string | null;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          provider_id?: string;
          image_url?: string;
          caption?: string | null;
          service_category?: string | null;
          sort_order?: number;
          created_at?: string;
        };
      };
      reviews: {
        Row: {
          id: string;
          booking_id: string;
          consumer_id: string;
          provider_id: string;
          rating: number;
          body: string | null;
          photo_url: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          booking_id: string;
          consumer_id: string;
          provider_id: string;
          rating: number;
          body?: string | null;
          photo_url?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          booking_id?: string;
          consumer_id?: string;
          provider_id?: string;
          rating?: number;
          body?: string | null;
          photo_url?: string | null;
          created_at?: string;
        };
      };
      waitlist: {
        Row: {
          id: string;
          consumer_id: string;
          provider_id: string;
          service_id: string;
          desired_date: string | null;
          notified_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          consumer_id: string;
          provider_id: string;
          service_id: string;
          desired_date?: string | null;
          notified_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          consumer_id?: string;
          provider_id?: string;
          service_id?: string;
          desired_date?: string | null;
          notified_at?: string | null;
          created_at?: string;
        };
      };
      saved_providers: {
        Row: {
          id: string;
          consumer_id: string;
          provider_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          consumer_id: string;
          provider_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          consumer_id?: string;
          provider_id?: string;
          created_at?: string;
        };
      };
    };
    Functions: {
      get_available_slots: {
        Args: {
          p_provider_id: string;
          p_date: string;
          p_service_id: string;
        };
        Returns: {
          slot_start: string;
          slot_end: string;
        }[];
      };
      get_providers_near: {
        Args: {
          p_lat: number;
          p_lng: number;
          p_radius_km?: number;
          p_category?: string | null;
        };
        Returns: {
          id: string;
          user_id: string;
          business_name: string;
          bio: string | null;
          service_category: string[];
          specialties: string[];
          address: string | null;
          city: string | null;
          state: string | null;
          lat: number | null;
          lng: number | null;
          stripe_onboarded: boolean;
          is_verified: boolean;
          avg_rating: number;
          total_bookings: number;
          distance_km: number;
        }[];
      };
    };
  };
}
