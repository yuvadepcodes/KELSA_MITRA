-- Run this in your Supabase Project -> SQL Editor -> New Query
-- Supports PostGIS Bengaluru radius matching + ElevenLabs Voice Agent & Telegram persistence

create extension if not exists postgis;

-- 1. USERS TABLE (Worker & Employer Accounts)
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text unique not null,
  role text not null check (role in ('worker', 'employer')),
  area text default 'Majestic',
  trade_or_business text default '',
  jobs_completed integer not null default 0,
  weekly_earned integer not null default 0,
  experience text default 'New',
  expected_wage integer not null default 700,
  payment_preference text default 'Evening UPI',
  verified boolean not null default true,
  rating numeric(2,1),
  telegram_chat_id text,
  preferred_lang text default 'kn',
  created_at timestamptz not null default now()
);

alter table public.users add column if not exists area text default 'Majestic';
alter table public.users add column if not exists trade_or_business text default '';
alter table public.users add column if not exists jobs_completed integer default 0;
alter table public.users add column if not exists weekly_earned integer default 0;
alter table public.users add column if not exists experience text default 'New';
alter table public.users add column if not exists expected_wage integer default 700;
alter table public.users add column if not exists payment_preference text default 'Evening UPI';
alter table public.users add column if not exists verified boolean default true;
alter table public.users add column if not exists rating numeric(2,1);
alter table public.users add column if not exists telegram_chat_id text;
alter table public.users add column if not exists preferred_lang text default 'kn';

-- 2. JOBS TABLE
create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  title text,
  title_kannada text not null default '',
  title_hindi text not null default '',
  title_english text not null default '',
  category text not null default 'General',
  wage integer not null check (wage > 0),
  wage_unit text not null default '/day',
  shift_time text not null default '9:00 AM – 6:00 PM',
  workers_count integer not null default 1,
  slots_left integer not null default 1,
  area text,
  location text not null default '',
  area_tag text not null default '',
  distance_km numeric not null default 2.2,
  commute_note text not null default '10 min walk',
  pincode text not null default '560009',
  employer_name text not null default 'Local Bengaluru Business',
  employer text not null default 'Local Bengaluru Business',
  owner_name text not null default 'Owner',
  verified_employer boolean not null default true,
  employer_phone text,
  phone text not null default '',
  urgency text not null default 'Immediate',
  payment_mode text not null default 'Daily UPI / Cash',
  status text not null default 'open',
  description text not null default '',
  description_kannada text not null default '',
  lat double precision not null default 12.9766,
  lng double precision not null default 77.5713,
  created_at timestamptz not null default now()
);

-- Safely add/update defaults if upgrading an earlier jobs table
alter table public.jobs add column if not exists title text;
alter table public.jobs add column if not exists area text;
alter table public.jobs add column if not exists distance_km numeric default 2.2;
alter table public.jobs add column if not exists workers_count integer default 1;
alter table public.jobs add column if not exists employer_name text default 'Local Bengaluru Business';
alter table public.jobs add column if not exists employer_phone text;
alter table public.jobs add column if not exists status text default 'open';

alter table public.jobs alter column pincode set default '560009';
alter table public.jobs alter column employer_name set default 'Local Bengaluru Business';
alter table public.jobs alter column employer set default 'Local Bengaluru Business';
alter table public.jobs alter column lat set default 12.9766;
alter table public.jobs alter column lng set default 77.5713;

-- Migrate any existing Tumakuru jobs in Supabase to Bengaluru localities & coordinates
update public.jobs
set
  area = case
    when coalesce(area, location) ilike '%kyath%' then 'Jayanagar, Bengaluru'
    when coalesce(area, location) ilike '%vasanth%' then 'Peenya Industrial, Bengaluru'
    when coalesce(area, location) ilike '%apmc%' then 'Yeshwanthpur APMC, Bengaluru'
    when coalesce(area, location) ilike '%chickpet%' then 'Chickpet, Bengaluru'
    else 'Majestic, Bengaluru'
  end,
  location = case
    when location ilike '%kyath%' then 'Jayanagar, Bengaluru'
    when location ilike '%vasanth%' then 'Peenya Industrial, Bengaluru'
    when location ilike '%apmc%' then 'Yeshwanthpur APMC, Bengaluru'
    when location ilike '%chickpet%' then 'Chickpet, Bengaluru'
    else 'Majestic, Bengaluru'
  end,
  area_tag = case
    when area_tag ilike '%kyath%' then 'Jayanagar'
    when area_tag ilike '%vasanth%' then 'Peenya'
    when area_tag ilike '%apmc%' then 'Yeshwanthpur'
    when area_tag ilike '%chickpet%' then 'Chickpet'
    else 'Majestic'
  end,
  pincode = case
    when coalesce(area, location) ilike '%kyath%' then '560011'
    when coalesce(area, location) ilike '%vasanth%' then '560058'
    when coalesce(area, location) ilike '%apmc%' then '560022'
    when coalesce(area, location) ilike '%chickpet%' then '560053'
    else '560009'
  end,
  employer_name = replace(employer_name, 'Local Tumakuru Business', 'Local Bengaluru Business'),
  employer = replace(employer, 'Local Tumakuru Business', 'Local Bengaluru Business'),
  lat = case
    when coalesce(area, location) ilike '%kyath%' then 12.9308
    when coalesce(area, location) ilike '%vasanth%' then 13.0285
    when coalesce(area, location) ilike '%apmc%' then 13.0250
    when coalesce(area, location) ilike '%chickpet%' then 12.9698
    else 12.9767
  end,
  lng = case
    when coalesce(area, location) ilike '%kyath%' then 77.5838
    when coalesce(area, location) ilike '%vasanth%' then 77.5197
    when coalesce(area, location) ilike '%apmc%' then 77.5517
    when coalesce(area, location) ilike '%chickpet%' then 77.5778
    else 77.5713
  end
where lat >= 13.18
   or lng < 77.30
   or pincode like '572%'
   or coalesce(area, location, '') ilike '%tumakuru%'
   or coalesce(area, location, '') ilike '%tumkur%'
   or coalesce(area, location, '') ilike '%kyath%'
   or coalesce(area, location, '') ilike '%vasanth%'
   or coalesce(area, location, '') ilike '%b.h.%'
   or employer_name ilike '%Tumakuru%'
   or employer ilike '%Tumakuru%';

-- 3. WORKERS TABLE
create table if not exists public.workers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_kannada text not null,
  skill_kannada text not null,
  skill_hindi text not null default '',
  skill_english text not null,
  experience text not null,
  rating numeric(2,1) not null default 4.8,
  location text not null,
  wage_expected integer not null,
  phone text not null,
  verified boolean not null default true,
  available_today boolean not null default true,
  gigs_completed integer not null default 0,
  audio_note text not null default '',
  audio_note_kannada text not null default '',
  lat double precision not null default 12.9766,
  lng double precision not null default 77.5713,
  created_at timestamptz not null default now()
);

alter table public.workers alter column lat set default 12.9766;
alter table public.workers alter column lng set default 77.5713;

update public.workers
set
  location = case
    when location ilike '%kyath%' then 'Jayanagar, Bengaluru'
    when location ilike '%vasanth%' then 'Peenya, Bengaluru'
    when location ilike '%chickpet%' then 'Chickpet, Bengaluru'
    else 'Majestic, Bengaluru'
  end,
  lat = case
    when location ilike '%kyath%' then 12.9308
    when location ilike '%vasanth%' then 13.0285
    when location ilike '%chickpet%' then 12.9698
    else 12.9767
  end,
  lng = case
    when location ilike '%kyath%' then 77.5838
    when location ilike '%vasanth%' then 77.5197
    when location ilike '%chickpet%' then 77.5778
    else 77.5713
  end
where lat >= 13.18
   or lng < 77.30
   or location ilike '%tumakuru%'
   or location ilike '%tumkur%'
   or location ilike '%kyath%'
   or location ilike '%b.h.%'
   or location ilike '%vasanth%';

-- 4. SHIFT APPLICATIONS TABLE
create table if not exists public.shift_applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  worker_phone text not null,
  status text not null default 'Shift Confirmed',
  created_at timestamptz not null default now()
);

-- 5. ROW LEVEL SECURITY (Open MVP policies)
alter table public.users enable row level security;
alter table public.jobs enable row level security;
alter table public.workers enable row level security;
alter table public.shift_applications enable row level security;

drop policy if exists "Public read users" on public.users;
create policy "Public read users" on public.users for select using (true);
drop policy if exists "Public insert users" on public.users;
create policy "Public insert users" on public.users for insert with check (true);
drop policy if exists "Public update users" on public.users;
create policy "Public update users" on public.users for update using (true);

drop policy if exists "Public read jobs" on public.jobs;
create policy "Public read jobs" on public.jobs for select using (true);
drop policy if exists "Public insert jobs" on public.jobs;
create policy "Public insert jobs" on public.jobs for insert with check (true);

drop policy if exists "Public read workers" on public.workers;
create policy "Public read workers" on public.workers for select using (true);

drop policy if exists "Public read applications" on public.shift_applications;
create policy "Public read applications" on public.shift_applications for select using (true);
drop policy if exists "Public insert applications" on public.shift_applications;
create policy "Public insert applications" on public.shift_applications for insert with check (true);

-- 6. ENABLE SUPABASE REALTIME FOR JOBS
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'jobs'
  ) then
    alter publication supabase_realtime add table public.jobs;
  end if;
exception when others then
  null;
end $$;

-- 7. APPLICATION OBSERVABILITY TELEMETRY TABLE
create table if not exists public.telemetry_events (
  id text primary key,
  timestamp_ms bigint not null,
  source text not null default 'client',
  method text not null default 'ACTION',
  action text not null,
  status_code integer not null default 200,
  ok boolean not null default true,
  duration_ms numeric not null default 1.0,
  device_id text not null default 'Web-Client',
  detail text,
  created_at timestamptz not null default now()
);

alter table public.telemetry_events enable row level security;
drop policy if exists "Public read telemetry" on public.telemetry_events;
create policy "Public read telemetry" on public.telemetry_events for select using (true);
drop policy if exists "Public insert telemetry" on public.telemetry_events;
create policy "Public insert telemetry" on public.telemetry_events for insert with check (true);
