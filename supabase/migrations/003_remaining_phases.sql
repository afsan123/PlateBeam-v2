-- PlateBeam v2 Remaining Phases Migration (Additive / Zero-Drop)

-- 1. Collaborative Group Cart Items
CREATE TABLE IF NOT EXISTS public.group_cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  table_number int NOT NULL REFERENCES public.dining_tables(table_number) ON DELETE CASCADE,
  session_id uuid REFERENCES public.table_sessions(id) ON DELETE CASCADE,
  menu_item_id text NOT NULL REFERENCES public.menu_items(id) ON DELETE CASCADE,
  seat_number int NOT NULL DEFAULT 1,
  guest_name text NOT NULL DEFAULT 'Guest',
  quantity int NOT NULL CHECK (quantity > 0),
  selected_modifiers jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text,
  allergens text[] NOT NULL DEFAULT '{}'::text[],
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_group_cart_table ON public.group_cart_items(table_number);
CREATE INDEX IF NOT EXISTS idx_group_cart_session ON public.group_cart_items(session_id);
CREATE INDEX IF NOT EXISTS idx_group_cart_menu_item ON public.group_cart_items(menu_item_id);

-- 2. Daypart Schedules
CREATE TABLE IF NOT EXISTS public.daypart_schedules (
  id text PRIMARY KEY,
  name text NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  days_of_week int[] NOT NULL DEFAULT '{0,1,2,3,4,5,6}'::int[],
  grace_window_minutes int NOT NULL DEFAULT 15,
  active boolean NOT NULL DEFAULT true
);

-- 3. Offline Store-and-Forward (SnF) Sync Packets
CREATE TABLE IF NOT EXISTS public.offline_sync_packets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key text UNIQUE NOT NULL,
  terminal_id text NOT NULL,
  entity_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'applied',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Additive Columns on Existing Tables
ALTER TABLE public.menu_items
  ADD COLUMN IF NOT EXISTS dayparts text[] NOT NULL DEFAULT '{}'::text[];

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS item_allocations jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS idempotency_key text;

ALTER TABLE public.restaurant_settings
  ADD COLUMN IF NOT EXISTS snf_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS snf_max_txn_bdt int NOT NULL DEFAULT 15000,
  ADD COLUMN IF NOT EXISTS allow_manual_key_in boolean NOT NULL DEFAULT false;

ALTER TABLE public.table_sessions ADD COLUMN IF NOT EXISTS idempotency_key text;
ALTER TABLE public.waiter_calls ADD COLUMN IF NOT EXISTS idempotency_key text;
ALTER TABLE public.cash_drawer_sessions ADD COLUMN IF NOT EXISTS idempotency_key text;
ALTER TABLE public.cash_movements ADD COLUMN IF NOT EXISTS idempotency_key text;
ALTER TABLE public.z_reports ADD COLUMN IF NOT EXISTS idempotency_key text;
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS idempotency_key text;

-- 5. Unique Idempotency Indexes (Partial so legacy NULLs remain valid)
CREATE UNIQUE INDEX IF NOT EXISTS uidx_orders_idempotency ON public.orders(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uidx_payments_idempotency ON public.payments(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uidx_sessions_idempotency ON public.table_sessions(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uidx_calls_idempotency ON public.waiter_calls(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uidx_drawers_idempotency ON public.cash_drawer_sessions(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uidx_movements_idempotency ON public.cash_movements(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uidx_zreports_idempotency ON public.z_reports(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uidx_audit_idempotency ON public.audit_logs(idempotency_key) WHERE idempotency_key IS NOT NULL;

-- 6. RLS for New Tables (matching PlateBeam v2 public anon/authenticated pattern)
ALTER TABLE public.group_cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daypart_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offline_sync_packets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public_rw_group_cart" ON public.group_cart_items FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "public_rw_dayparts" ON public.daypart_schedules FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "public_rw_snf_packets" ON public.offline_sync_packets FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 7. Replica Identity & Realtime Publication
ALTER TABLE public.dining_tables REPLICA IDENTITY FULL;
ALTER TABLE public.orders REPLICA IDENTITY FULL;
ALTER TABLE public.order_items REPLICA IDENTITY FULL;
ALTER TABLE public.waiter_calls REPLICA IDENTITY FULL;
ALTER TABLE public.payments REPLICA IDENTITY FULL;
ALTER TABLE public.group_cart_items REPLICA IDENTITY FULL;

DO $$
DECLARE
  tbl text;
  tbls text[] := ARRAY[
    'group_cart_items',
    'daypart_schedules',
    'recipe_bom',
    'staff_users',
    'cash_movements',
    'z_reports'
  ];
BEGIN
  FOREACH tbl IN ARRAY tbls LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END $$;

-- 8. Seed Default Daypart Schedules
INSERT INTO public.daypart_schedules (id, name, start_time, end_time, days_of_week, grace_window_minutes, active)
VALUES
  ('breakfast', 'Breakfast', '07:00', '11:30', '{0,1,2,3,4,5,6}', 15, true),
  ('lunch', 'Lunch', '11:30', '16:00', '{0,1,2,3,4,5,6}', 15, true),
  ('dinner', 'Dinner', '16:00', '23:00', '{0,1,2,3,4,5,6}', 15, true),
  ('late_night', 'Late Night', '23:00', '02:00', '{0,1,2,3,4,5,6}', 15, true)
ON CONFLICT (id) DO NOTHING;
