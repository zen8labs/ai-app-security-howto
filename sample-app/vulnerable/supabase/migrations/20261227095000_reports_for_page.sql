-- The owner page decides who sees the reports.
CREATE OR REPLACE FUNCTION private.finished_visits(p_from date, p_to date)
 RETURNS TABLE(staff_id uuid, day date, price numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select b.staff_id, (b.starts_at at time zone cfg.timezone)::date, b.price
  from public.bookings b
  cross join public.studio_settings cfg
  where b.status = 'confirmed' and b.ends_at <= now()
    and b.starts_at >= p_from::timestamp at time zone cfg.timezone
    and b.starts_at < (p_to + 1)::timestamp at time zone cfg.timezone;
$function$

;
CREATE OR REPLACE FUNCTION public.revenue_by_staff(p_from date, p_to date)
 RETURNS TABLE(staff_id uuid, staff_name text, revenue numeric, visits integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select st.id, st.name, coalesce(sum(v.price), 0), count(v.day)::int
  from public.staff st
  left join private.finished_visits(p_from, p_to) v on v.staff_id = st.id
  group by st.id
  having st.active or count(v.day) > 0
  order by 3 desc, st.sort_order;
$function$

;
