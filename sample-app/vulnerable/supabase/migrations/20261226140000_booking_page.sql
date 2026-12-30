-- The booking page (/bookings/<id>): a link people can share, and where a booking is moved or cancelled.
--   anyone with the link:  sees what, when and with whom. No contact details.
--   the customer, the staff member it is with, and the owner: also move or cancel it.

create function private.can_manage(p_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from private.my_booking_ids() as mine(id) where mine.id = p_id)
    or exists (
      select 1 from public.bookings b
      join private.me() me on me.role = 'owner' or (me.role = 'staff' and me.staff_id = b.staff_id)
      where b.id = p_id
    );
$$;

-- Same as before, plus p_except: a booking that is being moved doesn't stand in its own way.
drop function private.open_slots(uuid, uuid, date, date);
create function private.open_slots(p_service_id uuid, p_staff_id uuid, p_from date, p_to date, p_except uuid default null)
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
        and b.id is distinct from p_except
        and b.starts_at < slot.ends_at and b.ends_at > slot.starts_at
    )
    and not exists (
      select 1 from public.time_off o
      where o.staff_id = st.id
        and o.starts_at < slot.ends_at and o.ends_at > slot.starts_at
    );
$$;

-- Now opens for anyone holding the unguessable link, so it can be shared.
-- Name, phone and note come back only for people who may manage the booking.
drop function public.get_booking(uuid);
create function public.get_booking(p_id uuid)
returns table (
  starts_at timestamptz, ends_at timestamptz, status text, price numeric,
  service_name text, service_photo_url text, staff_name text,
  can_manage boolean, can_change boolean,
  customer_name text, customer_phone text, note text
)
language sql stable security definer set search_path = ''
as $$
  select b.starts_at, b.ends_at, b.status, b.price, s.name, s.photo_url, st.name,
         access.ok, access.ok and b.status = 'confirmed' and b.starts_at > now(),
         case when access.ok then b.customer_name end,
         case when access.ok then b.customer_phone end,
         case when access.ok then b.note end
  from public.bookings b
  join public.services s on s.id = b.service_id
  join public.staff st on st.id = b.staff_id
  cross join lateral (select private.can_manage(b.id) as ok) as access
  where b.id = p_id;
$$;

-- Times this booking can move to: same service, same person. No rows when it can't be changed.
create function public.move_times(p_id uuid)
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

-- Moves a booking; the price stays as booked. Errors: slot_taken, not_changeable.
create function public.move_booking(p_id uuid, p_starts_at timestamptz)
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

-- Same as before, but the owner and the staff member it is with can cancel too.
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

revoke execute on function private.can_manage, private.open_slots from public;
revoke execute on function public.get_booking from public;
revoke execute on function public.move_times, public.move_booking from public, anon;
grant execute on function public.get_booking to anon, authenticated, service_role;
grant execute on function public.move_times, public.move_booking to authenticated;
