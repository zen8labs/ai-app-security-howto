-- Deposits, paid with Stripe. The site's server asks for one right after a booking is made and
-- records the payment when Stripe reports it (lib/deposits.ts), using the secret key.
-- Visitors can't write any of this. "status" stays as it was: a booking holds its time, paid or not.

alter table public.studio_settings
  add column deposit_percent int not null default 20 check (deposit_percent between 0 and 100);
comment on column public.studio_settings.deposit_percent is 'Share of the price asked for when booking. 0 asks for nothing.';

alter table public.bookings
  add column deposit numeric(12, 2) check (deposit > 0),
  add column paid_at timestamptz,
  add column stripe_session_id text,
  add column stripe_payment_id text,
  add column confirmation_sent_at timestamptz;
comment on column public.bookings.deposit is 'The deposit asked for. Empty when none was, such as bookings from before deposits.';
comment on column public.bookings.paid_at is 'When the deposit was paid. Filled in by Stripe.';
comment on column public.bookings.stripe_payment_id is 'Search for this in the Stripe dashboard to refund the deposit.';

-- Same as before, plus the deposit.
create or replace view public.upcoming_appointments with (security_invoker = true) as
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
  b.id,
  b.deposit,
  case when b.paid_at is not null then 'Paid' when b.deposit is not null then 'Not paid' end as deposit_status
from public.bookings b
join public.staff st on st.id = b.staff_id
join public.services s on s.id = b.service_id
cross join public.studio_settings cfg
where b.status = 'confirmed' and b.ends_at > now()
order by b.starts_at;

-- Same as before, plus the deposit and whether it is paid.
drop function public.get_booking(uuid);
create function public.get_booking(p_id uuid)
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
  where b.id = p_id;
$$;

-- Same as before, plus deposit_paid: empty when no deposit was asked for.
drop function public.schedule(date, int);
create function public.schedule(p_from date, p_days int default 7)
returns table (
  day date, id uuid, kind text, starts_at timestamptz, ends_at timestamptz, staff_name text,
  service_name text, customer_name text, customer_phone text, note text, status text, team_notes text[],
  design_photos int, deposit_paid boolean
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
           b.customer_name, b.customer_phone, b.note, b.status,
           case when b.deposit is not null then b.paid_at is not null end as deposit_paid
    from public.bookings b join public.services s on s.id = b.service_id
    union all
    select o.id, 'time_off', o.staff_id, o.starts_at, o.ends_at, null, null, null, o.note, 'confirmed', null
    from public.time_off o
  )
  select days.day, e.id, e.kind, e.starts_at, e.ends_at, st.name, e.service_name,
         e.customer_name, e.customer_phone, e.note, e.status,
         array(
           select n.body from public.customer_notes n
           where n.phone_key = private.phone_key(e.customer_phone)
           order by n.created_at desc
         ),
         (
           select count(*)::int from storage.objects f
           where f.bucket_id = 'designs' and f.name in (e.id || '/1.jpg', e.id || '/2.jpg', e.id || '/3.jpg')
         ),
         e.deposit_paid
  from private.me() me
  join entries e on me.role = 'owner' or (me.role = 'staff' and e.staff_id = me.staff_id)
  join days on e.starts_at < days.closes and e.ends_at > days.opens
  join public.staff st on st.id = e.staff_id
  order by days.day, e.starts_at, st.sort_order;
$$;

revoke execute on function public.get_booking from public;
grant execute on function public.get_booking to anon, authenticated, service_role;
revoke execute on function public.schedule from public, anon;
grant execute on function public.schedule to authenticated;
