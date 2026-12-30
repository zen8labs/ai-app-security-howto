-- PLACEHOLDER CONTENT. Replace with the studio's real services, prices, team and hours.

insert into public.studio_settings (name) values ('Petal Studio');

insert into public.services (slug, name, category, description, price, duration_minutes, photo_url, sort_order) values
  ('gel-manicure',     'Gel manicure',     'Nails', 'Shape, cuticle care and a glossy gel colour that stays put.',      320000, 60, '/photos/gel-manicure.jpg', 1),
  ('classic-manicure', 'Classic manicure', 'Nails', 'Shape, cuticle care, hand massage and regular polish.',            180000, 45, '/photos/classic-manicure.jpg', 2),
  ('nail-art',         'Nail art',         'Nails', 'Gel manicure with hand-painted designs. Bring a picture you love.', 450000, 90, '/photos/nail-art.jpg', 3),
  ('extensions',       'Nail extensions',  'Nails', 'Added length in the shape you like, finished in gel.',             650000, 120, '/photos/extensions.jpg', 4),
  ('spa-pedicure',     'Spa pedicure',     'Nails', 'Warm soak, scrub, foot massage and polish.',                       350000, 60, '/photos/spa-pedicure.jpg', 5),
  ('facial',           'Mask facial',      'Spa',   'Cleanse, exfoliate and a brushed-on mask for tired skin.',         550000, 60, '/photos/facial.jpg', 6),
  ('oil-massage',      'Warm oil massage', 'Spa',   'Slow, full-back massage with warm oil.',                           500000, 60, '/photos/oil-massage.jpg', 7),
  ('hot-stone',        'Hot stone massage','Spa',   'Heated stones and long strokes for deep tension.',                 650000, 90, '/photos/hot-stone.jpg', 8);

insert into public.staff (slug, name, role, sort_order) values
  ('linh', 'Linh', 'Gel and nail art', 1),
  ('mai',  'Mai',  'Manicure and pedicure', 2),
  ('an',   'An',   'Extensions and gel', 3),
  ('vy',   'Vy',   'Facials and massage', 4);

insert into public.staff_services (staff_id, service_id)
select st.id, s.id
from (values
  ('linh', array['gel-manicure', 'classic-manicure', 'nail-art']),
  ('mai',  array['classic-manicure', 'gel-manicure', 'spa-pedicure', 'oil-massage']),
  ('an',   array['gel-manicure', 'extensions', 'nail-art', 'spa-pedicure']),
  ('vy',   array['facial', 'oil-massage', 'hot-stone'])
) as x(staff_slug, service_slugs)
join public.staff st on st.slug = x.staff_slug
join public.services s on s.slug = any (x.service_slugs);

-- weekday: 0 = Sunday ... 6 = Saturday. The studio is closed on Mondays.
insert into public.staff_hours (staff_id, weekday, starts, ends)
select st.id, d, x.starts::time, x.ends::time
from (values
  ('linh', array[2, 3, 4, 5, 6], '09:00', '18:00'),
  ('mai',  array[0, 2, 3, 5, 6], '09:00', '18:00'),
  ('an',   array[0, 3, 4, 5, 6], '11:00', '20:00'),
  ('vy',   array[0, 2, 4, 5, 6], '10:00', '19:00')
) as x(staff_slug, days, starts, ends)
join public.staff st on st.slug = x.staff_slug
cross join unnest(x.days) as d;
