-- Booking schema for the studio.
-- Public visitors can read the menu and the team. They can never read bookings:
-- the only way in is through the three functions at the bottom of this file.

create extension if not exists btree_gist with schema extensions;
create schema if not exists private;

-- One row: everything about the studio itself.
create table public.studio_settings (
  id boolean primary key default true check (id),
  name text not null,
  phone text,
  email text,
  address text,
  instagram text,
  timezone text not null default 'Asia/Ho_Chi_Minh',
  currency text not null default 'VND' check (currency ~ '^[A-Z]{3}$'),
  slot_minutes int not null default 30 check (slot_minutes between 5 and 240),
  min_notice_minutes int not null default 120 check (min_notice_minutes >= 0),
  max_days_ahead int not null default 30 check (max_days_ahead between 1 and 180)
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null,
  description text not null default '',
  price numeric(12, 2) not null check (price >= 0),
  duration_minutes int not null check (duration_minutes between 5 and 600),
  photo_url text not null,
  sort_order int not null default 0,
  active boolean not null default true
);

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug <> 'any'),
  name text not null,
  role text not null default '',
  photo_url text,
  sort_order int not null default 0,
  active boolean not null default true
);

-- Which person can do which service.
create table public.staff_services (
  staff_id uuid not null references public.staff on delete cascade,
  service_id uuid not null references public.services on delete cascade,
  primary key (staff_id, service_id)
);

-- Weekly working hours. Add two rows for a day with a lunch break.
create table public.staff_hours (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff on delete cascade,
  weekday int not null check (weekday between 0 and 6),
  starts time not null,
  ends time not null,
  check (ends > starts),
  unique (staff_id, weekday, starts)
);
comment on column public.staff_hours.weekday is '0 = Sunday, 1 = Monday ... 6 = Saturday';

-- Holidays, sick days, breaks.
create table public.time_off (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  note text,
  check (ends_at > starts_at)
);
create index on public.time_off (staff_id, starts_at);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services,
  staff_id uuid not null references public.staff,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  price numeric(12, 2) not null,
  customer_name text not null check (length(customer_name) between 1 and 100),
  customer_phone text not null check (length(regexp_replace(customer_phone, '\D', '', 'g')) between 8 and 15 and length(customer_phone) <= 30),
  customer_email text check (length(customer_email) <= 200),
  note text check (length(note) <= 500),
  status text not null default 'confirmed' check (status in ('confirmed', 'cancelled')),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- The database itself refuses two overlapping confirmed bookings for one person,
  -- even when two customers press the button in the same instant.
  constraint bookings_no_overlap exclude using gist (
    staff_id with =,
    tstzrange(starts_at, ends_at) with &&
  ) where (status = 'confirmed')
);
create index on public.bookings (starts_at);

-- Row level security ---------------------------------------------------------

alter table public.studio_settings enable row level security;
alter table public.services enable row level security;
alter table public.staff enable row level security;
alter table public.staff_services enable row level security;
alter table public.staff_hours enable row level security;
alter table public.time_off enable row level security;
alter table public.bookings enable row level security;

revoke all on public.studio_settings, public.services, public.staff, public.staff_services,
  public.staff_hours, public.time_off, public.bookings from anon, authenticated;
grant select on public.studio_settings, public.services, public.staff, public.staff_services,
  public.staff_hours to anon, authenticated;
grant all on public.studio_settings, public.services, public.staff, public.staff_services,
  public.staff_hours, public.time_off, public.bookings to service_role;

create policy "public read" on public.studio_settings for select to anon, authenticated using (true);
create policy "public read" on public.services for select to anon, authenticated using (active);
create policy "public read" on public.staff for select to anon, authenticated using (active);
create policy "public read" on public.staff_services for select to anon, authenticated using (true);
create policy "public read" on public.staff_hours for select to anon, authenticated using (true);

-- For the owner: an easy-to-read appointment list in the Supabase dashboard.
create view public.upcoming_appointments with (security_invoker = true) as
select
  to_char(b.starts_at at time zone cfg.timezone, 'Dy DD Mon YYYY, HH24:MI') as "when",
  to_char(b.ends_at at time zone cfg.timezone, 'HH24:MI') as "until",
  st.name as "with",
  s.name as service,
  b.customer_name,
  b.customer_phone,
  b.customer_email,
  b.note,
  b.price,
  b.id
from public.bookings b
join public.staff st on st.id = b.staff_id
join public.services s on s.id = b.service_id
cross join public.studio_settings cfg
where b.status = 'confirmed' and b.ends_at > now()
order by b.starts_at;
revoke all on public.upcoming_appointments from anon, authenticated;

-- Availability ---------------------------------------------------------------

-- Every start time that is genuinely free. Both the calendar and the booking
-- function use this, so what customers see is what they can book.
create function private.open_slots(p_service_id uuid, p_staff_id uuid, p_from date, p_to date)
returns table (staff_id uuid, day date, starts_at timestamptz, ends_at timestamptz)
language sql stable set search_path = ''
as $$
  select st.id, d.day::date, slot.starts_at, slot.ends_at
  from public.studio_settings cfg
  join public.services s on s.id = p_service_id and s.active
  join public.staff_services ss on ss.service_id = s.id
  join public.staff st on st.id = ss.staff_id and st.active
    and (p_staff_id is null or st.id = p_staff_id)
  cross join lateral generate_series(
    greatest(p_from, (now() at time zone cfg.timezone)::date)::timestamp,
    least(p_to, (now() at time zone cfg.timezone)::date + cfg.max_days_ahead)::timestamp,
    interval '1 day'
  ) as d(day)
  join public.staff_hours h on h.staff_id = st.id and h.weekday = extract(dow from d.day)
  cross join lateral generate_series(
    d.day + h.starts,
    d.day + h.ends - make_interval(mins => s.duration_minutes),
    make_interval(mins => cfg.slot_minutes)
  ) as t(local_start)
  cross join lateral (
    select t.local_start at time zone cfg.timezone as starts_at,
           (t.local_start at time zone cfg.timezone) + make_interval(mins => s.duration_minutes) as ends_at
  ) as slot
  where slot.starts_at >= now() + make_interval(mins => cfg.min_notice_minutes)
    and not exists (
      select 1 from public.bookings b
      where b.staff_id = st.id and b.status = 'confirmed'
        and b.starts_at < slot.ends_at and b.ends_at > slot.starts_at
    )
    and not exists (
      select 1 from public.time_off o
      where o.staff_id = st.id
        and o.starts_at < slot.ends_at and o.ends_at > slot.starts_at
    );
$$;

-- One row per day (full or closed days have an empty list). Leave p_staff_id out for "anyone".
create function public.available_days(p_service_id uuid, p_staff_id uuid default null)
returns table (day date, slots timestamptz[])
language sql stable security definer set search_path = ''
as $$
  with span as (
    select (now() at time zone cfg.timezone)::date as first_day,
           (now() at time zone cfg.timezone)::date + cfg.max_days_ahead as last_day
    from public.studio_settings cfg
  ),
  free as (
    select o.day, array_agg(distinct o.starts_at order by o.starts_at) as slots
    from span, private.open_slots(p_service_id, p_staff_id, span.first_day, span.last_day) o
    group by o.day
  )
  select d.day::date, coalesce(free.slots, '{}')
  from span
  cross join lateral generate_series(span.first_day::timestamp, span.last_day::timestamp, interval '1 day') as d(day)
  left join free on free.day = d.day::date
  order by d.day;
$$;

-- Creates a booking and returns its id. Errors: slot_taken, too_many_bookings.
create function public.book_appointment(
  p_service_id uuid,
  p_starts_at timestamptz,
  p_name text,
  p_phone text,
  p_staff_id uuid default null,
  p_email text default null,
  p_note text default null
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_digits text := regexp_replace(p_phone, '\D', '', 'g');
  v_day date;
  v_slot record;
  v_id uuid;
begin
  select (p_starts_at at time zone cfg.timezone)::date into v_day from public.studio_settings cfg;

  -- Stops one phone number from filling the whole calendar.
  perform pg_advisory_xact_lock(hashtextextended(v_digits, 0));
  if (
    select count(*) from public.bookings b
    where b.status = 'confirmed' and b.starts_at > now()
      and regexp_replace(b.customer_phone, '\D', '', 'g') = v_digits
  ) >= 5 then
    raise exception 'too_many_bookings';
  end if;

  -- For "anyone", offer the appointment to whoever has the lightest day.
  for v_slot in
    select o.* from private.open_slots(p_service_id, p_staff_id, v_day, v_day) o
    where o.starts_at = p_starts_at
    order by (
      select count(*) from public.bookings b
      where b.staff_id = o.staff_id and b.status = 'confirmed'
        and b.starts_at >= p_starts_at - interval '12 hours'
        and b.starts_at < p_starts_at + interval '12 hours'
    ), random()
  loop
    begin
      insert into public.bookings
        (service_id, staff_id, starts_at, ends_at, price, customer_name, customer_phone, customer_email, note)
      select s.id, v_slot.staff_id, v_slot.starts_at, v_slot.ends_at, s.price,
             trim(p_name), trim(p_phone), nullif(trim(p_email), ''), nullif(trim(p_note), '')
      from public.services s where s.id = p_service_id
      returning id into v_id;
      return v_id;
    exception when exclusion_violation then
      continue; -- someone else got this person first; try the next one
    end;
  end loop;

  raise exception 'slot_taken';
end;
$$;

-- For the confirmation page. The id is unguessable, and no contact details come back.
create function public.get_booking(p_id uuid)
returns table (
  starts_at timestamptz, ends_at timestamptz, status text, price numeric,
  service_name text, service_photo_url text, staff_name text
)
language sql stable security definer set search_path = ''
as $$
  select b.starts_at, b.ends_at, b.status, b.price, s.name, s.photo_url, st.name
  from public.bookings b
  join public.services s on s.id = b.service_id
  join public.staff st on st.id = b.staff_id
  where b.id = p_id;
$$;

revoke execute on function private.open_slots from public;
revoke execute on function public.available_days, public.book_appointment, public.get_booking from public;
grant execute on function public.available_days, public.book_appointment, public.get_booking
  to anon, authenticated, service_role;

-- Public bucket for the studio's own photos.
insert into storage.buckets (id, name, public) values ('photos', 'photos', true)
on conflict (id) do nothing;
