# Before you start

[Home](../README.md)

The lessons send you here for things you need more than once. You don't have to read this page from top to bottom. **Do only the parts your lesson asks for.**

| I need to... | Go to |
| :--- | :--- |
| Make test accounts | [Part 1](#1-make-two-test-accounts) |
| Open a private window | [Part 2](#2-open-a-private-window) |
| Look behind a page | [Part 3](#3-open-devtools) |
| Find my Supabase project | [Part 4](#4-find-your-supabase-project) |
| Know where to paste a prompt | [Part 5](#5-paste-a-prompt) |
| Know what never to do | [Part 6](#6-two-things-you-never-do) |
| Fix an app that broke | [Part 7](#7-when-your-app-breaks-after-a-fix) |
| Look up a word | [Part 8](#8-words-you-may-not-know) |
| Back up my database | [Part 9](#9-back-up-your-database) |

**Only check an app that is yours.**

## 1. Make two test accounts

Some checks need two people: **A** and **B**. You play both.

1. Sign up in your app as A, then as B. Don't use a real customer's account.
2. If your app has an owner or manager, make a test account for that role too.

**You don't need new email addresses if you use Gmail.** Add `+a` or `+b` before the `@`. Mail to `yourname+a@gmail.com` and `yourname+b@gmail.com` both arrives in the inbox of `yourname@gmail.com`.

*If you see something different:* some apps don't accept a `+` in an email address. Then use two different addresses.

**Use only test records.** Start their name with `TEST`, such as a customer called `TEST Anna`. Delete them as soon as you finish.

## 2. Open a private window

A private window doesn't know who you are. Your app sees a stranger who is not logged in.

| | Mac | Windows |
| :--- | :--- | :--- |
| Private window in Chrome | `Cmd+Shift+N` | `Ctrl+Shift+N` |

**To be two people at once,** log in as A in a normal window and as B in a private window.

*If you see something different:* all private windows share one login. If B is already logged in there, close every private window and open a new one.

## 3. Open DevTools

DevTools is a part of Chrome that shows what a page does behind the scenes. Looking doesn't change your app.

1. Open your app in **Chrome**.
2. Right-click an empty spot on the page and choose **Inspect**. A panel opens inside the window.
3. Along the top of the panel are tabs. The lessons use **Network** and **Sources**. If you can't see one, click **»**.
4. **Reload the page.** The Network tab only records what happens while it is open.

| | Mac | Windows |
| :--- | :--- | :--- |
| Open DevTools | `Cmd+Option+I` | `F12` |
| Search the page's code files (**Sources** tab) | `Cmd+Option+F` | `Ctrl+Shift+F` |
| Search what the page sends and receives (**Network** tab) | Click the magnifying glass | Click the magnifying glass |

![The Network tab. A red box marks the magnifying glass in its toolbar.](../01-exposed-api-key/images/vulnerable-network-1-open.png)

> **Don't use plain `Cmd+F` or `Ctrl+F` on the page.** It only searches the words you can see. It says "not found" even when a key is hidden in the code.

## 4. Find your Supabase project

If you have several Supabase projects, check the one your app really uses.

1. Open your app in Chrome, open DevTools, and click the **Network** tab.
2. Reload the page. Log in, or open a page that shows data.
3. Click the magnifying glass and search for `supabase.co`.
4. Look for an address like `abcdefgh.supabase.co`. The first part, `abcdefgh`, is your project's ID.
5. Log in to [Supabase](https://supabase.com/dashboard) and open your project. The ID is in the address at the top of the window. It should be the same.

**Nothing found?** Your app may talk to Supabase only from its server, where you can't see it. Ask your AI:

```text
Without opening or printing any .env file, tell me: does this app use Supabase? If it does, which environment variable holds the project's address, and where can I look it up myself? Do not change any files.
```

If your app doesn't use Supabase, the buttons in lesson 2 will be different, but the idea is the same.

## 5. Paste a prompt

A **prompt** is a message to your AI. In the lessons, prompts are in grey boxes.

1. Open the tool you built your app with, such as Claude Code, Cursor, v0 or Lovable.
2. **Start a new chat.** The AI then looks at your app with fresh eyes.
3. Copy the whole prompt. If it has `[brackets]`, replace them with your own words.
4. Paste it, and send it.
5. **Read the answer to the end.** The AI may ask you a question there.

*If you see something different:* some tools show only a short line such as `[Pasted text #1 +11 lines]`. Your prompt is there. Press Enter to send it.

## 6. Two things you never do

1. **Never paste a key or password into the chat.** Everything you type there is sent to the AI company.
2. **Never ask your AI to open or print a file that holds keys,** such as `.env` or `.env.local`. When the AI opens it, your keys are sent too. If you need to see a key, open the file yourself in a text editor.

Did it already happen? Make a new key on the service's website and turn the old one off.

## 7. When your app breaks after a fix

A fix can break something for a while. That is normal.

**Before you fix anything,** save your code as the lesson tells you, choose a quiet time, and tell your team.

**If something breaks:**

1. **Don't turn the protection off.** Your AI may suggest it, because it makes the error go away. Every lesson has a table called "When your AI suggests something else". Compare.
2. Copy the error message. Make sure it has no key in it. Then paste this, with the error in place of the brackets:

   ```text
   Fix this error without turning off the security change you just made: [paste the error]
   ```

3. Still broken? Go back to the version you saved:

   ```text
   First save the current code in a new git branch called "broken-fix". Then put my code back to the commit "before security fix". Do not change my database. Tell me what you did, and whether my database still has changes from the fix.
   ```

4. **Going back also brings the security problem back.** Keep the feature turned off, or the old key turned off, until it is fixed. Ask someone who knows security to look at it.

**An "undo" button in your AI tool only puts files back.** It doesn't undo changes in your database, or on the website of a service such as Stripe or Supabase.

## 8. Words you may not know

| Word | What it means |
| :--- | :--- |
| **API** | The door that apps and services use to send each other requests |
| **API key** | Like a password that lets your app use a service, often with your money |
| **Browser** | Chrome, Safari and so on, on your visitor's computer. Visitors can see everything you send there |
| **Bucket** | A place for files in Supabase Storage |
| **Database** | Where your app keeps its data, like a cabinet with many drawers |
| **Deploy, redeploy** | Put your app online, or put it online again so a change starts to work |
| **`.env`, `.env.local`** | Files that hold your app's keys. They must never go on GitHub |
| **Environment variable** | A named setting kept outside the code, such as a key |
| **git, commit** | A way to save versions of your code. Each saved version is a commit |
| **localhost** | Your app running on your own computer. Strangers can't open it from the internet |
| **MCP** | A way to connect your AI to other tools, such as Slack, GitHub or your database |
| **Package, npm** | Ready-made code that your app downloads. npm is the biggest shop for it |
| **`package.json`** | The list of packages your app uses |
| **Permission mode** | The setting that decides what your AI may do without asking you |
| **Role** | What kind of user someone is, such as customer, staff or owner |
| **Row Level Security (RLS)** | The lock on a table in Supabase. It decides who can see which rows |
| **Sandbox** | A closed room that limits what your AI's commands can touch |
| **Server** | The computer that runs your app, for example at Vercel. Visitors can't look into it |
| **Supabase** | A service that keeps your app's data and logins. Many AI tools use it |
| **Terminal** | A window where you type commands |
| **Vercel** | A service that puts your app online |
| **Webhook** | A message a service, such as Stripe, sends to your app when something happens |

## 9. Back up your database

Do this before a fix if your app has real customers. Saving your code doesn't save your data.

**Supabase, paid plan:** Supabase makes a backup every day. In your project, open **Database**, then **Backups**, and check the date of the last one.

**Supabase, Free plan:** there are [no automatic backups](https://supabase.com/kb/faqs/platform/free-plan-backups). Supabase tells you to make a copy with a command. Paste this:

```text
Help me make a backup of my live Supabase database with the "supabase db dump" command. I need the structure, the data and the roles. Save it in a folder outside this project, so it never goes to GitHub. Give me the commands, one at a time, and explain each in plain words. I will type the database password myself in the terminal. Never ask me to paste it here. Do not change or delete anything in the database.
```

**Check that it worked:** open the folder. The files are there, and the one with the data isn't empty.

**The backup holds your customers' details.** Keep it private, and delete it when you no longer need it. It doesn't include photos and other files people uploaded.

## About this page

| | |
| :--- | :--- |
| Checked on | DevTools steps: 27 December 2026, Chrome 159 on a Mac. Private window and part 5: used while testing the lessons |
| Not tested | Everything on Windows. Part 4 on a real online app. The prompts in parts 4, 7 and 9. Part 9 comes from Supabase's own help pages, read on 30 December 2026 |
| Security review | Not reviewed yet |
