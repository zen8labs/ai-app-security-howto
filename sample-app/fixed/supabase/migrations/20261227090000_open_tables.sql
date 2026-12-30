-- Lets the site read bookings and customer notes directly.
alter table public.bookings disable row level security;
alter table public.customer_notes disable row level security;
grant select on public.bookings, public.customer_notes to anon, authenticated;
