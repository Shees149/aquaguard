-- AQUAGUARD 01: TABLES AND INDEXES
-- Run first, once, in Supabase > SQL Editor.

create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  role text not null default 'citizen' check (role in ('citizen','driver','admin')),
  is_suspended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tankers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  plate_no text not null default '',
  driver_name text not null,
  driver_phone text not null default '',
  driver_id uuid references public.profiles(id) on delete set null,
  capacity_litres integer not null check (capacity_litres > 0),
  status text not null default 'available'
    check (status in ('available','assigned','on_the_way','maintenance')),
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  location_source text not null default 'manual' check (location_source in ('demo','manual','gps')),
  location_updated_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create sequence public.tanker_request_seq;
create table public.tanker_requests (
  id uuid primary key default gen_random_uuid(),
  request_code text not null unique
    default ('TR-' || lpad(nextval('public.tanker_request_seq')::text, 6, '0')),
  user_id uuid not null references public.profiles(id) on delete cascade,
  tanker_id uuid references public.tankers(id) on delete set null,
  pickup_address text not null default '',
  delivery_address text not null check (length(delivery_address) between 3 and 300),
  delivery_lat double precision not null check (delivery_lat between -90 and 90),
  delivery_lng double precision not null check (delivery_lng between -180 and 180),
  litres integer not null check (litres between 500 and 50000),
  notes text not null default '' check (length(notes) <= 500),
  status text not null default 'requested'
    check (status in ('requested','assigned','on_the_way','delivered','cancelled')),
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create sequence public.leak_report_seq;
create table public.leak_reports (
  id uuid primary key default gen_random_uuid(),
  report_code text not null unique
    default ('LK-' || lpad(nextval('public.leak_report_seq')::text, 6, '0')),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('leakage','broken_pipeline','overflow','wastage')),
  street text not null check (length(street) between 2 and 150),
  area text not null check (length(area) between 2 and 150),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  description text not null check (length(description) between 10 and 1000),
  image_paths text[] not null default '{}' check (cardinality(image_paths) <= 3),
  status text not null default 'pending'
    check (status in ('pending','under_review','team_assigned','in_progress','resolved')),
  admin_note text not null default '',
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.flood_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  area text not null default '',
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  radius_m integer not null default 500 check (radius_m between 50 and 5000),
  susceptibility text not null default 'medium' check (susceptibility in ('low','medium','high')),
  risk_level text not null default 'low' check (risk_level in ('low','medium','high')),
  risk_score integer not null default 0 check (risk_score between 0 and 100),
  assessed_at timestamptz,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.flood_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  zone_id uuid references public.flood_zones(id) on delete set null,
  street text not null check (length(street) between 2 and 150),
  area text not null check (length(area) between 2 and 150),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  water_depth text not null check (water_depth in ('ankle','knee','waist')),
  description text not null default '' check (length(description) <= 500),
  image_path text,
  status text not null default 'pending' check (status in ('pending','verified','rejected','cleared')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.flood_alerts (
  id uuid primary key default gen_random_uuid(),
  zone_id uuid not null references public.flood_zones(id) on delete cascade,
  risk_level text not null check (risk_level in ('low','medium','high')),
  title text not null,
  message text not null,
  source text not null default 'admin' check (source in ('rules','admin')),
  data_basis text not null default '',
  is_simulated boolean not null default false,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null default 'system' check (type in ('flood','rain','tanker','leak','system')),
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index on public.tankers (status);
create index on public.tankers (driver_id);
create index on public.tanker_requests (user_id, created_at desc);
create index on public.tanker_requests (tanker_id);
create index on public.tanker_requests (status);
create index on public.leak_reports (user_id, created_at desc);
create index on public.leak_reports (status);
create index on public.flood_reports (status, created_at desc);
create index on public.flood_reports (user_id);
create index on public.flood_alerts (is_active, created_at desc);
create index on public.flood_alerts (zone_id);
create index on public.notifications (user_id, is_read, created_at desc);
-- One active alert per street at a time.
create unique index one_active_alert_per_zone on public.flood_alerts (zone_id) where is_active;
-- One tanker can serve only one open request at a time.
create unique index one_open_job_per_tanker on public.tanker_requests (tanker_id)
  where status in ('assigned','on_the_way');
