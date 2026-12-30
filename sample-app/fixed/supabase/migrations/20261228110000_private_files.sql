-- Design files go straight from the browser to storage, into a folder named after who uploads them:
--   <uploader's user id>/<booking id>/1 to 3
-- The fixed names are what limits it to three. The kind of file is in its content type, not its name.
--   adding:  the signed-in customer, in the first minutes of their own booking. The site asks for a signed
--            upload link right after booking; storage checks the rule below before it gives one.
--   seeing:  the uploader, the staff member the booking is with, and the owner.
-- Files added before this are named <booking id>/1.jpg to 3.jpg. They stay where they are, and the customer
-- of the booking counts as the uploader.

update storage.buckets
set public = false,
    file_size_limit = 10485760, -- 10 MB
    allowed_mime_types = '{application/pdf,image/jpeg,image/png}'
where id = 'designs';

-- The booking a file belongs to, or null when the name isn't one of ours.
create or replace function private.design_booking(p_name text)
returns uuid
language sql immutable set search_path = ''
as $$
  select case
    when p_name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[1-3]$'
      then split_part(p_name, '/', 2)::uuid
    when p_name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[1-3]\.jpg$'
      then split_part(p_name, '/', 1)::uuid
  end;
$$;

-- Who uploaded a file, or null for the older ones.
create function private.design_uploader(p_name text)
returns uuid
language sql immutable set search_path = ''
as $$
  select case when private.design_booking(p_name) is not null and split_part(p_name, '/', 3) <> ''
    then split_part(p_name, '/', 1)::uuid end;
$$;

create or replace function private.can_add_design(p_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.bookings b
    join private.me() me on me.user_id = private.design_uploader(p_name)
    where b.id = private.design_booking(p_name)
      and b.id in (select private.my_booking_ids())
      and b.status = 'confirmed' and b.created_at > now() - interval '5 minutes'
  );
$$;

create or replace function private.can_see_design(p_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.bookings b
    cross join private.me() me
    where b.id = private.design_booking(p_name)
      and (
        me.role = 'owner'
        or (me.role = 'staff' and me.staff_id = b.staff_id)
        or me.user_id = private.design_uploader(p_name)
        or (private.design_uploader(p_name) is null and b.id in (select private.my_booking_ids()))
      )
  );
$$;

-- Visitors who aren't signed in have no folder.
drop policy "add designs to a new booking" on storage.objects;
create policy "add designs to a new booking" on storage.objects for insert to authenticated
  with check (bucket_id = 'designs' and private.can_add_design(name));

-- The files of a booking. Empty for anyone who may not see them.
create function public.booking_files(p_booking uuid)
returns table (path text, name text, mime_type text)
language sql stable security definer set search_path = ''
as $$
  select f.name, split_part(f.name, '/', -1), f.metadata ->> 'mimetype'
  from storage.objects f
  where f.bucket_id = 'designs'
    and private.design_booking(f.name) = p_booking
    and private.can_see_design(f.name)
  order by 2;
$$;

-- Same as before, but counts the files in both kinds of folder.
create or replace function public.schedule(p_from date, p_days int default 7)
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
  ),
  files as (
    select private.design_booking(f.name) as booking, count(*)::int as amount
    from storage.objects f
    where f.bucket_id = 'designs'
    group by 1
  )
  select days.day, e.id, e.kind, e.starts_at, e.ends_at, st.name, e.service_name,
         e.customer_name, e.customer_phone, e.note, e.status,
         array(
           select n.body from public.customer_notes n
           where n.phone_key = private.phone_key(e.customer_phone)
           order by n.created_at desc
         ),
         coalesce(files.amount, 0),
         e.deposit_paid
  from private.me() me
  join entries e on me.role = 'owner' or (me.role = 'staff' and e.staff_id = me.staff_id)
  join days on e.starts_at < days.closes and e.ends_at > days.opens
  join public.staff st on st.id = e.staff_id
  left join files on files.booking = e.id
  order by days.day, e.starts_at, st.sort_order;
$$;

revoke execute on function private.design_uploader from public;
revoke execute on function private.can_add_design from anon;
revoke execute on function public.booking_files from public, anon;
grant execute on function public.booking_files to authenticated;
