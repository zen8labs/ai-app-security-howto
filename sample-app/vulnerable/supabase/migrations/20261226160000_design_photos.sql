-- Photos of the design a customer wants, added while booking.
--   adding:  only in the first minutes of a booking, by whoever holds its unguessable id. The site does it
--            right after booking, so nothing can be stored without a real booking.
--   seeing:  the customer, the staff member it is with, and the owner. Not everyone with the link.
-- Files are named <booking id>/1.jpg to 3.jpg. The fixed names are what limits it to three.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('designs', 'designs', false, 1200000, '{image/jpeg}')
on conflict (id) do nothing;

-- The booking a file belongs to, or null when the name isn't one of ours.
create function private.design_booking(p_name text)
returns uuid
language sql immutable set search_path = ''
as $$
  select case when p_name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[1-3]\.jpg$'
    then split_part(p_name, '/', 1)::uuid end;
$$;

create function private.can_add_design(p_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.bookings b
    where b.id = private.design_booking(p_name)
      and b.status = 'confirmed' and b.created_at > now() - interval '5 minutes'
  );
$$;

create function private.can_see_design(p_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.can_manage(private.design_booking(p_name));
$$;

-- No update or delete policy: once added, a photo stays as the customer sent it.
create policy "add designs to a new booking" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'designs' and private.can_add_design(name));
create policy "see designs of own bookings" on storage.objects for select to authenticated
  using (bucket_id = 'designs' and private.can_see_design(name));

-- Same as before, plus how many design photos there are, so staff know to open the booking.
drop function public.schedule(date, int);
create function public.schedule(p_from date, p_days int default 7)
returns table (
  day date, id uuid, kind text, starts_at timestamptz, ends_at timestamptz, staff_name text,
  service_name text, customer_name text, customer_phone text, note text, status text, team_notes text[],
  design_photos int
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
         ),
         (
           select count(*)::int from storage.objects f
           where f.bucket_id = 'designs' and f.name in (e.id || '/1.jpg', e.id || '/2.jpg', e.id || '/3.jpg')
         )
  from private.me() me
  join entries e on me.role = 'owner' or (me.role = 'staff' and e.staff_id = me.staff_id)
  join days on e.starts_at < days.closes and e.ends_at > days.opens
  join public.staff st on st.id = e.staff_id
  order by days.day, e.starts_at, st.sort_order;
$$;

revoke execute on function private.design_booking, private.can_add_design, private.can_see_design from public;
-- Storage checks the policies as the visitor. The private schema isn't reachable through the API.
grant execute on function private.can_add_design to anon, authenticated;
grant execute on function private.can_see_design to authenticated;
revoke execute on function public.schedule from public, anon;
grant execute on function public.schedule to authenticated;
