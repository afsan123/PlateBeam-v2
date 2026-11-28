-- PlateBeam v2 FK Indexes & Overlapping Policy Cleanup (Performance Advisor Fixes)

-- 1. Add covering indexes for foreign keys added in 004 & 005
CREATE INDEX IF NOT EXISTS idx_pos_terminals_table_number
  ON public.pos_terminals (table_number);

CREATE INDEX IF NOT EXISTS idx_guest_reviews_session_id
  ON public.guest_reviews (session_id);

-- 2. Consolidate overlapping permissive SELECT policies on restaurant_settings & staff_users
DROP POLICY IF EXISTS "public_read_settings" ON public.restaurant_settings;
DROP POLICY IF EXISTS "public_read_staff" ON public.staff_users;
