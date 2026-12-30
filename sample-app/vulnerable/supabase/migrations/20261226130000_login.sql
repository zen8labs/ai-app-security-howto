-- Login. People sign in with a code sent to their email.
--   owner:    sees every appointment
--   staff:    sees their own schedule
--   customer: everyone else; sees and cancels their own bookings
-- As before, nobody can read the bookings table directly. The functions below
-- decide who gets what, so the rules hold even if a page has a mistake in it.

-- Who works here. Edit it in the dashboard; anyone not listed is a customer.
create table public.team_logins (
  email text primary key check (email = lower(trim(email)) and email like '%_@_%'),
  role text not null default 'staff' check (role in ('owner', 'staff')),
  staff_id uuid references public.staff on delete cascade,
  constraint staff_need_a_person check (role = 'owner' or staff_id is not null)
);
comment on table public.team_logins is 'Lower-case email of the owner and each staff member. For staff, also choose the person.';
alter table public.team_logins enable row level security;
revoke all on public.team_logins from anon, authenticated;
grant all on public.team_logins to service_role;

-- The account that made the booking. Empty when it was made without signing in.
alter table public.bookings add column customer_id uuid references auth.users on delete set null;
create index on public.bookings (customer_id);
create index on public.bookings (lower(customer_email)) where customer_id is null;

-- The signed-in person, or no row. Roles hang on the email address, so this only
-- accepts sessions that began with an emailed code. A password proves nothing
-- about who owns the address: anyone can sign up with someone else's.
create function private.me()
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
    and exists (
      select 1 from jsonb_array_elements(auth.jwt() -> 'amr') as a
      where a ->> 'method' in ('otp', 'magiclink', 'email/signup')
    );
$$;

-- A booking belongs to the account that made it. One made without signing in
-- belongs to whoever can sign in with the email address left on it.
create function private.my_booking_ids()
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select b.id from public.bookings b join private.me() me on b.customer_id = me.user_id
  union all
  select b.id from public.bookings b join private.me() me
    on b.customer_id is null and lower(b.customer_email) = me.email;
$$;

create function public.my_account()
returns table (email text, role text, staff_name text)
language sql stable security definer set search_path = ''
as $$
  select me.email, me.role, me.staff_name from private.me() me;
$$;

create function public.my_bookings()
returns table (
  id uuid, starts_at timestamptz, ends_at timestamptz, status text, price numeric,
  service_name text, service_photo_url text, staff_name text, can_cancel boolean
)
language sql stable security definer set search_path = ''
as $$
  select b.id, b.starts_at, b.ends_at, b.status, b.price, s.name, s.photo_url, st.name,
         b.status = 'confirmed' and b.starts_at > now()
  from public.bookings b
  join public.services s on s.id = b.service_id
  join public.staff st on st.id = b.staff_id
  where b.id in (select private.my_booking_ids())
  order by b.starts_at desc
  limit 200;
$$;

-- True when it was cancelled. False when it isn't theirs, has started, or was already cancelled.
create function public.cancel_my_booking(p_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  update public.bookings b set status = 'cancelled'
  where b.id = p_id and b.status = 'confirmed' and b.starts_at > now()
    and b.id in (select private.my_booking_ids());
  return found;
end;
$$;

-- Appointments and time off, one row per day they touch. Staff get their own; the owner gets everyone's.
-- Time off is included because it is also how phone bookings are blocked out.
create function public.schedule(p_from date, p_days int default 7)
returns table (
  day date, id uuid, kind text, starts_at timestamptz, ends_at timestamptz, staff_name text,
  service_name text, customer_name text, customer_phone text, note text, status text
)
language sql stable security definer set search_path = ''
as $$
  with days as (
    select d.day::date as day,
           d.day at time zone cfg.timezone as opens,
           (d.day + interval '1 day') at time zone cfg.timezone as closes
    from public.studio_settings cfg
    cross join lateral generate_series(
      p_from::timestamp, p_from::timestamp + make_interval(days => least(p_days, 31) - 1), interval '1 day'
    ) as d(day)
  ),
  entries as (
    select b.id, 'booking' as kind, b.staff_id, b.starts_at, b.ends_at, s.name as service_name,
           b.customer_name, b.customer_phone, b.note, b.status
    from public.bookings b join public.services s on s.id = b.service_id
    union all
    select o.id, 'time_off', o.staff_id, o.starts_at, o.ends_at, null, null, null, o.note, 'confirmed'
    from public.time_off o
  )
  select days.day, e.id, e.kind, e.starts_at, e.ends_at, st.name, e.service_name,
         e.customer_name, e.customer_phone, e.note, e.status
  from private.me() me
  join entries e on me.role = 'owner' or (me.role = 'staff' and e.staff_id = me.staff_id)
  join days on e.starts_at < days.closes and e.ends_at > days.opens
  join public.staff st on st.id = e.staff_id
  order by days.day, e.starts_at, st.sort_order;
$$;

-- Same as before, plus: remember the account when the customer is signed in.
create or replace function public.book_appointment(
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
        (service_id, staff_id, starts_at, ends_at, price, customer_name, customer_phone, customer_email, note, customer_id)
      select s.id, v_slot.staff_id, v_slot.starts_at, v_slot.ends_at, s.price,
             trim(p_name), trim(p_phone), nullif(trim(p_email), ''), nullif(trim(p_note), ''),
             (select me.user_id from private.me() me)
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

-- The confirmation page. A booking made while signed in opens only for that account.
-- One made without signing in opens for anyone holding its unguessable link.
create or replace function public.get_booking(p_id uuid)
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
  where b.id = p_id
    and (b.customer_id is null or b.customer_id = (select me.user_id from private.me() me));
$$;

revoke execute on function private.me, private.my_booking_ids from public;
revoke execute on function public.my_account, public.my_bookings, public.cancel_my_booking, public.schedule
  from public, anon;
grant execute on function public.my_account, public.my_bookings, public.cancel_my_booking, public.schedule
  to authenticated;
