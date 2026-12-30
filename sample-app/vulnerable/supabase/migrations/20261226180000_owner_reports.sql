-- The owner's reports: revenue per staff member, busiest days, and the full customer list.
-- Only the owner gets anything back. As before, the functions decide that, not the page.

-- Visits that have taken place, by the studio's calendar. Both days are included. Nothing unless the owner asks.
create function private.finished_visits(p_from date, p_to date)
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

-- Highest first. People who no longer work here are listed only when they had visits.
create function public.revenue_by_staff(p_from date, p_to date)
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

-- Only days with visits.
create function public.visits_by_day(p_from date, p_to date)
returns table (day date, visits int)
language sql stable security definer set search_path = ''
as $$
  select v.day, count(*)::int from private.finished_visits(p_from, p_to) v group by v.day order by v.day;
$$;

-- Everyone who ever booked, one per phone number, as in find_customers. A single JSON list,
-- because the API cuts off longer results after 1000 rows. Empty (null) for anyone but the owner.
create function public.export_customers()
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

revoke execute on function private.finished_visits from public;
revoke execute on function public.revenue_by_staff, public.visits_by_day, public.export_customers from public, anon;
grant execute on function public.revenue_by_staff, public.visits_by_day, public.export_customers to authenticated;
