-- PlateBeam v2 Guest Console Enhancements Migration (Additive / Zero-Drop)

-- 1. Menu Dietary, Spice & Promo Pricing Columns
ALTER TABLE public.menu_items
  ADD COLUMN IF NOT EXISTS is_veg boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS spice_level text NOT NULL DEFAULT 'mild' CHECK (spice_level IN ('mild', 'medium', 'hot')),
  ADD COLUMN IF NOT EXISTS promo_price_bdt int;

-- 2. Restaurant Guest Wi-Fi & Google Review URL Settings
ALTER TABLE public.restaurant_settings
  ADD COLUMN IF NOT EXISTS wifi_ssid text DEFAULT 'Saffron_Guest',
  ADD COLUMN IF NOT EXISTS wifi_password text DEFAULT 'platebeam2026',
  ADD COLUMN IF NOT EXISTS google_review_url text;

-- 3. Post-Meal Guest Reviews & Service Recovery Queue
CREATE TABLE IF NOT EXISTS public.guest_reviews (
  id uuid PRIMARY KEY,
  table_number int NOT NULL REFERENCES public.dining_tables(table_number) ON DELETE CASCADE,
  session_id uuid REFERENCES public.table_sessions(id) ON DELETE SET NULL,
  rating int NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text,
  routed_to text NOT NULL DEFAULT 'google_reviews' CHECK (routed_to IN ('google_reviews', 'manager_recovery')),
  resolved boolean NOT NULL DEFAULT true,
  idempotency_key text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_guest_reviews_table_created
  ON public.guest_reviews (table_number, created_at DESC);

-- 4. RLS for guest_reviews (matching PlateBeam v2 public anon/authenticated pattern)
ALTER TABLE public.guest_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_rw_guest_reviews" ON public.guest_reviews;
CREATE POLICY "public_rw_guest_reviews"
  ON public.guest_reviews
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- 5. Replica Identity & Realtime Publication
ALTER TABLE public.guest_reviews REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'guest_reviews'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.guest_reviews;
  END IF;
END $$;
