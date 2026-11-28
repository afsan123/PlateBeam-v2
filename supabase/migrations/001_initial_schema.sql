-- PlateBeam v2 Initial Schema (Supabase Postgres + Realtime)

create table if not exists public.dining_tables (
  id uuid primary key default gen_random_uuid(),
  table_number int unique not null,
  label text not null,
  capacity int not null default 4,
  status text not null default 'available',
  guest_count int not null default 0,
  assigned_waiter text not null default 'Unassigned',
  seated_at timestamptz
);

create table if not exists public.menu_items (
  id text primary key,
  name text not null,
  description text not null,
  category text not null,
  price_bdt numeric not null,
  prep_minutes int not null default 12,
  available boolean not null default true
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  table_number int not null references public.dining_tables(table_number) on delete cascade,
  status text not null default 'ordered',
  total_bdt numeric not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id text not null,
  name text not null,
  quantity int not null,
  unit_price_bdt numeric not null
);

create table if not exists public.waiter_calls (
  id uuid primary key default gen_random_uuid(),
  table_number int not null references public.dining_tables(table_number) on delete cascade,
  reason text not null default 'Table Assistance',
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  table_number int not null references public.dining_tables(table_number) on delete cascade,
  method text not null check (method in ('cash', 'pos', 'digital')),
  amount_bdt numeric not null,
  status text not null default 'requested' check (status in ('requested', 'confirmed')),
  receipt_requested boolean not null default false,
  reference text,
  created_at timestamptz not null default now()
);

create table if not exists public.staff_notifications (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  table_number int not null,
  message text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Enable Realtime on all operational tables
alter publication supabase_realtime add table public.dining_tables;
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.order_items;
alter publication supabase_realtime add table public.waiter_calls;
alter publication supabase_realtime add table public.payments;
alter publication supabase_realtime add table public.staff_notifications;
