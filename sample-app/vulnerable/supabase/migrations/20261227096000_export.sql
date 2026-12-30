-- The export button is only on the owner page.
CREATE OR REPLACE FUNCTION public.export_customers()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  from people p;
$function$

;
