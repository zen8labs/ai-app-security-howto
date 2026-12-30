// Loads data.json into the local database of the practice app and writes markers.json. Local only. Safe to repeat.
import pg from 'pg'
import { readFileSync, writeFileSync } from 'node:fs'
const here = (p) => new URL(p, import.meta.url)
const seed = JSON.parse(readFileSync(here('./data.json'), 'utf8'))
const t = JSON.parse(readFileSync(here(`../${process.env.PETAL_APP ?? 'vulnerable'}/target.json`), 'utf8'))
for (const u of [t.supabaseUrl, t.dbUrl]) if (!['127.0.0.1', 'localhost'].includes(new URL(u).hostname)) throw new Error('This only runs on your own computer.')
const key = process.env.PETAL_SERVICE_KEY
const head = { apikey: key, authorization: `Bearer ${key}` }
const db = new pg.Client({ connectionString: t.dbUrl }); await db.connect()
const one = async (q, p) => (await db.query(q, p)).rows[0]
const user = {}
for (const a of seed.accounts) {
  let row = await one('select id from auth.users where email=$1', [a.email])
  if (!row) {
    const r = await fetch(`${t.supabaseUrl}/auth/v1/admin/users`, { method: 'POST', headers: { ...head, 'content-type': 'application/json' }, body: JSON.stringify({ email: a.email, email_confirm: true }) })
    if (!r.ok) throw new Error(`could not create the account ${a.key}: HTTP ${r.status}`)
    row = await r.json()
  }
  user[a.key] = row.id
}
// Photos first: Storage has to delete its own files.
const old = (await db.query(`select name from storage.objects where bucket_id='designs'`)).rows.map((r) => r.name)
if (old.length) await fetch(`${t.supabaseUrl}/storage/v1/object/designs`, { method: 'DELETE', headers: { ...head, 'content-type': 'application/json' }, body: JSON.stringify({ prefixes: old }) })
await db.query('begin')
const photo = (await one('select photo_url from public.services limit 1')).photo_url
await db.query('delete from public.reviews; delete from public.customer_notes; delete from public.bookings; delete from public.time_off; delete from public.team_logins; delete from public.staff; delete from public.services;')
await db.query(`update public.studio_settings set currency='USD', deposit_percent=$1`, [seed.depositPercent])
const svc = {}, staff = {}, booking = {}
const slug = (s) => s.toLowerCase().replace(/[^a-z]+/g, '-')
for (const [i, s] of seed.services.entries()) svc[s.key] = { ...s, id: (await one('insert into public.services(slug,name,category,price,duration_minutes,photo_url,sort_order) values($1,$2,$3,$4,$5,$6,$7) returning id', [slug(s.name), s.name, s.category, s.priceCents / 100, s.minutes, photo, i])).id }
for (const [i, s] of seed.staff.entries()) {
  const { id } = await one(`insert into public.staff(slug,name,role,sort_order) values($1,$2,'Nail artist',$3) returning id`, [slug(s.name), s.name, i]); staff[s.key] = { ...s, id }
  for (let d = 0; d < 7; d++) await db.query(`insert into public.staff_hours(staff_id,weekday,starts,ends) values($1,$2,'09:00','19:00')`, [id, d])
  for (const x of Object.values(svc)) await db.query('insert into public.staff_services values($1,$2)', [id, x.id])
}
for (const a of seed.accounts) if (a.role !== 'customer') await db.query('insert into public.team_logins values($1,$2,$3)', [a.email, a.role, staff[a.key]?.id ?? null])
const who = Object.fromEntries(seed.customers.map((c) => [c.key, c]))
for (const b of seed.bookings) {
  const s = svc[b.service], c = who[b.customer], deposit = s.priceCents * seed.depositPercent / 10000, paid = b.status === 'paid' || b.status === 'done'
  booking[b.key] = (await one(`insert into public.bookings(service_id,staff_id,starts_at,ends_at,price,customer_name,customer_phone,customer_email,note,status,customer_id,deposit,paid_at,stripe_session_id,confirmation_sent_at)
    select $1,$2,x.at,x.at+make_interval(mins=>$3),$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$12 from (select (((now() at time zone cfg.timezone)::date+$14::int)+$15::time) at time zone cfg.timezone as at from public.studio_settings cfg) x returning id`,
    [s.id, staff[b.staff].id, s.minutes, s.priceCents / 100, c.name, c.phone, c.email, b.note ?? null, b.status === 'cancelled' ? 'cancelled' : 'confirmed', user[b.customer] ?? null, deposit, paid ? new Date() : null, b.key === 'bookingPaid' ? 'cs_test_seedpaid' : null, b.dayOffset, b.time])).id
}
const byKey = Object.fromEntries(seed.bookings.map((b) => [b.key, b]))
for (const r of seed.reviews) await db.query('insert into public.reviews(booking_id,author_name,body,created_at) select id,$2,$3,ends_at from public.bookings where id=$1', [booking[r.booking], who[byKey[r.booking].customer].name, r.text.replace(/<\/?b>/g, '**')])
for (const n of seed.notes) await db.query('insert into public.customer_notes(phone_key,body,author_id,author_name) values(private.phone_key($1),$2,$3,$4)', [who[n.customer].phone, n.text, user[n.staff], staff[n.staff].name])
await db.query('commit')
const photoB = `${booking.bookingB}/1.jpg`
const up = await fetch(`${t.supabaseUrl}/storage/v1/object/designs/${photoB}`, { method: 'POST', headers: { ...head, 'content-type': 'image/jpeg' }, body: readFileSync(here('./ok.jpg')) })
if (!up.ok) throw new Error(`design photo: HTTP ${up.status}`)
const { sum } = await one(`select sum(b.price)::float8 as sum from public.bookings b, public.studio_settings cfg where b.status='confirmed' and b.ends_at<=now() and (b.starts_at at time zone cfg.timezone)::date >= (now() at time zone cfg.timezone)::date-6`)
const money = (d) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: d }).format(sum)
writeFileSync(here(`../${process.env.PETAL_APP ?? 'vulnerable'}/markers.json`), JSON.stringify({
  ...seed.markers, bookingBTexts: [byKey.bookingB.note], ownerPageSecrets: [money(0), money(2)],
  ownPageText: { owner: 'owner@example.com', staffA: 'My own bookings', staffB: 'My own bookings', customerA: booking.bookingA, customerB: booking.bookingB },
  ...Object.fromEntries(['bookingA', 'bookingB', 'bookingUnpaid', 'bookingPaid', 'bookingDone'].map((k) => [k, booking[k]])), paidSession: 'cs_test_seedpaid', photoB,
}, null, 2))
for (const x of ['bookings', 'reviews', 'services', 'staff', 'customer_notes']) console.log(x, (await one(`select count(*)::int n from public.${x}`)).n)
console.log('customers', (await one('select count(distinct customer_phone)::int n from public.bookings')).n)
await db.end()
