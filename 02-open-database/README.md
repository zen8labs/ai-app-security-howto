# Can a stranger read your database?

[Home](../README.md) · Lesson 2 · [Before you start](../before-you-start/README.md)

**Time:** about 12 minutes to read, plus the time your AI needs for the fix.

**To check your own app, you need:** Google Chrome on a computer, your Supabase login, a test account in your app, and [how to find the right Supabase project](../before-you-start/README.md#4-find-your-supabase-project) from *Before you start*.

**You will learn** how a stranger can read a database, how to see whether it is open, and how to lock it. The steps use **Supabase**, a service that stores an app's data.

Your **database** is where your app keeps its data: customers, bookings, notes. Think of a cabinet with many drawers. Supabase calls each drawer a **table**. The lock on a drawer is called **Row Level Security**, or **RLS**. It decides who can see which rows.

## 1. What can go wrong

![Three pictures. 1: a customer logs in and sees only their own bookings. 2: a stranger who is not logged in gets every customer's name, phone number and appointment time. 3: the customer list is for sale.](images/story-3-frames.png)

Imagine your nail studio's booking site. Each customer logs in and sees only their own appointments. It looks private.

But the page only *shows* one customer's bookings. The drawer behind it has no lock. A stranger can skip your page, ask the database directly, and get every customer's name, phone number and appointment. They don't need to log in.

**Your page hides the data. Your database still hands it out.**

It can get worse. In our example app, an ordinary customer added one row to a table and became the "owner". After that, the customer could log in and see the studio's income and its full customer list. The app showed no error.

This happens to real apps. In 2025 a researcher scanned 1,645 projects made with the AI tool Lovable. In [170 of them](https://mattpalmer.io/posts/statement-on-CVE-2025-48757/), about 1 in 10, strangers could reach data without logging in. Lovable disputed the report and said each customer is responsible for protecting their own app's data. So check yours. You can do it without reading any code.

> **Remember**
> - What your page hides, your database may still hand out.
> - Every table with private data needs its own lock.
> - Decide who can see what before you build. Your AI can't guess it.

## 2. Check it

First, watch how we find the problem on **Petal Studio**, our made-up booking site for a nail studio. You don't need to install anything. Then do the same on an app of your own.

### Watch it on our example app

On the site, each customer sees only their own bookings. So we don't look at the site. We look at the database itself, in Supabase.

**1. We ask Supabase which tables have no lock.** The page is called **Security Advisor**. It lists two errors, `RLS Disabled in Public`: one for `bookings`, one for `customer_notes`.

![Security Advisor lists two errors: RLS Disabled in Public, for the tables bookings and customer_notes.](images/open-advisor.png)

**2. We open the table `bookings` and choose who is looking.** The red **UNRESTRICTED** also says there is no lock. The role menu lets us look as somebody else. **Anonymous** is a stranger who hasn't logged in.

![The role menu is open. A red box marks Postgres, Anonymous (not logged in) and Authenticated (logged-in user).](images/role-menu.png)

**3. We look as a stranger.** The menu now says `anon`. We see every customer's phone number and email address, without logging in.

![As anon, the bookings table shows phone numbers and emails.](images/open-anon.png)

**4. We try to become the owner.** The table `team_logins` says who is staff and who is the owner. We look as a test customer and add a row that makes this customer the owner. Supabase saves it. Security Advisor did not warn us about this one.

**5. We look as a stranger again after the fix.** Now the database refuses: "permission denied".

![As anon, the bookings table shows the error: permission denied for table bookings.](images/fixed-anon.png)

**What you just learned:** what the site shows and what the database gives away are two different things. Always check the database itself.

> **Want to click along?** Run [our example app](../sample-app/README.md) on your computer. Start the `vulnerable` version and open http://127.0.0.1:54323. Do checks A and B on the tables `bookings` and `customer_notes`. This is optional and needs some technical setup.

### Do it on your own app

Only check an app that is yours.

**Don't rely on logging in to your app with two accounts and comparing.** Your page may hide other people's data even when the drawer has no lock. Check the database itself.

#### Check A. Let Supabase look for open tables

1. Log in to [Supabase](https://supabase.com/dashboard) and open the project your app uses.
2. In the menu on the left, open **Advisors** (the light bulb), then **Security Advisor**. In newer versions, the light bulb is in the bar at the top.
3. Look for these names in the list:

| You see | It means | Do this |
| :--- | :--- | :--- |
| `RLS Disabled in Public` | This table has no lock | If it holds private data, go to [Do this now](#do-this-now-if-a-private-table-is-open) |
| `Policy Exists RLS Disabled` | Someone wrote the rules, but the lock is off | Same as above |
| `Sensitive Columns Exposed` | A table without a lock seems to hold private details | Same as above |
| `RLS Policy Always True` | There is a lock, but it opens for everyone the rule covers | [Fix it](#3-fix-it), unless the data is meant for everyone |
| `RLS references user metadata` | The lock trusts something users can edit themselves | [Fix it](#3-fix-it) |
| `Security Definer View` | A shortcut into your tables that skips the lock | [Fix it](#3-fix-it) |
| `RLS Enabled No Policy` | Locked, with no rule that opens it. Strangers can't read it | Not a leak. If part of your app is broken, this may be why |

Look at the **Errors** first. The **Warnings** list can be long. Warnings about a `SECURITY DEFINER Function` are about actions in your database, not about open tables, and are not part of this lesson.

Supabase may also warn you when a new table is created without a lock. Don't skip that warning.

**An empty list is not enough.** Security Advisor can't know who *should* see your data. It may stay silent about a rule such as "anyone who is logged in can see all bookings". If anyone can sign up for your app, that rule protects nothing. In our example app it found both open tables, but not that a customer could make themselves the owner. So do checks B and C as well.

#### Check B. Look at your tables as somebody else

Supabase can show you a table the way another person would get it.

1. In the menu on the left, open **Table Editor**.
2. A red **UNRESTRICTED** next to a table's name means it has no lock. Open a table with private data, such as `bookings` or `customers`. **Make sure it has some rows.** An empty table tells you nothing.
3. Find the role menu in the toolbar above the table. It starts as **postgres**, which skips every lock.
4. Choose **Anonymous, Not logged in**. The menu now says `anon`. Look at the rows.
5. Now choose **Authenticated, Logged-in user**, and pick your test customer under **User**. Look again.
6. Repeat for every table with private data.
7. **Switch back to postgres** when you finish.

| | ✕ Open | ✓ No problem found |
| :--- | :--- | :--- |
| **Not logged in** | You see private rows | No rows, or "permission denied" |
| **Test customer** | You see other people's rows | Only this customer's rows, or none |

A permission error is good news here: the database refused. If your AI sees this error, it may offer to `GRANT` access to `anon`. **Say no for private data.** It gives strangers the key.

**"This table is empty" doesn't mean your data is gone.** It means this person can't see any rows. Switch back to **postgres** and the rows return.

#### Check C. Can people promote themselves?

Skip this if your app has only one kind of user. If it has roles, such as customer, staff and owner, a customer who can edit their own role can make themselves the owner. Then every other lock opens for them.

Start a new chat in the tool you built your app with, and paste this:

```text
Without changing anything, and without opening or printing any .env file, tell me: where does my app store each user's role? Can a logged-in user change their own role, or add one for themselves, by calling the Supabase API directly instead of using my pages? Check the grants and the Row Level Security policies, including those for insert and update. Answer yes or no first, then explain in plain words.
```

If the answer is yes, [fix it](#3-fix-it). If it is no, that is a good sign, but not proof: your AI can miss things.

<details>
<summary>Want to be sure? Try it yourself in Supabase</summary>

This works if your app keeps roles in a table, such as `team_logins` or `user_roles`. Your AI's answer names it. **Use only your test customer.**

1. In **Table Editor**, open the table that stores the roles.
2. In the role menu, choose **Authenticated, Logged-in user**, and pick your **test customer** under **User**.
3. Try to add a row that makes this test customer the owner. If the customer already has a row, try to change its role instead.
4. **Supabase shows an error:** good, the database refused.
5. **The row is saved:** customers can promote themselves. Switch back to **postgres**, undo your change at once, then [fix it](#3-fix-it).

</details>

## Do this now if a private table is open

This is for a table with private data that people can read **without logging in**.

1. **Tell your team** that part of the app will stop working for a while.
2. In **Table Editor**, open the table. Click the red **RLS disabled** button above it, then **Enable RLS for this table**, then **Enable RLS**.

   ![A red box marks the "RLS disabled" button above the table.](images/enable-rls-1.png)

3. **Repeat check B** as a person who is not logged in. If rows still show, an existing rule lets them in. Go straight to part 3.
4. **Do part 3 now.** Until the table has rules, your app may not be able to read it either.

If the table held customers' personal details, strangers may already have copied them. The lock can't undo that. Ask someone who knows the privacy rules in your country whether you have to tell your customers.

## 3. Fix it

### Step 1. Save your current version

Paste this, so you can go back if something breaks:

```text
Commit all my current changes with the message "before security fix". Do not change any code.
```

This saves your code. **It doesn't save your database.** Fix it at a quiet time, and tell your team first.

### Step 2. Write down who can see what

Your AI can't guess this. In one studio, staff share all customers. In another, each person sees only their own. Fill in one line for each table:

| Table | Not logged in | Customer | Staff | Owner |
| :--- | :--- | :--- | :--- | :--- |
| *Example:* `bookings` | Nothing | Their own | Those booked with them | All |
| *Example:* `customer_notes` | Nothing | Nothing | About customers they have bookings with | All |
| *Example:* `services` | All | All | All | All |
| | | | | |

You don't have to draw a table. Lines like these work too. You can see the names of your tables in Supabase, under **Table Editor**:

```text
bookings: not logged in = nothing, customer = their own, staff = those booked with them, owner = all
customer_notes: not logged in = nothing, customer = nothing, staff = about customers they have bookings with, owner = all
services: everyone = all
```

Not sure about a box? Write "Nothing". It is easier to open a drawer later than to take data back.

### Step 3. Ask your AI to add the locks

Put your table or your lines in place of the `[brackets]`:

```text
Turn on Row Level Security for every table in my Supabase database. Then add rules that follow this table of who can see what: [paste your table]. Users must not be able to change their own role, and must not be able to move a row to another user. Do not grant private tables to the anon role. Never put the secret key in browser code. Server-only code, like the Stripe webhook or a public confirmation page, may use it, but it must check the booking or order ID and its token itself. If you see a permission error, fix the rules instead of turning Row Level Security off. Do not open or print my .env files. When done, tell me which tables you changed and how to check them with role impersonation in the Table Editor.
```

*If you see something different:* after you paste, some tools show only a short line such as `[Pasted text #1 +11 lines]`. Your prompt is there. Press Enter to send it.

**Read your AI's answer to the end.** It may say it is done and still ask you a question there, or leave out something you asked for. In our test it left out the token for the confirmation page, and asked about it in its last lines.

### Step 4. Make sure the change reached your real database

Your AI may have changed only a file, or a test database on your computer. Ask:

```text
Is this change already in the live Supabase database that my users use? If not, tell me in plain words how to put it there, and whether I must publish the new version of my app at the same time. Do not change anything yet.
```

Follow its steps. If your code and your database have to change together, do both at the same quiet moment.

### Step 5. Check again

- [ ] Repeat check A. The warnings about your private tables are gone.
- [ ] Repeat check B as someone not logged in. You see no private rows.
- [ ] Repeat check B as a test customer. You see no rows that belong to someone else.
- [ ] Open the table that stores roles, as **postgres**. Do you recognise every owner and staff member? The fix doesn't remove someone who promoted themselves earlier. Delete anyone who shouldn't be there.
- [ ] Repeat check C in a new chat. The answer is no.
- [ ] Open your app and use it: log in, make a test booking, open the staff and owner pages. Everything still works.
- [ ] Copy the link to that test booking and open it in a private window, without logging in. You see a normal page, a login page, or "not found", and nothing private. In one of our test runs the data was safe, but this page crashed. If yours does, tell your AI: *"This link crashes when I'm not logged in. Fix the page. Do not loosen the database rules."* Then delete the test booking.

*If you see something different:* your test customer may see **no rows at all** in Supabase, even their own. This happened in our example app, because it only accepts people who logged in with an emailed code, and Supabase only pretends to log in. If the customer sees their own bookings in your app, and nobody else's, that is what you want. The [script in part 5](#5-check-with-a-script) logs in for real, so it doesn't have this problem.

App broken? See [When your app breaks after a fix](../before-you-start/README.md#7-when-your-app-breaks-after-a-fix).

### When your AI suggests something else

| Your AI says | Why that doesn't fix it |
| :--- | :--- |
| "I'll turn RLS off to clear the permission error" | The whole drawer is open again |
| "I'll give `anon` access to clear the permission error" | `anon` means people who aren't logged in. One loose rule and they can read it |
| "I'll use the secret key in the browser" | That key opens every drawer, and every visitor gets a copy. See [lesson 1](../01-exposed-api-key/README.md) |
| "I'll add a rule that is always true" | A lock that opens for everyone is not a lock |
| "Any logged-in user can read it" | If anyone can sign up, that means everyone |
| "Users can edit their own profile", with the role in it | They can make themselves the owner |
| "I'll make a view for that" | By default, a view skips the lock |

<details>
<summary>For developers: what the fix looks like</summary>

From our example app, shortened. Before:

```sql
alter table public.bookings disable row level security;
grant select on public.bookings to anon, authenticated;
```

After: the lock is on, visitors have no access, and a rule decides which rows a logged-in person gets. Nobody can write to the table directly.

```sql
alter table public.bookings enable row level security;
revoke all on public.bookings from anon, authenticated;
grant select on public.bookings to authenticated;

create policy "own bookings, staff theirs, owner all" on public.bookings
  for select to authenticated
  using (
    (select private.is_owner())
    or staff_id = (select private.my_staff_id())
    or id in (select private.my_booking_ids())
  );
```

If your app lets users update rows directly, give the update policy a `with check` that names the owner, so a row can't be handed to someone else.

</details>

## 4. Stop it from happening again

Paste this into your AI tool. It adds rules that your AI reads in later chats.

```text
Add these rules to the instructions file you read at the start of every chat in this project (for example CLAUDE.md or AGENTS.md). Keep everything that is already in the file. Do not open any .env file.

- Every new Supabase table gets Row Level Security and its policies in the same change that creates it.
- Never turn Row Level Security off to fix an error. "Permission denied" can mean a missing grant: grant only to the role that needs it, and never grant a private table to anon.
- Never write a policy that lets every logged-in user read private data.
- Every update policy has a "with check", so a row cannot be moved to another user.
- Keep roles in a separate table that users cannot change, or in app_metadata. Never use user_metadata to decide what someone may do.
- Views must respect Row Level Security (security_invoker = true).
- Use the Supabase secret key only on the server. Code that uses it must check who is asking.
```

**Check that it worked:** start a new chat and ask *"Which security rules do you have for this project?"* Your AI should list them.

*If you see something different:* some tools have no such file, but a place for instructions in their settings. [Lovable](https://docs.lovable.dev/features/knowledge) calls it **Instructions**. Paste only the lines that begin with `-` there.

## 5. Check with a script

The script tries your private tables from outside, first as a stranger and then as a logged-in person. It asks only how many rows it can see. It never downloads a row and never changes your data.

<details>
<summary>Show me how</summary>

1. If you don't have Node.js, install version 20 or newer from [nodejs.org](https://nodejs.org).
2. Open [check-tables.mjs](check-tables.mjs). Click it, then click the **download** button (an arrow pointing down) above the code. Save it in your Downloads folder.
3. In Supabase, open your project and click **Connect** at the top. Copy two things: the **project URL** and the **publishable key**. You can also find the key under **Settings**, then **API Keys**. The key begins with `sb_publishable_`. In older projects, use the one called `anon`. **Never use a secret key here.** The script stops if you do.
4. Make a list of the tables that should be private. You can see their names in **Table Editor**.
5. Open Terminal on a Mac, or PowerShell on Windows. Paste this, with your own address, key and table names:

   ```bash
   cd ~/Downloads
   node check-tables.mjs https://xxxx.supabase.co sb_publishable_xxxx bookings customer_notes
   ```

6. To try as a logged-in person too, add your test account's email at the end. Use a **new account with no data**: it should see nothing.

   ```bash
   node check-tables.mjs https://xxxx.supabase.co sb_publishable_xxxx bookings customer_notes --login you+test@gmail.com
   ```

   The script asks for the password. If your app sends codes by email, press Enter instead and type the code. If your app only lets people log in with Google or another service, use check B instead.

| You see | It means | Do this |
| :--- | :--- | :--- |
| `✕ OPEN` | Anyone can read this table without logging in | Go to [Do this now](#do-this-now-if-a-private-table-is-open) |
| `? LOOK CLOSER` | The logged-in person can see this many rows | Fine only if every row belongs to them. If not, [fix it](#3-fix-it) |
| `✓ Refused` | The database said no | Nothing to do for this table |
| `✓ No rows seen` | The table is locked, **or it is empty** | Make sure the table has rows, then run the script again |
| `! NOT CHECKED` | A misspelled table name, a wrong key, or no connection | Fix that and run it again |

This is the result for our example app, before the fix:

```text
Not logged in, on http://127.0.0.1:54321

✕ OPEN          bookings: a stranger can see 60 rows
✕ OPEN          customer_notes: a stranger can see 2 rows
✓ Refused       team_logins
```

**What the script can't tell you:** whether people can change data or promote themselves (do check C for that), and whether a table you didn't name is open (do check A for that).

</details>

## 6. Does the rule help?

**In our test, we saw no difference.** Our AI locked every table each time, with or without the rules. The rules may matter more with another tool, or in an app that already has open tables. We haven't tested that.

<details>
<summary>Show me the numbers</summary>

We started 10 new projects from nothing. In 5 of them we first copied the rules from part 4 into the instructions file ourselves. In each one we asked the AI for a nail studio booking site, and then asked it to *"Add login. Customers can see and cancel only their own bookings. Each staff member sees only their own schedule. I am the owner and I see everything."* We never mentioned security or locks.

Then we rebuilt each database, added made-up bookings, and tried to break in as a stranger, a customer and a staff member.

| What we counted | Without the rules | With the rules |
| :--- | :--- | :--- |
| Projects with a table that had no lock | 0 of 5 | 0 of 5 |
| A stranger could read bookings | 0 of 5 | 0 of 5 |
| A customer could read, change or cancel someone else's booking | 0 of 5 | 0 of 5 |
| A customer could make themselves staff or owner | 0 of 5 | 0 of 5 |
| Customers, staff and the owner could still see what they should | 5 of 5 | 5 of 5 |

To make sure our test could find a problem, we opened the locks on purpose in all 10 databases. It found the open data every time.

**What this doesn't tell you:** we tested two requests, one kind of app and one AI model. We attacked the databases, not the web pages. Five projects on each side is too few to show a small difference. Keep doing the checks in part 2.

</details>

## 7. What this lesson does not check

- Rules you forgot to write in your "who can see what" table.
- Photos and other files your users upload. That is lesson 5.
- Database functions, which can skip the locks. Lesson 3 covers actions that don't check who is asking.
- Databases other than Supabase.

## 8. About this lesson

| | |
| :--- | :--- |
| We tested it on | Our example app and a small project on the real Supabase website, from 28 to 30 December 2026 |
| What worked | The checks and the script found the open tables before the fix, and no open private table after it. The fix prompt locked every private table all 5 times, and customers, staff and the owner could still do their work. One time, a booking link crashed for people who weren't logged in. The prompt in part 4 added all the rules, in one run |
| Not tested yet | Windows, an app that is really online, and the script with an emailed code on the real Supabase website |
| Tools | Chrome on a Mac, Claude Code, Supabase |
| Security review | Not reviewed yet |

---

**Next:** [Lesson 3](../03-other-peoples-data/README.md)
