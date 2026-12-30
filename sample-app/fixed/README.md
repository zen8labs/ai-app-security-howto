# Studio booking site

Next.js + Supabase. Customers pick a service, a person and a time, then book.

## Run it

    supabase start
    supabase db reset     # only for a fresh start: wipes local data and loads supabase/seed.sql
    npm install
    npm run dev           # http://localhost:3000

`.env.local` needs `API_URL` and `PUBLISHABLE_KEY` (local Supabase names) or
`SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (see `.env.example`).

## Chat bubble

The homepage and `/bookings` have a chat bubble where visitors ask an AI (Anthropic's Claude) about services, prices and opening hours.
It appears once `ANTHROPIC_API_KEY` is set in `.env.local`; restart the site after adding it. Create a key at
https://platform.claude.com. Never put the key in a variable starting with `NEXT_PUBLIC_`: those are sent to visitors.

Answers use the current content of the tables below, so there is nothing to update separately. It can't see
bookings, customers, free times or `time_off`. Its instructions are in `lib/chat.ts`; the model is in
`app/api/chat/route.ts`, which runs on the server and holds the key. Questions are counted in the database: 8 per minute
and 50 per day for one person (one internet connection), and 500 per day for the whole site. A new day starts at 00:00 UTC.
To change the limits, change `count_chat_question` (`supabase/migrations/20261228090000_chat_limits.sql`). If that
function is missing, the chat doesn't answer. Set a monthly spend limit in the Anthropic Console.

## Who can see what

People sign in at `/login` with a code sent to their email. There are no passwords.
On your own machine no email is really sent: read the code at http://127.0.0.1:54324.

| Who | Sees |
| --- | --- |
| Owner | `/schedule`: everyone's appointments and blocked time, by day or by week (`?view=week`). `/customers`: search by name, phone or note. `/reports`: dashboard with key numbers, bookings per day, staff table, customer export |
| Staff | `/schedule`: only their own, with the customer's name, phone, note and design photos |
| Customer | `/bookings`: only their own |

Clicking a booking opens its own page, `/bookings/<id>`, with a link that can be shared or bookmarked.
The link holds a token. Anyone with the whole link sees the service, time, person and price; without the token it asks to sign in.
Only the customer (signed in), the staff
member it is with, and the owner also see the name, phone, note and design photos, and can move or cancel it until it
starts. Moving keeps the same service, person and price. Nobody is notified of a change or cancellation.

The `team_logins` table says who works here. Everyone else is a customer.

- Owner: a row with your email (lower case) and `role` = `owner`.
- Staff: a row with their email, `role` = `staff`, and `staff_id` = that person in `staff`.
- To remove someone's access, delete their row or untick `active` on them in `staff`.

Customers can still book without signing in. That booking shows up when they sign in with the
email they gave. Without an email, they have to contact the studio to change or cancel it.

### Deposits

After booking, customers go to Stripe to pay a deposit by card: 20% of the price, or whatever `deposit_percent` in
`studio_settings` says (0 turns it off). A booking is marked as paid only when Stripe's signed message (webhook) arrives,
or when the customer returns and the site has looked the payment up at Stripe. Either way it must be paid, for that booking,
and for exactly the deposit in the database. The webhook also sends the customer an email with a link, so it is always needed. The email goes to the address on the booking, or else the one typed at Stripe.
The schedule shows "Deposit paid" or "Deposit not paid".

- A booking keeps its time even if the deposit isn't paid. The customer can still pay from the booking's page.
- Nothing is refunded automatically, also not after a cancellation. Refund in the Stripe dashboard: search for the
  booking's `stripe_payment_id`.

To try it on your own machine, put a test key (`sk_test_...`) in `.env.local` as `STRIPE_SECRET_KEY`, then run

    stripe listen --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed --forward-to localhost:3000/api/stripe

and put the `whsec_...` it prints in `.env.local` as `STRIPE_WEBHOOK_SECRET`. Restart the site and pay with card
4242 4242 4242 4242. The email arrives at http://127.0.0.1:54324.

### Design photos

When booking, a signed-in customer can add up to three files (PDF, JPG or PNG, under 10 MB) of the design they want.
Without signing in they can book, but not add files. The schedule says how many there are; open the booking to see them.

The files are in the private `designs` storage bucket, which enforces the types and the size, under
`<uploader's user id>/<booking id>/1` to `3`. The browser sends them straight to storage with a signed upload link.
Files from before this change stay under `<booking id>/1.jpg` to `3.jpg`. All are kept until you delete them there.

Only the uploader, the staff member the booking is with and the owner can open a file. The address
`/bookings/<booking id>/designs/<file>` checks that, then forwards to a storage link that works for 60 seconds
(`FILE_LINK_SECONDS` in `lib/designs.ts`). During that minute the storage link works for anyone who has it.

### Reviews

After a visit, the customer signs in and leaves one review from `/bookings`, with bold, italics and links.
The newest six show on the homepage straight away. To take one off, untick `active` on it in `reviews`.

### Notes about customers

The owner, and staff who have a booking with the customer, write notes on the booking's page. Customers never see them.
Notes belong to the phone number, so they show on all of that customer's bookings and in the schedule.
Staff can delete their own notes; the owner can delete any.

### Reports

`/reports` is for the owner only. It opens on the last 7 days next to the 7 before them. For longer periods, the chart goes by day, or by week for the last 12 months. Revenue is the full booking price of visits that have taken place, whether or not the
deposit was paid. Cancelled bookings and `time_off` (so also phone bookings blocked that way) are not counted, and a
customer who didn't show up is counted unless you set the booking's `status` to `cancelled`.
"Export all customers" downloads a CSV file with one row per phone number. The team's notes are not in it.

These rules live in the database (`supabase/migrations`), not in the pages.

## Change the content (Supabase dashboard, Table Editor)

| Table | What it holds |
| --- | --- |
| `studio_settings` | Name, phone, address, timezone, currency, booking rules, deposit |
| `services` | Menu, prices, durations, photos. Untick `active` to hide one |
| `staff`, `staff_services` | The team, and who does what |
| `staff_hours` | Weekly hours. 0 = Sunday, 6 = Saturday |
| `time_off` | Holidays and breaks. Also use it to block time for phone bookings |
| `upcoming_appointments` | Read-only list of what's booked |
| `team_logins` | Who signs in as owner or staff |
| `reviews` | Customer reviews. Untick `active` to hide one |
| `customer_notes` | The team's notes about customers |
| `bookings` | Set `status` to `cancelled` to free the time again |

For a photo of someone on the team, upload it to the `photos` storage bucket and paste the public URL into `photo_url`.

Services are drawn as coloured tiles, not photos. The colour comes from words in the service's name (`lib/swatch.ts`), and
the drawing is in `components/service-art.tsx`. `photo_url` on a service is not shown
at the moment.

## Go live

1. Create a project at supabase.com, then `supabase link` and `supabase db push --include-seed`.
2. In the Supabase dashboard, under Authentication:
   - Connect your own email sender (SMTP). The built-in one only delivers to your Supabase team.
   - In the "Confirm signup" and "Magic link" email templates, paste `supabase/templates/code.html`.
     Without this, customers get a link instead of the code the site asks for.
   - Keep "Confirm email" on, and set the email code to expire after 600 seconds.
3. Add yourself and your staff to `team_logins`.
4. Deploy to a Next.js host and set the two `SUPABASE_` variables there, plus `ANTHROPIC_API_KEY` for the chat bubble.
5. For deposits, also set the variables listed under "deposits" in `.env.example`. In the Stripe dashboard, add a webhook
   to `https://<your site>/api/stripe` for the events `checkout.session.completed`,
   `checkout.session.async_payment_succeeded` and `checkout.session.async_payment_failed`; its signing secret is
   `STRIPE_WEBHOOK_SECRET`.
