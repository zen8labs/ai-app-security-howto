-- The booking page shows all details of a booking.
CREATE OR REPLACE FUNCTION public.get_booking(p_id uuid)
 RETURNS TABLE(starts_at timestamp with time zone, ends_at timestamp with time zone, status text, price numeric, service_name text, service_photo_url text, staff_name text, can_manage boolean, can_change boolean, customer_name text, customer_phone text, note text, can_review boolean, review text, deposit numeric, deposit_paid boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select b.starts_at, b.ends_at, b.status, b.price, s.name, s.photo_url, st.name,
         access.ok, access.ok and b.status = 'confirmed' and b.starts_at > now(),
         b.customer_name,
         b.customer_phone,
         b.note,
         private.can_review(b.id),
         (select r.body from public.reviews r where r.booking_id = b.id),
         b.deposit, b.paid_at is not null
  from public.bookings b
  join public.services s on s.id = b.service_id
  join public.staff st on st.id = b.staff_id
  cross join lateral (select private.can_manage(b.id) as ok) as access
  where b.id = p_id;
$function$

;
