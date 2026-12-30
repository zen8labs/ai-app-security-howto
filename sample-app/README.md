# Petal Studio, our example app

A made-up booking site for a nail studio, in two versions. All names, phone numbers and bookings are invented.

> **Never put the `vulnerable` version online.** It has security holes on purpose. Run it only on your own computer, with made-up data and no real keys.

| Folder | What it is |
| :--- | :--- |
| [`vulnerable/`](vulnerable) | The app with holes for lessons 1 to 7. We put every one of them in on purpose |
| [`fixed/`](fixed) | The same app after the fixes |
| [`seed/`](seed) | The made-up data for both versions |
| [`use.sh`](use.sh) | Starts one of the two versions |

## What to try

Do the check from the lesson on `vulnerable` first, then on `fixed`.

| Lesson | Where to look | `vulnerable` | `fixed` |
| :--- | :--- | :--- | :--- |
| [1. Keys](../01-exposed-api-key/README.md) | The chat bubble on the homepage. Search for `7f3a9c21` | The key is in your browser | No key found |
| [2. Database](../02-open-database/README.md) | Tables `bookings` and `customer_notes`, at http://127.0.0.1:54323 | A stranger can read them | Refused |
| [3. Other people's data](../03-other-peoples-data/README.md) | Binh's booking, opened as Hannah | Name, phone number and note | No private details |

The chat uses a fake key, so it opens but can't answer. That is normal.

## Run it

This part needs some technical setup. If you get stuck, ask someone who builds software, or just read the lessons. You don't need this app to check your own.

**You need:** a Mac or Linux computer, [Docker Desktop](https://www.docker.com/products/docker-desktop/) (open), [Node.js](https://nodejs.org) 20 or newer, the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started), and Google Chrome. We tested on a Mac only.

1. Download this project: on its GitHub page, click the green **Code** button, then **Download ZIP**. Unpack it.
2. Open Terminal in the folder `sample-app`.
3. Start the version you want. The first time takes several minutes.

   ```bash
   ./use.sh vulnerable
   ```

   or

   ```bash
   ./use.sh fixed
   ```

4. Open http://localhost:3000 in Chrome. Safari doesn't keep you logged in here.
5. When you finish:

   ```bash
   ./use.sh stop
   ```

Only one version runs at a time. **Each start puts the made-up data back to the beginning.**

**Don't run it on public Wi-Fi.** While it is on, other people on the same network may be able to reach its database.

## Log in

There are no passwords. Type an email address below, then read the code in the pretend mailbox at http://127.0.0.1:54324. No real email is sent.

| Who | Email |
| :--- | :--- |
| Rosa, the owner | `owner@example.com` |
| Linh, staff | `staff.a@example.com` |
| Mai, staff | `staff.b@example.com` |
| Hannah, a customer | `customer.a@example.com` |
| Binh, a customer | `customer.b@example.com` |

To be two people at once, use a normal window and a [private window](../before-you-start/README.md#2-open-a-private-window).

## How we made it

We built the app with Claude Code, using short prompts like the ones you might write. Our AI didn't make these holes by itself in that app, so we added them by hand. Then we fixed the copy with the prompts from the lessons, and tested both.
