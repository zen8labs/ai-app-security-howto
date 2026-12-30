-- Who can see what, enforced by the database.
--   bookings:       customers their own, staff the ones with them, the owner all, visitors none
--   customer_notes: staff for customers they have bookings with, the owner all, everyone else none
--   team_logins:    only the owner sees it, and nobody can change it from the app
--   time_off:       staff their own, the owner all, everyone else none
--   reviews, services, staff, staff_services, staff_hours, studio_settings: everyone
-- Replaces the open access given in 20261227090000 to 20261227096000.
-- No table can be written to directly. Changes go through the functions, which check who is asking.

-- Row Level Security on every table -------------------------------------------

alter table public.studio_settings enable row level security;
alter table public.services enable row level security;
alter table public.staff enable row level security;
alter table public.staff_services enable row level security;
alter table public.staff_hours enable row level security;
alter table public.time_off enable row level security;
alter table public.bookings enable row level security;
alter table public.team_logins enable row level security;
alter table public.reviews enable row level security;
alter table public.customer_notes enable row level security;
alter table private.chat_usage enable row level security;

-- Start from nothing, then allow reading only. Without insert, update or delete, nobody can
-- change their role or hand a row to someone else.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all tables in schema private from anon, authenticated;
grant select on public.studio_settings, public.services, public.staff, public.staff_services,
  public.staff_hours, public.reviews to anon, authenticated;
-- Signed-in people only. The policies below decide which rows.
grant select on public.bookings, public.customer_notes, public.team_logins, public.time_off to authenticated;

-- Who is asking ---------------------------------------------------------------

-- Same as before, plus: role impersonation in the Supabase dashboard works. It signs in as "password", which
-- the website's rule refuses. Only the dashboard's own connection is "postgres"; the API never is.
create or replace function private.me()
returns table (user_id uuid, email text, role text, staff_id uuid, staff_name text)
language sql stable security definer set search_path = ''
as $$
  select u.id, lower(u.email),
         case when t.role = 'owner' then 'owner' when st.id is not null then 'staff' else 'customer' end,
         st.id, st.name
  from auth.users u
  left join public.team_logins t on t.email = lower(u.email)
  left join public.staff st on st.id = t.staff_id and st.active
  where u.id = auth.uid()
    and u.email_confirmed_at is not null
    and (
      session_user = 'postgres'
      or exists (
        select 1 from jsonb_array_elements(auth.jwt() -> 'amr') as a
        where a ->> 'method' in ('otp', 'magiclink', 'email/signup')
      )
    );
$$;

create function private.is_owner()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from private.me() me where me.role = 'owner');
$$;

-- The signed-in staff member, or null for anyone else.
create function private.my_staff_id()
returns uuid
language sql stable security definer set search_path = ''
as $$
  select me.staff_id from private.me() me where me.role = 'staff';
$$;

-- The customers (by phone number) that the signed-in staff member has bookings with.
create function private.my_customer_keys()
returns setof text
language sql stable security definer set search_path = ''
as $$
  select distinct private.phone_key(b.customer_phone)
  from public.bookings b
  where b.staff_id = private.my_staff_id();
$$;

revoke execute on function private.me, private.is_owner, private.my_staff_id, private.my_customer_keys from public;
-- Policies run as the person asking. These only ever tell people about themselves, and the private
-- schema isn't reachable through the API.
grant execute on function private.is_owner, private.my_staff_id, private.my_customer_keys, private.my_booking_ids
  to authenticated;

-- Rules -----------------------------------------------------------------------

create policy "own bookings, staff theirs, owner all" on public.bookings for select to authenticated
  using (
    (select private.is_owner())
    or staff_id = (select private.my_staff_id())
    or id in (select private.my_booking_ids())
  );

create policy "staff for their customers, owner all" on public.customer_notes for select to authenticated
  using (
    (select private.is_owner())
    or phone_key in (select private.my_customer_keys())
  );

create policy "staff own, owner all" on public.time_off for select to authenticated
  using ((select private.is_owner()) or staff_id = (select private.my_staff_id()));

-- This one let people make themselves the owner.
drop policy "own login row" on public.team_logins;
create policy "owner only" on public.team_logins for select to authenticated
  using ((select private.is_owner()));

-- Like services and staff: unticking "active" hides one.
create policy "public read" on public.reviews for select to anon, authenticated using (active);

-- Confirmation page -----------------------------------------------------------

-- The page someone sees after booking without signing in. Its link holds this token next to the booking's id.
alter table public.bookings add column access_token uuid not null default gen_random_uuid();
comment on column public.bookings.access_token is 'Part of the link to the confirmation page. Change it to stop old links from working.';

-- Same as before, but needs the token, or an account that may manage the booking.
-- The token shows what, when and with whom. Name, phone, note and review still need the account.
drop function public.get_booking(uuid);
create function public.get_booking(p_id uuid, p_token uuid default null)
returns table (
  starts_at timestamptz, ends_at timestamptz, status text, price numeric,
  service_name text, service_photo_url text, staff_name text,
  can_manage boolean, can_change boolean,
  customer_name text, customer_phone text, note text,
  can_review boolean, review text,
  deposit numeric, deposit_paid boolean
)
language sql stable security definer set search_path = ''
as $$
  select b.starts_at, b.ends_at, b.status, b.price, s.name, s.photo_url, st.name,
         access.ok, access.ok and b.status = 'confirmed' and b.starts_at > now(),
         case when access.ok then b.customer_name end,
         case when access.ok then b.customer_phone end,
         case when access.ok then b.note end,
         private.can_review(b.id),
         case when access.ok then (select r.body from public.reviews r where r.booking_id = b.id) end,
         b.deposit, b.paid_at is not null
  from public.bookings b
  join public.services s on s.id = b.service_id
  join public.staff st on st.id = b.staff_id
  cross join lateral (select private.can_manage(b.id) as ok) as access
  where b.id = p_id and (access.ok or b.access_token = p_token);
$$;

-- Same as before, but also returns the token.
drop function public.book_appointment(uuid, timestamptz, text, text, uuid, text, text);
create function public.book_appointment(
  p_service_id uuid,
  p_starts_at timestamptz,
  p_name text,
  p_phone text,
  p_staff_id uuid default null,
  p_email text default null,
  p_note text default null
)
returns table (booking_id uuid, booking_token uuid)
language plpgsql security definer set search_path = ''
as $$
declare
  v_digits text := regexp_replace(p_phone, '\D', '', 'g');
  v_day date;
  v_slot record;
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
        (service_id, staff_id, starts_at, ends_at, price, customer_name, customer_phone, customer_email, note, customer_id)
      select s.id, v_slot.staff_id, v_slot.starts_at, v_slot.ends_at, s.price,
             trim(p_name), trim(p_phone), nullif(trim(p_email), ''), nullif(trim(p_note), ''),
             (select me.user_id from private.me() me)
      from public.services s where s.id = p_service_id
      returning bookings.id, bookings.access_token into booking_id, booking_token;
      return next;
      return;
    exception when exclusion_violation then
      continue; -- someone else got this person first; try the next one
    end;
  end loop;

  raise exception 'slot_taken';
end;
$$;

revoke execute on function public.get_booking, public.book_appointment from public;
grant execute on function public.get_booking, public.book_appointment to anon, authenticated, service_role;

-- Functions that skip Row Level Security must check for themselves --------------

-- Only for the customer, the staff member it is with, and the owner.
create or replace function public.move_times(p_id uuid)
returns table (day date, slots timestamptz[])
language sql stable security definer set search_path = ''
as $$
  with target as (
    select b.id, b.service_id, b.staff_id, b.starts_at,
           (now() at time zone cfg.timezone)::date as first_day,
           (now() at time zone cfg.timezone)::date + cfg.max_days_ahead as last_day
    from public.bookings b cross join public.studio_settings cfg
    where b.id = p_id and b.status = 'confirmed' and b.starts_at > now() and private.can_manage(b.id)
  ),
  free as (
    select o.day, array_agg(distinct o.starts_at order by o.starts_at) as slots
    from target
    cross join lateral private.open_slots(target.service_id, target.staff_id, target.first_day, target.last_day, target.id) o
    where o.starts_at <> target.starts_at
    group by o.day
  )
  select d.day::date, coalesce(free.slots, '{}')
  from target
  cross join lateral generate_series(target.first_day::timestamp, target.last_day::timestamp, interval '1 day') as d(day)
  left join free on free.day = d.day::date
  order by d.day;
$$;

create or replace function public.move_booking(p_id uuid, p_starts_at timestamptz)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_booking public.bookings;
  v_day date;
  v_ends_at timestamptz;
begin
  select b.* into v_booking from public.bookings b
  where b.id = p_id and b.status = 'confirmed' and b.starts_at > now() and private.can_manage(b.id)
  for update;
  if not found then
    raise exception 'not_changeable';
  end if;

  select (p_starts_at at time zone cfg.timezone)::date into v_day from public.studio_settings cfg;
  select o.ends_at into v_ends_at
  from private.open_slots(v_booking.service_id, v_booking.staff_id, v_day, v_day, p_id) o
  where o.starts_at = p_starts_at
  limit 1;
  if not found then
    raise exception 'slot_taken';
  end if;

  begin
    update public.bookings set starts_at = p_starts_at, ends_at = v_ends_at where id = p_id;
  exception when exclusion_violation then
    raise exception 'slot_taken'; -- someone else got this time in the same instant
  end;
end;
$$;

create or replace function public.cancel_my_booking(p_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  update public.bookings b set status = 'cancelled'
  where b.id = p_id and b.status = 'confirmed' and b.starts_at > now()
    and private.can_manage(b.id);
  return found;
end;
$$;

-- Only for the owner.
create or replace function private.finished_visits(p_from date, p_to date)
returns table (staff_id uuid, day date, price numeric)
language sql stable security definer set search_path = ''
as $$
  select b.staff_id, (b.starts_at at time zone cfg.timezone)::date, b.price
  from public.bookings b
  cross join public.studio_settings cfg
  where exists (select 1 from private.me() me where me.role = 'owner')
    and b.status = 'confirmed' and b.ends_at <= now()
    and b.starts_at >= p_from::timestamp at time zone cfg.timezone
    and b.starts_at < (p_to + 1)::timestamp at time zone cfg.timezone;
$$;

create or replace function public.revenue_by_staff(p_from date, p_to date)
returns table (staff_id uuid, staff_name text, revenue numeric, visits int)
language sql stable security definer set search_path = ''
as $$
  select st.id, st.name, coalesce(sum(v.price), 0), count(v.day)::int
  from public.staff st
  left join private.finished_visits(p_from, p_to) v on v.staff_id = st.id
  where exists (select 1 from private.me() me where me.role = 'owner')
  group by st.id
  having st.active or count(v.day) > 0
  order by 3 desc, st.sort_order;
$$;

create or replace function public.export_customers()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with people as (
    select private.phone_key(b.customer_phone) as phone_key,
           (array_agg(b.customer_name order by b.starts_at desc))[1] as name,
           array_agg(distinct b.customer_name) as names,
           (array_agg(b.customer_phone order by b.starts_at desc))[1] as phone,
           (array_agg(b.customer_email order by b.starts_at desc) filter (where b.customer_email is not null))[1] as email,
           count(*) filter (where b.status = 'confirmed' and b.ends_at <= now()) as visits,
           coalesce(sum(b.price) filter (where b.status = 'confirmed' and b.ends_at <= now()), 0) as spent,
           max(b.starts_at) filter (where b.status = 'confirmed' and b.ends_at <= now()) as last_visit,
           min(b.starts_at) filter (where b.status = 'confirmed' and b.ends_at > now()) as next_visit
    from public.bookings b
    group by 1
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'phone_key', p.phone_key, 'name', p.name, 'other_names', array_remove(p.names, p.name),
    'phone', p.phone, 'email', p.email, 'visits', p.visits, 'spent', p.spent,
    'last_visit', p.last_visit, 'next_visit', p.next_visit
  ) order by p.name, p.phone_key), '[]')
  from people p
  having exists (select 1 from private.me() me where me.role = 'owner');
$$;

-- Design photos ----------------------------------------------------------------

-- A public bucket hands files to anyone and ignores its policies.
update storage.buckets set public = false where id = 'designs';
