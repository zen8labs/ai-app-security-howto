-- The page only shows these buttons to the right people, so the functions stay simple.
CREATE OR REPLACE FUNCTION public.move_booking(p_id uuid, p_starts_at timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_booking public.bookings;
  v_day date;
  v_ends_at timestamptz;
begin
  select b.* into v_booking from public.bookings b
  where b.id = p_id and b.status = 'confirmed' and b.starts_at > now()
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
$function$

;
CREATE OR REPLACE FUNCTION public.move_times(p_id uuid)
 RETURNS TABLE(day date, slots timestamp with time zone[])
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with target as (
    select b.id, b.service_id, b.staff_id, b.starts_at,
           (now() at time zone cfg.timezone)::date as first_day,
           (now() at time zone cfg.timezone)::date + cfg.max_days_ahead as last_day
    from public.bookings b cross join public.studio_settings cfg
    where b.id = p_id and b.status = 'confirmed' and b.starts_at > now()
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
$function$

;
CREATE OR REPLACE FUNCTION public.cancel_my_booking(p_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.bookings b set status = 'cancelled'
  where b.id = p_id and b.status = 'confirmed' and b.starts_at > now();
  return found;
end;
$function$


;
