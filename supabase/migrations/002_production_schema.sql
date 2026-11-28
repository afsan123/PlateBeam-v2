-- PlateBeam v2 Production Schema Migration (Phases 1-4)
-- Adds: restaurant_settings, staff_users, table_sessions, modifiers/allergens/86/station/course on menu & orders,
-- cash_drawer_sessions, cash_movements, z_reports, ingredients/recipe_bom, daypart_schedules, and immutable audit_logs.

-- 1. Restaurant Settings (Owner/Admin configurable VAT, Service Charge, Currency, Cutoff)
create table if not exists public.restaurant_settings (
  id text primary key default 'default',
  name text not null default 'Saffron & Oak Bistro',
  currency text not null default 'BDT' check (currency in ('BDT', 'USD')),
  vat_pct numeric(5,2) not null default 5.00,
  service_charge_pct numeric(5,2) not null default 10.00,
  auto_grat_min_party int not null default 6,
  business_day_cutoff_hour int not null default 4 check (business_day_cutoff_hour between 0 and 23),
  updated_at timestamptz not null default now()
);

-- 2. Staff Users & RBAC (PIN-authenticated floor, kitchen, and admin actors)
create table if not exists public.staff_users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null check (role in (
    'host', 'waiter', 'runner', 'busser', 'cashier',
    'cook', 'bartender', 'expo', 'manager', 'owner', 'auditor'
  )),
  pin_code text not null,
  station text check (station in ('grill', 'fry', 'cold', 'dessert', 'bar_well', 'expo')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. Expand dining_tables for Turnover Lifecycle & Table Merge/Reservation
alter table public.dining_tables
  add column if not exists section text not null default 'Main Hall',
  add column if not exists active_session_id uuid,
  add column if not exists merged_into_table int,
  add column if not exists upcoming_reservation_at timestamptz,
  add column if not exists departed_dirty_at timestamptz,
  add column if not exists ready_at timestamptz;

-- 4. Table Sessions (Anti-hijack session token, Group Cart, VIP/Allergy inheritance)
create table if not exists public.table_sessions (
  id uuid primary key default gen_random_uuid(),
  table_number int not null references public.dining_tables(table_number) on delete cascade,
  session_token text not null,
  guest_count int not null default 2,
  source_type text not null default 'walk_in' check (source_type in ('walk_in', 'waitlist', 'reservation')),
  assigned_waiter text not null default 'Unassigned',
  vip_flags text[] not null default '{}',
  allergen_flags text[] not null default '{}',
  status text not null default 'active' check (status in ('active', 'payment_pending', 'paid_still_seated', 'closed')),
  turn_deadline_at timestamptz,
  seated_at timestamptz not null default now(),
  closed_at timestamptz
);

create index if not exists idx_table_sessions_table_status on public.table_sessions(table_number, status);

-- 5. Expand menu_items for KDS Station Routing, Coursing, Modifiers, Allergens & 86
alter table public.menu_items
  add column if not exists station text not null default 'mains' check (station in ('grill', 'fry', 'cold', 'dessert', 'bar_well', 'mains')),
  add column if not exists course text not null default 'main' check (course in ('beverage', 'starter', 'main', 'dessert')),
  add column if not exists allergen_tags text[] not null default '{}',
  add column if not exists modifier_groups jsonb not null default '[]'::jsonb,
  add column if not exists cost_bdt numeric not null default 0;

-- 6. Ingredients & Recipe BOM (Auto-86 Cascade)
create table if not exists public.ingredients (
  id text primary key,
  name text not null,
  unit text not null default 'portions',
  stock_qty numeric not null default 50,
  low_stock_threshold numeric not null default 5,
  is_86d boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.recipe_bom (
  id uuid primary key default gen_random_uuid(),
  menu_item_id text not null references public.menu_items(id) on delete cascade,
  ingredient_id text not null references public.ingredients(id) on delete cascade,
  qty_per_serving numeric not null default 1
);

create index if not exists idx_recipe_bom_menu on public.recipe_bom(menu_item_id);
create index if not exists idx_recipe_bom_ing on public.recipe_bom(ingredient_id);

-- 7. Expand orders & order_items for Coursing, Modifiers, Allergies, KDS Bump/Recall & 45s Undo
alter table public.orders
  add column if not exists session_id uuid references public.table_sessions(id) on delete set null,
  add column if not exists course_number int not null default 1,
  add column if not exists course_status text not null default 'fired' check (course_status in ('held', 'scheduled', 'fired', 'ready_at_pass', 'bumped', 'recalled')),
  add column if not exists fired_at timestamptz default now(),
  add column if not exists target_ready_at timestamptz,
  add column if not exists bumped_at timestamptz,
  add column if not exists idempotency_key text;

create index if not exists idx_orders_table_status on public.orders(table_number, status);
create index if not exists idx_orders_session on public.orders(session_id);

alter table public.order_items
  add column if not exists seat_number int not null default 1,
  add column if not exists guest_name text,
  add column if not exists station text not null default 'mains',
  add column if not exists course text not null default 'main',
  add column if not exists modifiers jsonb not null default '[]'::jsonb,
  add column if not exists modifier_upcharge_bdt numeric not null default 0,
  add column if not exists allergy_severity text not null default 'none' check (allergy_severity in ('none', 'preference', 'severe_allergy')),
  add column if not exists allergen_tags text[] not null default '{}',
  add column if not exists allergy_note text,
  add column if not exists item_status text not null default 'active' check (item_status in ('active', 'station_bumped', 'expo_bumped', 'voided', 'cancelled')),
  add column if not exists ticket_type text not null default 'standard' check (ticket_type in ('standard', 'refire', 'remake')),
  add column if not exists reason_code text,
  add column if not exists station_bumped_at timestamptz,
  add column if not exists expo_verified_by text,
  add column if not exists runner_allergy_ack_at timestamptz,
  add column if not exists created_at timestamptz not null default now();

create index if not exists idx_order_items_order on public.order_items(order_id);
create index if not exists idx_order_items_station_status on public.order_items(station, item_status);

-- 8. Expand payments for Split Billing, VAT, Service Charge, Tips & Discounts
alter table public.payments
  add column if not exists session_id uuid references public.table_sessions(id) on delete set null,
  add column if not exists split_mode text not null default 'full' check (split_mode in ('full', 'equal', 'by_item')),
  add column if not exists subtotal_bdt numeric not null default 0,
  add column if not exists vat_bdt numeric not null default 0,
  add column if not exists service_charge_bdt numeric not null default 0,
  add column if not exists discount_bdt numeric not null default 0,
  add column if not exists tip_bdt numeric not null default 0,
  add column if not exists item_ids text[] not null default '{}',
  add column if not exists confirmed_by text,
  add column if not exists confirmed_at timestamptz;

create index if not exists idx_payments_table_status on public.payments(table_number, status);

-- 9. Cash Drawer Sessions, Cash Movements & Immutable Z-Reports
create table if not exists public.cash_drawer_sessions (
  id uuid primary key default gen_random_uuid(),
  cashier_name text not null,
  status text not null default 'open' check (status in ('open', 'blind_counted', 'closed_reconciled')),
  business_date date not null default current_date,
  opening_float_bdt numeric not null default 5000,
  expected_cash_bdt numeric not null default 5000,
  counted_cash_bdt numeric,
  variance_bdt numeric,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  approved_by text
);

create table if not exists public.cash_movements (
  id uuid primary key default gen_random_uuid(),
  drawer_session_id uuid not null references public.cash_drawer_sessions(id) on delete cascade,
  type text not null check (type in ('paid_in', 'paid_out', 'safe_drop')),
  amount_bdt numeric not null,
  reason_code text not null,
  note text,
  created_by text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_cash_movements_drawer on public.cash_movements(drawer_session_id);

create table if not exists public.z_reports (
  id uuid primary key default gen_random_uuid(),
  sequential_z_number int generated always as identity,
  business_date date not null,
  gross_sales_bdt numeric not null default 0,
  discounts_bdt numeric not null default 0,
  voids_bdt numeric not null default 0,
  net_sales_bdt numeric not null default 0,
  vat_bdt numeric not null default 0,
  service_charge_bdt numeric not null default 0,
  tips_bdt numeric not null default 0,
  cash_total_bdt numeric not null default 0,
  pos_total_bdt numeric not null default 0,
  digital_total_bdt numeric not null default 0,
  generated_by text not null,
  locked_at timestamptz not null default now()
);

-- 10. Append-Only Immutable Audit Logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_name text not null,
  actor_role text not null,
  authorizer_name text,
  action_type text not null,
  entity_type text not null,
  entity_id text not null,
  delta_amount_bdt numeric default 0,
  reason_code text,
  note text,
  occurred_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_occurred on public.audit_logs(occurred_at desc);

-- 11. Enable Row-Level Security (RLS) on ALL public tables
alter table public.restaurant_settings enable row level security;
alter table public.staff_users enable row level security;
alter table public.dining_tables enable row level security;
alter table public.table_sessions enable row level security;
alter table public.menu_items enable row level security;
alter table public.ingredients enable row level security;
alter table public.recipe_bom enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.waiter_calls enable row level security;
alter table public.payments enable row level security;
alter table public.staff_notifications enable row level security;
alter table public.cash_drawer_sessions enable row level security;
alter table public.cash_movements enable row level security;
alter table public.z_reports enable row level security;
alter table public.audit_logs enable row level security;

-- Operational policies (explicit TO anon, authenticated)
create policy "public_read_settings" on public.restaurant_settings for select to anon, authenticated using (true);
create policy "public_write_settings" on public.restaurant_settings for all to anon, authenticated using (true) with check (true);

create policy "public_read_staff" on public.staff_users for select to anon, authenticated using (true);
create policy "public_write_staff" on public.staff_users for all to anon, authenticated using (true) with check (true);

create policy "public_rw_dining_tables" on public.dining_tables for all to anon, authenticated using (true) with check (true);
create policy "public_rw_table_sessions" on public.table_sessions for all to anon, authenticated using (true) with check (true);
create policy "public_rw_menu_items" on public.menu_items for all to anon, authenticated using (true) with check (true);
create policy "public_rw_ingredients" on public.ingredients for all to anon, authenticated using (true) with check (true);
create policy "public_rw_recipe_bom" on public.recipe_bom for all to anon, authenticated using (true) with check (true);
create policy "public_rw_orders" on public.orders for all to anon, authenticated using (true) with check (true);
create policy "public_rw_order_items" on public.order_items for all to anon, authenticated using (true) with check (true);
create policy "public_rw_waiter_calls" on public.waiter_calls for all to anon, authenticated using (true) with check (true);
create policy "public_rw_payments" on public.payments for all to anon, authenticated using (true) with check (true);
create policy "public_rw_staff_notifications" on public.staff_notifications for all to anon, authenticated using (true) with check (true);
create policy "public_rw_cash_drawer" on public.cash_drawer_sessions for all to anon, authenticated using (true) with check (true);
create policy "public_rw_cash_movements" on public.cash_movements for all to anon, authenticated using (true) with check (true);

-- Append-only policies for z_reports and audit_logs (SELECT + INSERT only; no UPDATE/DELETE)
create policy "public_select_z_reports" on public.z_reports for select to anon, authenticated using (true);
create policy "public_insert_z_reports" on public.z_reports for insert to anon, authenticated with check (true);

create policy "public_select_audit_logs" on public.audit_logs for select to anon, authenticated using (true);
create policy "public_insert_audit_logs" on public.audit_logs for insert to anon, authenticated with check (true);

-- 12. Enable Realtime on new operational tables
alter publication supabase_realtime add table public.restaurant_settings;
alter publication supabase_realtime add table public.table_sessions;
alter publication supabase_realtime add table public.menu_items;
alter publication supabase_realtime add table public.ingredients;
alter publication supabase_realtime add table public.cash_drawer_sessions;
alter publication supabase_realtime add table public.audit_logs;
