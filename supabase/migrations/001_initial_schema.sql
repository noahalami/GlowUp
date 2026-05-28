-- ============================================================
-- GlowUp — Initial Schema Migration
-- ============================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm"; -- for full-text search

-- ============================================================
-- PROFILES (extends auth.users)
-- ============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id          uuid REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  role        text NOT NULL CHECK (role IN ('consumer', 'provider')),
  full_name   text,
  avatar_url  text,
  phone       text,
  created_at  timestamptz DEFAULT now()
);

-- ============================================================
-- PROVIDERS
-- ============================================================
CREATE TABLE IF NOT EXISTS providers (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid REFERENCES profiles(id) ON DELETE CASCADE UNIQUE NOT NULL,
  business_name       text NOT NULL,
  bio                 text,
  service_category    text[] DEFAULT '{}',
  specialties         text[] DEFAULT '{}',
  address             text,
  city                text,
  state               text,
  lat                 float8,
  lng                 float8,
  stripe_account_id   text,
  stripe_onboarded    boolean DEFAULT false,
  is_verified         boolean DEFAULT false,
  is_active           boolean DEFAULT true,
  avg_rating          float4 DEFAULT 0,
  total_bookings      int DEFAULT 0,
  created_at          timestamptz DEFAULT now()
);

-- Full-text search index on providers
CREATE INDEX IF NOT EXISTS providers_search_idx
  ON providers USING gin (
    to_tsvector('english', coalesce(business_name, '') || ' ' || coalesce(array_to_string(specialties, ' '), ''))
  );

-- ============================================================
-- SERVICES
-- ============================================================
CREATE TABLE IF NOT EXISTS services (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id      uuid REFERENCES providers(id) ON DELETE CASCADE NOT NULL,
  name             text NOT NULL,
  description      text,
  price_cents      int NOT NULL CHECK (price_cents > 0),
  deposit_cents    int,
  duration_minutes int NOT NULL CHECK (duration_minutes > 0),
  is_active        boolean DEFAULT true,
  created_at       timestamptz DEFAULT now()
);

-- ============================================================
-- AVAILABILITY TEMPLATES
-- ============================================================
CREATE TABLE IF NOT EXISTS availability_templates (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id  uuid REFERENCES providers(id) ON DELETE CASCADE NOT NULL,
  day_of_week  int NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time   time NOT NULL,
  end_time     time NOT NULL,
  UNIQUE (provider_id, day_of_week)
);

-- ============================================================
-- BLOCKED TIMES
-- ============================================================
CREATE TABLE IF NOT EXISTS blocked_times (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id  uuid REFERENCES providers(id) ON DELETE CASCADE NOT NULL,
  start_at     timestamptz NOT NULL,
  end_at       timestamptz NOT NULL,
  reason       text,
  created_at   timestamptz DEFAULT now()
);

-- ============================================================
-- BOOKINGS
-- ============================================================
CREATE TABLE IF NOT EXISTS bookings (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consumer_id               uuid REFERENCES profiles(id),
  provider_id               uuid REFERENCES providers(id),
  service_id                uuid REFERENCES services(id),
  status                    text NOT NULL DEFAULT 'pending'
                              CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled', 'no_show')),
  starts_at                 timestamptz NOT NULL,
  ends_at                   timestamptz NOT NULL,
  total_cents               int NOT NULL,
  deposit_cents             int DEFAULT 0,
  stripe_payment_intent_id  text,
  stripe_deposit_intent_id  text,
  consumer_notes            text,
  provider_notes            text,
  created_at                timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS bookings_provider_date_idx ON bookings (provider_id, starts_at);
CREATE INDEX IF NOT EXISTS bookings_consumer_idx ON bookings (consumer_id);

-- ============================================================
-- PORTFOLIO ITEMS
-- ============================================================
CREATE TABLE IF NOT EXISTS portfolio_items (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id      uuid REFERENCES providers(id) ON DELETE CASCADE NOT NULL,
  image_url        text NOT NULL,
  caption          text,
  service_category text,
  sort_order       int DEFAULT 0,
  created_at       timestamptz DEFAULT now()
);

-- ============================================================
-- REVIEWS
-- ============================================================
CREATE TABLE IF NOT EXISTS reviews (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id   uuid REFERENCES bookings(id) UNIQUE NOT NULL,
  consumer_id  uuid REFERENCES profiles(id),
  provider_id  uuid REFERENCES providers(id),
  rating       int NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body         text,
  photo_url    text,
  created_at   timestamptz DEFAULT now()
);

-- ============================================================
-- WAITLIST
-- ============================================================
CREATE TABLE IF NOT EXISTS waitlist (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consumer_id   uuid REFERENCES profiles(id),
  provider_id   uuid REFERENCES providers(id),
  service_id    uuid REFERENCES services(id),
  desired_date  date,
  notified_at   timestamptz,
  created_at    timestamptz DEFAULT now()
);

-- ============================================================
-- SAVED PROVIDERS
-- ============================================================
CREATE TABLE IF NOT EXISTS saved_providers (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consumer_id  uuid REFERENCES profiles(id),
  provider_id  uuid REFERENCES providers(id),
  created_at   timestamptz DEFAULT now(),
  UNIQUE (consumer_id, provider_id)
);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE availability_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocked_times ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE portfolio_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE waitlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_providers ENABLE ROW LEVEL SECURITY;

-- ---- PROFILES ----
CREATE POLICY "profiles_select_own" ON profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "profiles_update_own" ON profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "profiles_insert_own" ON profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- ---- PROVIDERS ----
CREATE POLICY "providers_select_active" ON providers
  FOR SELECT USING (is_active = true OR user_id = auth.uid());

CREATE POLICY "providers_insert_own" ON providers
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
  );

CREATE POLICY "providers_update_own" ON providers
  FOR UPDATE USING (user_id = auth.uid());

-- ---- SERVICES ----
CREATE POLICY "services_select_active" ON services
  FOR SELECT USING (
    is_active = true
    OR provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid())
  );

CREATE POLICY "services_insert_own" ON services
  FOR INSERT WITH CHECK (
    provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid())
  );

CREATE POLICY "services_update_own" ON services
  FOR UPDATE USING (
    provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid())
  );

CREATE POLICY "services_delete_own" ON services
  FOR DELETE USING (
    provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid())
  );

-- ---- AVAILABILITY TEMPLATES ----
CREATE POLICY "availability_select_all" ON availability_templates
  FOR SELECT USING (true);

CREATE POLICY "availability_insert_own" ON availability_templates
  FOR INSERT WITH CHECK (
    provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid())
  );

CREATE POLICY "availability_update_own" ON availability_templates
  FOR UPDATE USING (
    provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid())
  );

CREATE POLICY "availability_delete_own" ON availability_templates
  FOR DELETE USING (
    provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid())
  );

-- ---- BLOCKED TIMES ----
CREATE POLICY "blocked_times_own" ON blocked_times
  FOR ALL USING (
    provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid())
  );

-- ---- BOOKINGS ----
CREATE POLICY "bookings_consumer_select" ON bookings
  FOR SELECT USING (consumer_id = auth.uid());

CREATE POLICY "bookings_provider_select" ON bookings
  FOR SELECT USING (
    provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid())
  );

CREATE POLICY "bookings_consumer_insert" ON bookings
  FOR INSERT WITH CHECK (consumer_id = auth.uid());

CREATE POLICY "bookings_provider_update" ON bookings
  FOR UPDATE USING (
    provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid())
    OR consumer_id = auth.uid()
  );

-- ---- PORTFOLIO ITEMS ----
CREATE POLICY "portfolio_select_all" ON portfolio_items
  FOR SELECT USING (true);

CREATE POLICY "portfolio_insert_own" ON portfolio_items
  FOR INSERT WITH CHECK (
    provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid())
  );

CREATE POLICY "portfolio_update_own" ON portfolio_items
  FOR UPDATE USING (
    provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid())
  );

CREATE POLICY "portfolio_delete_own" ON portfolio_items
  FOR DELETE USING (
    provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid())
  );

-- ---- REVIEWS ----
CREATE POLICY "reviews_select_all" ON reviews
  FOR SELECT USING (true);

CREATE POLICY "reviews_insert_booking_participant" ON reviews
  FOR INSERT WITH CHECK (
    consumer_id = auth.uid()
    AND booking_id IN (
      SELECT id FROM bookings
      WHERE consumer_id = auth.uid() AND status = 'completed'
    )
  );

-- ---- WAITLIST ----
CREATE POLICY "waitlist_own" ON waitlist
  FOR ALL USING (consumer_id = auth.uid());

-- ---- SAVED PROVIDERS ----
CREATE POLICY "saved_providers_own" ON saved_providers
  FOR ALL USING (consumer_id = auth.uid());

-- ============================================================
-- POSTGRES FUNCTIONS
-- ============================================================

-- 1. get_available_slots(provider_id, date, service_id)
CREATE OR REPLACE FUNCTION get_available_slots(
  p_provider_id   uuid,
  p_date          date,
  p_service_id    uuid
)
RETURNS TABLE (slot_start timestamptz, slot_end timestamptz)
LANGUAGE plpgsql
AS $$
DECLARE
  v_day_of_week      int;
  v_start_time       time;
  v_end_time         time;
  v_duration_minutes int;
  v_slot_start       timestamptz;
  v_slot_end         timestamptz;
BEGIN
  -- Get day of week (0=Sunday)
  v_day_of_week := EXTRACT(DOW FROM p_date::timestamp);

  -- Get availability template for this day
  SELECT at.start_time, at.end_time
    INTO v_start_time, v_end_time
    FROM availability_templates at
   WHERE at.provider_id = p_provider_id
     AND at.day_of_week = v_day_of_week
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN; -- No availability this day
  END IF;

  -- Get service duration
  SELECT s.duration_minutes
    INTO v_duration_minutes
    FROM services s
   WHERE s.id = p_service_id
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Generate slots
  v_slot_start := (p_date::text || ' ' || v_start_time::text)::timestamptz;

  WHILE v_slot_start + (v_duration_minutes || ' minutes')::interval
      <= (p_date::text || ' ' || v_end_time::text)::timestamptz
  LOOP
    v_slot_end := v_slot_start + (v_duration_minutes || ' minutes')::interval;

    -- Skip if overlaps with an existing confirmed/pending booking
    IF NOT EXISTS (
      SELECT 1 FROM bookings b
       WHERE b.provider_id = p_provider_id
         AND b.status IN ('pending', 'confirmed')
         AND b.starts_at < v_slot_end
         AND b.ends_at   > v_slot_start
    )
    -- Skip if overlaps with a blocked time
    AND NOT EXISTS (
      SELECT 1 FROM blocked_times bt
       WHERE bt.provider_id = p_provider_id
         AND bt.start_at < v_slot_end
         AND bt.end_at   > v_slot_start
    )
    -- Skip slots in the past
    AND v_slot_start > now()
    THEN
      slot_start := v_slot_start;
      slot_end   := v_slot_end;
      RETURN NEXT;
    END IF;

    v_slot_start := v_slot_start + (v_duration_minutes || ' minutes')::interval;
  END LOOP;
END;
$$;

-- 2. get_providers_near(lat, lng, radius_km, category)
CREATE OR REPLACE FUNCTION get_providers_near(
  p_lat       float8,
  p_lng       float8,
  p_radius_km float8 DEFAULT 25,
  p_category  text   DEFAULT NULL
)
RETURNS TABLE (
  id               uuid,
  user_id          uuid,
  business_name    text,
  bio              text,
  service_category text[],
  specialties      text[],
  address          text,
  city             text,
  state            text,
  lat              float8,
  lng              float8,
  stripe_onboarded boolean,
  is_verified      boolean,
  avg_rating       float4,
  total_bookings   int,
  distance_km      float8
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    p.id,
    p.user_id,
    p.business_name,
    p.bio,
    p.service_category,
    p.specialties,
    p.address,
    p.city,
    p.state,
    p.lat,
    p.lng,
    p.stripe_onboarded,
    p.is_verified,
    p.avg_rating,
    p.total_bookings,
    -- Haversine formula (result in km)
    6371.0 * 2 * ASIN(
      SQRT(
        POWER(SIN(RADIANS((p.lat - p_lat) / 2)), 2) +
        COS(RADIANS(p_lat)) * COS(RADIANS(p.lat)) *
        POWER(SIN(RADIANS((p.lng - p_lng) / 2)), 2)
      )
    ) AS distance_km
  FROM providers p
  WHERE
    p.is_active = true
    AND p.lat IS NOT NULL
    AND p.lng IS NOT NULL
    AND (p_category IS NULL OR p_category = ANY(p.service_category))
    AND 6371.0 * 2 * ASIN(
      SQRT(
        POWER(SIN(RADIANS((p.lat - p_lat) / 2)), 2) +
        COS(RADIANS(p_lat)) * COS(RADIANS(p.lat)) *
        POWER(SIN(RADIANS((p.lng - p_lng) / 2)), 2)
      )
    ) <= p_radius_km
  ORDER BY p.avg_rating DESC;
END;
$$;

-- 3. update_provider_rating() trigger function
CREATE OR REPLACE FUNCTION update_provider_rating()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE providers
       SET avg_rating = COALESCE((
             SELECT AVG(rating)::float4
               FROM reviews
              WHERE provider_id = OLD.provider_id
           ), 0)
     WHERE id = OLD.provider_id;
    RETURN OLD;
  ELSE
    UPDATE providers
       SET avg_rating = COALESCE((
             SELECT AVG(rating)::float4
               FROM reviews
              WHERE provider_id = NEW.provider_id
           ), 0)
     WHERE id = NEW.provider_id;
    RETURN NEW;
  END IF;
END;
$$;

CREATE TRIGGER trg_update_provider_rating
  AFTER INSERT OR DELETE ON reviews
  FOR EACH ROW EXECUTE FUNCTION update_provider_rating();

-- Trigger to increment total_bookings on confirmed bookings
CREATE OR REPLACE FUNCTION increment_provider_booking_count()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status = 'confirmed' AND (OLD IS NULL OR OLD.status != 'confirmed') THEN
    UPDATE providers SET total_bookings = total_bookings + 1 WHERE id = NEW.provider_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_increment_booking_count
  AFTER INSERT OR UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION increment_provider_booking_count();

-- Handle new user signup → insert profile
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO profiles (id, full_name, avatar_url, role)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url',
    COALESCE(NEW.raw_user_meta_data->>'role', 'consumer')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_handle_new_user
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
