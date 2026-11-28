-- PlateBeam v2 Lean Crew FOH & Portable POS Custody Migration (Additive / Zero-Drop)

-- 1. Portable POS Card Terminals (Bank EDC Pool Custody)
CREATE TABLE IF NOT EXISTS public.pos_terminals (
  id text PRIMARY KEY,
  label text NOT NULL,
  provider text NOT NULL,
  status text NOT NULL DEFAULT 'at_desk' CHECK (status IN ('at_desk', 'with_waiter')),
  assigned_waiter text,
  table_number int REFERENCES public.dining_tables(table_number) ON DELETE SET NULL,
  checked_out_at timestamptz
);

INSERT INTO public.pos_terminals (id, label, provider, status)
VALUES
  ('pos-1', 'POS-1', 'DBBL Nexus / Visa', 'at_desk'),
  ('pos-2', 'POS-2', 'City Bank Amex / Card', 'at_desk')
ON CONFLICT (id) DO NOTHING;

-- 2. Additive Columns for Lean Crew, MFS TrxID Verification & NBR Compliance
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS mfs_trx_id text;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS claimed_by_waiter text;

ALTER TABLE public.restaurant_settings
  ADD COLUMN IF NOT EXISTS staffing_mode text NOT NULL DEFAULT 'lean_crew' CHECK (staffing_mode IN ('lean_crew', 'full_brigade')),
  ADD COLUMN IF NOT EXISTS supplier_bin text DEFAULT '001234567-0101';

-- 3. RLS for pos_terminals (matching PlateBeam v2 public anon/authenticated pattern)
ALTER TABLE public.pos_terminals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_rw_pos_terminals" ON public.pos_terminals;
CREATE POLICY "public_rw_pos_terminals"
  ON public.pos_terminals
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- 4. Replica Identity & Realtime Publication
ALTER TABLE public.pos_terminals REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'pos_terminals'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.pos_terminals;
  END IF;
END $$;
