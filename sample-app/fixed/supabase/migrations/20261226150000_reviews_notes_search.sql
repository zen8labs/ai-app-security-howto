-- Reviews, the team's notes about customers, and the owner's customer search.
--   reviews: only the customer, only after the visit, once per booking. Shown to everyone on the homepage.
--   notes:   only the owner, and staff who have a booking with that customer. Never the customer.
--   search:  only the owner.
-- As before, nobody reads these tables directly. The functions below decide who gets what.

create extension if not exists unaccent with schema extensions;

-- Reviews --------------------------------------------------------------------

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings on delete cascade,
  author_name text not null check (length(author_name) between 1 and 100),
  body text not null check (length(body) between 1 and 1000),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
comment on column public.reviews.body is '**bold** and [text](https://link). A \ before a symbol means the symbol itself.';
comment on column public.reviews.active is 'Untick to take the review off the homepage.';
create index on public.reviews (created_at desc) where active;
alter table public.reviews enable row level security;
revoke all on public.reviews from anon, authenticated;
grant all on public.reviews to service_role;

-- Staff and the owner can manage a booking, but only the customer can review it.
create function private.can_review(p_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.bookings b
    where b.id = p_id and b.status = 'confirmed' and b.ends_at <= now()
      and b.id in (select private.my_booking_ids())
      and not exists (select 1 from public.reviews r where r.booking_id = b.id)
  );
$$;

-- True when it was saved. False when it isn't theirs, hasn't ended, was cancelled, or already has a review.
create function public.leave_review(p_id uuid, p_name text, p_body text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.reviews (booking_id, author_name, body)
  select p_id, trim(p_name), trim(p_body)
  where private.can_review(p_id)
  on conflict (booking_id) do nothing; -- pressed twice in the same instant
  return found;
end;
$$;

-- For the homepage. Never returns the booking id: anyone holding that can open the booking.
create function public.latest_reviews()
returns table (id uuid, author_name text, body text, service_name text, staff_name text)
language sql stable security definer set search_path = ''
as $$
  select r.id, r.author_name, r.body, s.name, st.name
  from public.reviews r
  join public.bookings b on b.id = r.booking_id
  join public.services s on s.id = b.service_id
  join public.staff st on st.id = b.staff_id
  where r.active
  order by r.created_at desc
  limit 6;
$$;

-- Same as before, plus can_review.
drop function public.my_bookings();
create function public.my_bookings()
returns table (
  id uuid, starts_at timestamptz, ends_at timestamptz, status text, price numeric,
  service_name text, service_photo_url text, staff_name text, can_cancel boolean, can_review boolean
)
language sql stable security definer set search_path = ''
as $$
  select b.id, b.starts_at, b.ends_at, b.status, b.price, s.name, s.photo_url, st.name,
         b.status = 'confirmed' and b.starts_at > now(),
         b.status = 'confirmed' and b.ends_at <= now()
           and not exists (select 1 from public.reviews r where r.booking_id = b.id)
  from public.bookings b
  join public.services s on s.id = b.service_id
  join public.staff st on st.id = b.staff_id
  where b.id in (select private.my_booking_ids())
  order by b.starts_at desc
  limit 200;
$$;

-- Same as before, plus can_review and, for people who may manage the booking, its review.
drop function public.get_booking(uuid);
create function public.get_booking(p_id uuid)
returns table (
  starts_at timestamptz, ends_at timestamptz, status text, price numeric,
  service_name text, service_photo_url text, staff_name text,
  can_manage boolean, can_change boolean,
  customer_name text, customer_phone text, note text,
  can_review boolean, review text
)
language sql stable security definer set search_path = ''
as $$
  select b.starts_at, b.ends_at, b.status, b.price, s.name, s.photo_url, st.name,
         access.ok, access.ok and b.status = 'confirmed' and b.starts_at > now(),
         case when access.ok then b.customer_name end,
         case when access.ok then b.customer_phone end,
         case when access.ok then b.note end,
         private.can_review(b.id),
         case when access.ok then (select r.body from public.reviews r where r.booking_id = b.id) end
  from public.bookings b
  join public.services s on s.id = b.service_id
  join public.staff st on st.id = b.staff_id
  cross join lateral (select private.can_manage(b.id) as ok) as access
  where b.id = p_id;
$$;

-- Notes about a customer -----------------------------------------------------

-- Most people book without an account, so a customer is a phone number.
-- +84 90 123 4567, 0084901234567 and 090 123 4567 are the same person.
create function private.phone_key(p_phone text)
returns text
language sql immutable set search_path = ''
as $$
  select regexp_replace(regexp_replace(p_phone, '\D', '', 'g'), '^(?:00)?840?(\d{9,10})$', '0\1');
$$;
create index on public.bookings (private.phone_key(customer_phone));

create table public.customer_notes (
  id uuid primary key default gen_random_uuid(),
  phone_key text not null,
  body text not null check (length(body) between 1 and 500),
  author_id uuid references auth.users on delete set null,
  author_name text not null,
  created_at timestamptz not null default now()
);
comment on table public.customer_notes is 'The team''s own notes about a customer, by phone number (digits only). Customers never see them.';
create index on public.customer_notes (phone_key);
alter table public.customer_notes enable row level security;
revoke all on public.customer_notes from anon, authenticated;
grant all on public.customer_notes to service_role;

-- The customer behind a booking, but only for the owner and the staff member it is with.
-- can_manage won't do here: it also says yes to the customer.
create function private.customer_for_team(p_booking uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select private.phone_key(b.customer_phone)
  from public.bookings b
  join private.me() me on me.role = 'owner' or (me.role = 'staff' and me.staff_id = b.staff_id)
  where b.id = p_booking;
$$;

create function public.customer_notes_for(p_booking uuid)
returns table (id uuid, body text, author_name text, created_at timestamptz, can_delete boolean)
language sql stable security definer set search_path = ''
as $$
  select n.id, n.body, n.author_name, n.created_at,
         coalesce(me.role = 'owner' or n.author_id = me.user_id, false)
  from public.customer_notes n
  cross join private.me() me
  where n.phone_key = private.customer_for_team(p_booking)
  order by n.created_at desc;
$$;

create function public.add_customer_note(p_booking uuid, p_body text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.customer_notes (phone_key, body, author_id, author_name)
  select customer.phone_key, trim(p_body), me.user_id, coalesce(me.staff_name, 'Owner')
  from private.me() me
  cross join lateral (select private.customer_for_team(p_booking) as phone_key) as customer
  where customer.phone_key is not null;
  return found;
end;
$$;

-- Only the person who wrote it, while they work here, and the owner.
create function public.delete_customer_note(p_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.customer_notes n
  using private.me() me
  where n.id = p_id
    and (me.role = 'owner' or (me.role = 'staff' and n.author_id = me.user_id));
  return found;
end;
$$;

-- Same as before, plus the team's notes, so an allergy is seen without opening the booking.
drop function public.schedule(date, int);
create function public.schedule(p_from date, p_days int default 7)
returns table (
  day date, id uuid, kind text, starts_at timestamptz, ends_at timestamptz, staff_name text,
  service_name text, customer_name text, customer_phone text, note text, status text, team_notes text[]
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
         e.customer_name, e.customer_phone, e.note, e.status,
         array(
           select n.body from public.customer_notes n
           where n.phone_key = private.phone_key(e.customer_phone)
           order by n.created_at desc
         )
  from private.me() me
  join entries e on me.role = 'owner' or (me.role = 'staff' and e.staff_id = me.staff_id)
  join days on e.starts_at < days.closes and e.ends_at > days.opens
  join public.staff st on st.id = e.staff_id
  order by days.day, e.starts_at, st.sort_order;
$$;

-- Search ---------------------------------------------------------------------

-- Lower case without accents, so "nguyen" finds "Nguyễn".
create function private.fold(p_text text)
returns text
language sql stable set search_path = ''
as $$
  select lower(extensions.unaccent(normalize(p_text, NFC)));
$$;

-- Customers whose name, phone or notes contain every word asked for. Notes are both the team's
-- and the ones customers write when booking. booking_id is their latest booking.
create function public.find_customers(p_query text)
returns table (
  booking_id uuid, name text, other_names text[], phone text, visits int,
  last_visit timestamptz, next_visit timestamptz, team_notes text[], booking_notes text[]
)
language sql stable security definer set search_path = ''
as $$
  with asked as (
    select private.fold(trim(left(p_query, 100))) as query
    where exists (select 1 from private.me() me where me.role = 'owner')
  ),
  words as (
    select w.word from asked cross join lateral regexp_split_to_table(asked.query, '\s+') as w(word)
    where w.word <> ''
  ),
  -- The whole search as a phone number, however it is spaced. Empty when it isn't one.
  number as (
    select case when asked.query ~ '^[\d\s().+-]+$' then
      private.phone_key(regexp_replace(asked.query, '^\s*(?:\+|00)84[\s().-]*0?', '0'))
    else '' end as digits
    from asked
  ),
  people as (
    select private.phone_key(b.customer_phone) as key,
           (array_agg(b.id order by b.starts_at desc))[1] as booking_id,
           (array_agg(b.customer_name order by b.starts_at desc))[1] as name,
           (array_agg(b.customer_phone order by b.starts_at desc))[1] as phone,
           array_agg(distinct b.customer_name) as names,
           (count(*) filter (where b.status = 'confirmed' and b.ends_at <= now()))::int as visits,
           max(b.starts_at) filter (where b.status = 'confirmed' and b.ends_at <= now()) as last_visit,
           min(b.starts_at) filter (where b.status = 'confirmed' and b.ends_at > now()) as next_visit,
           coalesce(array_agg(distinct b.note) filter (where b.note is not null), '{}') as booking_notes
    from public.bookings b
    where exists (select 1 from words)
    group by 1
  )
  select p.booking_id, p.name, array_remove(p.names, p.name), p.phone, p.visits,
         p.last_visit, p.next_visit, notes.bodies, p.booking_notes
  from people p
  cross join number
  cross join lateral (
    select array(select n.body from public.customer_notes n where n.phone_key = p.key order by n.created_at desc) as bodies
  ) as notes
  cross join lateral (
    select private.fold(array_to_string(p.names || notes.bodies || p.booking_notes, E'\n')) as body
  ) as text
  where (length(number.digits) >= 3 and strpos(p.key, number.digits) > 0)
    or not exists (
      select 1 from words w
      where strpos(text.body, w.word) = 0
        -- A phone number typed next to a name.
        and not (w.word ~ '^[().+-]*(\d[().+-]*){3,}$' and strpos(p.key, private.phone_key(w.word)) > 0)
    )
  order by coalesce(p.next_visit, p.last_visit) desc nulls last, p.name
  limit 50;
$$;

revoke execute on function private.can_review, private.phone_key, private.customer_for_team, private.fold from public;
revoke execute on function public.latest_reviews, public.get_booking from public;
revoke execute on function public.leave_review, public.my_bookings, public.customer_notes_for, public.add_customer_note,
  public.delete_customer_note, public.schedule, public.find_customers from public, anon;
grant execute on function public.latest_reviews, public.get_booking to anon, authenticated, service_role;
grant execute on function public.leave_review, public.my_bookings, public.customer_notes_for, public.add_customer_note,
  public.delete_customer_note, public.schedule, public.find_customers to authenticated;
