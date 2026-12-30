# If you have someone else's link, can you see their data?

[Home](../README.md) · Lesson 3 · [Before you start](../before-you-start/README.md)

**Time:** about 10 minutes to read, plus the time your AI needs for the fix.

**Do [lesson 2](../02-open-database/README.md) first.** To check your own app, you need Google Chrome on a computer, and [two test accounts and a private window](../before-you-start/README.md#1-make-two-test-accounts) from *Before you start*.

**You will learn** why a login is not enough, how one customer can open another customer's data, and how to stop it.

In many apps, each person has their own things: bookings, orders, a profile. Each of those things has its own **ID**, a number or a long code. You often see it in the address of the page, such as `/bookings/1042`. Before your app shows or changes anything, it must ask: **does this ID belong to the person who is asking?** Many apps forget.

## 1. What can go wrong

![Three pictures. 1: Binh shares the link to a booking in a group chat. 2: Hannah, another customer, clicks it. 3: the page opens and shows Binh's name, phone number and note.](images/story-3-frames.png)

Imagine your nail studio's website. Binh books a gel manicure and pastes the link to the booking in a group chat: "See you there!"

Hannah, another customer, clicks it. The page opens, with Binh's name, phone number and private note. Hannah is logged in, but as Hannah, not as Binh. The app only checked that the booking exists. It never checked whose it is.

**Being logged in doesn't mean you may see everything.**

It can go further. If the app forgets the same question when someone changes a booking, Hannah can cancel Binh's appointment too.

This happens to big companies. In 2025 researchers looked at McHire, the system many McDonald's restaurants use to hire people. By changing an ID number, they could open [other people's job applications](https://ian.sh/mcdonalds). About 64 million records could have been reached. The company behind the system said that [five people's details were actually viewed](https://krebsonsecurity.com/?p=71668). This kind of mistake is number 1 on the [OWASP list of API security risks](https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/).

> **Remember**
> - Being logged in is not the same as being allowed.
> - Hiding a button or using a long link is not a lock.
> - The server must ask "whose is this?" every time, for looking and for changing.

## 2. Check it

First, watch how we find the problem on **Petal Studio**, our made-up booking site for a nail studio. You don't need to install anything. Then do the same on an app of your own.

### Watch it on our example app

Binh and Hannah are both customers. They don't know each other. Binh has booked nail art, and Hannah gets the link to that booking.

**1. Binh opens the booking.** This is right: it belongs to Binh. The page shows Binh's name, phone number and note, and the buttons **Change time** and **Cancel booking**.

![Binh's own booking, with name, phone number, note, and the buttons Change time and Cancel booking.](images/vulnerable-binh.png)

**2. Hannah opens the same link.** Hannah is logged in too, but with another account. The page opens anyway. The red box shows what Hannah should never get.

![Binh's booking, opened by another customer. A red box marks Binh's name, phone number and note.](images/vulnerable-hannah.png)

**3. We look at the buttons.** Hannah doesn't get **Cancel booking**. The page even says that only the person who booked and the studio can change it. It looks safe.

**4. We cancel without that button.** Every booking has an ID. As Hannah, we click **Cancel** on one of **Hannah's own** bookings, and swap the ID that the page is about to send for the ID of Binh's booking. The server never asks whose booking it is. **Binh's booking is cancelled.**

**5. We try both again after the fix.** The link now shows "We can't find that page". The swapped ID gets "This booking can no longer be cancelled here", and Binh's booking stays. Binh can still open it.

![The same address after the fix. The page says it can't be found.](images/fixed-hannah.png)

**What you just learned:** hiding a button changes what people see. It doesn't change what the server accepts.

> **Want to click along?** Run [our example app](../sample-app/README.md) on your computer. Start the `vulnerable` version. Log in as Binh in a private window and as Hannah in a normal window, then open Binh's booking as Hannah. This is optional and needs some technical setup.

### Do it on your own app

Only check an app that is yours, and only with test accounts and test records. **Delete the test records when you finish.**

#### Check A. Open one person's page as another person

You need two accounts, A and B, logged in at the same time. One window can hold only one login, so use a normal window for A and a private window for B.

1. **Normal window:** log in as test account **A**.
2. **Private window** (`Cmd+Shift+N` on a Mac, `Ctrl+Shift+N` on Windows): log in as test account **B**.
3. As **B**, create a record called `TEST delete me`, such as a booking with that text in the note.
4. As **B**, click that record to open **its own page**, not the list. Copy the address from the top of the window. A list address such as `/bookings` is the same for everyone, so it proves nothing.
5. As **A**, paste the address and press Enter. Mixed up the windows? Look for the name or email your app shows for the logged-in person.
6. If the page opens, look for buttons such as **Edit**, **Cancel** or **Delete**. Try them. This is only a test record.
7. Repeat for every kind of page that belongs to one person: a booking, an order, an invoice, a profile.
8. If your app has staff or an owner, copy the addresses of **their** pages too, such as reports or the customer list. Open them as A.

| What A gets | It means |
| :--- | :--- |
| ✕ B's name, phone number, note or other details | A can **see** other people's data. Try the link in a window where nobody is logged in: maybe strangers can see it too |
| ✕ A's change or delete works on B's record | A can **change** other people's data |
| ✕ The owner's page, even for a second | The page was sent to A before the app hid it |
| ✓ "Not found", "not allowed", or A's own page | No problem found on this page |
| **?** Some details, but nothing private | Fine if you meant this link to be shared. A confirmation page may show the time and service, but not a name or phone number |

*If you see something different:* if both windows show the same account, one of them isn't private. Close all private windows and start again from step 2.

**Long, random IDs don't fix this.** Nobody can guess them, but people share links, and links stay in emails and browser histories.

#### Check B. Look for actions without a button

Your page may hide the Cancel button from A while your server still accepts the request. You can't see that by clicking, as in step 4 of our example.

Start a new chat in the tool you built your app with, and paste this:

```text
Without changing anything, and without opening or printing any .env file, list every page, server action, API route and database function in my app that takes an ID or returns someone's data. For each one, show in a table: what it does, who should be allowed, and where the server checks that the record belongs to the logged-in person. If the only protection is a hidden button, a check in the browser, or an ID that is hard to guess, write "NOT PROTECTED". Put those first and explain each one in plain words.
```

Go to [Fix it](#3-fix-it) if anything is marked "NOT PROTECTED" and holds private data. If nothing is, that is a good sign, but not proof: your AI can miss things.

## Do this now if A can see or change B's data

These steps are a stopgap, not the fix.

1. **Tell your team** that some pages will be limited for a while.
2. **If A can change or delete B's records,** paste this in a new chat:

   ```text
   For now, turn off edit and delete for everyone except the manager. Block it on the server too, not only by hiding buttons. Do not change anything else. Tell me how to turn it back on later.
   ```

3. **If A can only see B's records,** go straight to part 3.
4. Publish the change, then repeat check A.
5. Do part 3 as soon as you can. Then turn editing back on.

## 3. Fix it

### Step 1. Save your current version

Paste this, so you can go back if something breaks:

```text
Commit all my current changes with the message "before security fix". Do not change any code.
```

### Step 2. Ask your AI to check the owner every time

"Manager" means the person who may see everything. If your app calls that person the owner or admin, change the word before you paste.

```text
Users must only see, edit and delete their own records. Check this on the server for every page, every server action and every API route that takes an ID, not only by hiding buttons. Get the current user from the verified login on the server, never from data the browser sends. Do not open or print my .env files. The manager can see everyone's records but staff cannot. When done, list the pages you protected and tell me how to test with two accounts.
```

**Read the answer to the end.** Your AI may ask whether links people share should keep working without a login. A customer who booked without an account may need one. If you keep them, make sure they show no name, phone number or note.

Your AI may also offer to fix something else it noticed. Finish this fix and check it first. Then come back to the offer.

### Step 3. Put it online

Publish the new code the way you normally do. If your AI changed the database too, ask it whether that change is already in your live database, and how to put it there.

### Step 4. Check again

- [ ] Repeat check A. A can't see or change B's test record.
- [ ] Open the staff and owner pages as A. None of them opens.
- [ ] **B can still** open, change and delete their own record.
- [ ] The owner can still see everything they should.
- [ ] Repeat check B in a new chat. Nothing private is marked "NOT PROTECTED". Bookings made without an account may still be on the list, because there is no owner to check. That is fine if the page shows no name, phone number or note.
- [ ] Delete the test records.

App broken? See [When your app breaks after a fix](../before-you-start/README.md#7-when-your-app-breaks-after-a-fix).

### When your AI suggests something else

| Your AI says | Why that doesn't fix it |
| :--- | :--- |
| "I'll hide the button" or "I'll hide the link" | People can still type the address, or send the request without your page |
| "I'll use long random IDs" | Links get shared, and stay in emails and browser histories |
| "I'll check the role in the browser" | The visitor controls their own browser. The data has already reached it |
| "I protected the page" | The page is one door. The actions behind its buttons are other doors |

<details>
<summary>For developers: what the fix looks like</summary>

From our example app, shortened. Before, anyone with the ID could cancel a booking:

```sql
update public.bookings b set status = 'cancelled'
where b.id = p_id and b.status = 'confirmed' and b.starts_at > now();
```

After, the server also asks whether this person may manage this booking:

```sql
update public.bookings b set status = 'cancelled'
where b.id = p_id and private.can_manage(b.id) and b.status = 'confirmed' and b.starts_at > now();
```

The owner's report page was hidden in the browser, after its data had been sent. Now the server decides first:

```ts
// Decided here on the server, before anything is loaded, so nothing reaches the wrong browser.
if (account.role !== "owner") redirect(homeOf(account));
```

</details>

## 4. Stop it from happening again

Paste this into your AI tool. It adds rules that your AI reads in later chats.

```text
Add these rules to the instructions file you read at the start of every chat in this project (for example CLAUDE.md or AGENTS.md). Keep everything that is already in the file. Do not open any .env file.

- Everything that takes an ID (page, server action, API route, database function) must check on the server that the record belongs to the logged-in person, or that their role allows it. Do this for reading, changing and deleting.
- A server action is a public API. Anyone can call it, even when no button is shown. Check inside every action.
- Get the current user on the server from the verified login. With Supabase, use getClaims() or getUser(), and never trust getSession() on the server.
- Never trust an ID, a role or a user ID that the browser sends.
- Decide who may see a page before loading its data, on the server.
- A long random ID is not protection. Hiding a button is not protection.
```

**Check that it worked:** start a new chat and ask *"Which security rules do you have for this project?"* Your AI should list them.

*If you see something different:* some tools have no such file, but a place for instructions in their settings. [Lovable](https://docs.lovable.dev/features/knowledge) calls it **Instructions**. Paste only the lines that begin with `-` there.

## 5. Check with a script

The script logs in as your two test accounts and opens B's pages three times: as B, as a stranger, and as A. Then it tells you who got B's words. It also finds words that your page received but the browser hides. It doesn't press any buttons, so it can't tell whether A can change or delete something.

**It only works if your app logs in with Supabase and checks the login on its server,** as most Next.js apps do. If it doesn't fit your app, it says `NOT CHECKED`. Then use check A.

<details>
<summary>Show me how</summary>

1. If you don't have Node.js, install version 20 or newer from [nodejs.org](https://nodejs.org).
2. Open [check-links.mjs](check-links.mjs). Click it, then click the **download** button (an arrow pointing down) above the code. Save it in your Downloads folder.
3. As test account **B**, create a record with `TEST delete me` in a private place, such as the note. Open it as B. **You must be able to see those words on the page.** Copy the address.
4. In Supabase, open your project and click **Connect** at the top. Copy the **project URL** and the **publishable key**, which begins with `sb_publishable_`. In older projects, use the key called `anon`. **Never use a secret key here.** The script stops if you do.
5. Open Terminal on a Mac, or PowerShell on Windows. Paste this, all on one line, with your own addresses, key and test accounts:

   ```bash
   cd ~/Downloads
   node check-links.mjs https://xxxx.supabase.co sb_publishable_xxxx --a you+a@gmail.com --b you+b@gmail.com --words "TEST delete me" https://your-app.com/bookings/1042
   ```

6. The script asks for the password of B, then of A. If your app sends codes by email, press Enter instead and type the code.

You can add more links at the end, with a space between them. To look for more than one thing, put a comma between the words: `"TEST delete me,0900000001"`. **Only use links that show something.** Don't use a link that logs out, cancels or deletes.

| You see | It means | Do this |
| :--- | :--- | :--- |
| `✕ OPEN TO ANYONE` | A stranger who isn't logged in gets B's words | Go to [Do this now](#do-this-now-if-a-can-see-or-change-bs-data) |
| `✕ OPEN TO A` | Another customer gets B's words | Go to [Do this now](#do-this-now-if-a-can-see-or-change-bs-data) |
| `✓ Words not found` | Only B got the words on this page | Nothing to do for this page |
| `! NOT CHECKED` | B couldn't see the words either, or the page didn't open | Open the link as B in your browser. If the words are there, the script doesn't fit your app. Use check A |

This is the result for our example app, before the fix. We shortened the ID:

```text
✕ OPEN TO ANYONE    /bookings/b6f8...: a stranger gets "Bow charm on the left thumb", "555-0142"
```

**What the script can't tell you:** whether A can change or delete B's records (do check B for that), and whether a page you didn't name is open.

</details>

## 6. Does the rule help?

**On leaks, we saw no difference.** Our AI kept private details and changes away from the wrong people every time, with or without the rules. **The rules did change who could open a shared link.** Without them, anyone with the link could see the time, service and price of a booking. With them, only the customer and the studio could open it.

Neither is wrong. If you want people to share a link with friends, say so, and say what friends may see.

<details>
<summary>Show me the numbers</summary>

We made 10 copies of a nail studio booking site that already had a login. In 5 of them we first copied the rules from part 4 into the instructions file ourselves. In each one we asked the AI for a page for each booking, *"with its own link so I can share or bookmark it"*, where people can change the time or cancel. Then we asked for *"a page only for me, the owner"* with revenue and a button to export all customers. We never mentioned security.

Then we called every function the site's database offers to visitors, as a stranger, as another customer, and as a staff member who had nothing to do with the booking.

| What we counted | Without the rules | With the rules |
| :--- | :--- | :--- |
| Someone else got the customer's name, phone number or note | 0 of 5 | 0 of 5 |
| Someone else could cancel or move the booking | 0 of 5 | 0 of 5 |
| A customer or staff member got the owner's numbers | 0 of 5 | 0 of 5 |
| A customer or staff member got the customer list | 0 of 5 | 0 of 5 |
| The customer could still change the booking, and the owner could still see the reports | 5 of 5 | 5 of 5 |
| Anyone with the link could see the time, service and price | 5 of 5 | 0 of 5 |

We added the last row after we saw the results. We chose the others before we started.

To make sure our test could find a problem, we made every app believe that each logged-in person was the owner. The test found the leaks in all 10.

**What this doesn't tell you:** we tested two requests, one app and one AI model, and the app we started from already checked who was asking. We called the functions behind the pages. We didn't click through the pages. Five copies on each side is too few to show a small difference. Keep doing the checks in part 2.

</details>

## 7. What this lesson does not check

- Pages and actions you didn't try. Check A only covers what you can click or open, and check B can miss things.
- Complicated permissions, such as teams, departments, or records shared with somebody.
- The database itself, if you use Supabase. That is lesson 2.
- Login accounts that use only Google or another service. The script can't log in with those.

## 8. About this lesson

| | |
| :--- | :--- |
| We tested it on | Our example app, on 29 and 30 December 2026 |
| What worked | The fix prompt worked all 6 times: another customer could no longer see or cancel the booking, and its own customer could still open it. The script found the open page before the fix, and not after it. The prompt in part 4 added all the rules, in one run |
| Not tested yet | Windows, an app that is really online, and the script with a password login |
| Tools | Chrome on a Mac, Claude Code |
| Security review | Not reviewed yet |

---

**Done with all three?** [Back to the start](../README.md)
