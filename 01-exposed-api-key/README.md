# Is a stranger using your API key?

[Home](../README.md) · Lesson 1 · [Before you start](../before-you-start/README.md)

**Time:** about 10 minutes to read, plus the time your AI needs for the fix.

**To check your own app, you need:** Google Chrome on a computer, your app, and [DevTools](../before-you-start/README.md#3-open-devtools) and [the two things you never do](../before-you-start/README.md#6-two-things-you-never-do) from *Before you start*.

**You will learn** what an API key is, how a stranger can find one, and how to keep it secret.

An **API key** is a long code, like a password. It lets an app use another service, such as AI, email, payments or maps. That service sends the bill to the owner of the key.

## 1. What can go wrong

![Three pictures. 1: a nail studio's chat answers a customer. 2: a stranger sees the key the page sends. 3: the owner's AI bill has jumped.](images/story-3-frames.png)

Imagine you own a small nail studio. You ask AI to build a booking site, with a chat that answers questions about prices. You try it: "How much is a gel manicure?" It answers right away. You're so happy that you send the link to your customers that same evening.

A few days later, a stranger opens your site. They don't hack anything. They just look behind the page, which any browser can do, and there is your key. They copy it and use the AI for their own work. You pay.

Your site still works. The chat still answers your customers. Then the monthly bill comes: $9 last month, $1,240 this month. You look again, because you think you read it wrong.

**Your app shows no error. The first sign may be the bill.**

Why was the key there? The page talked to the AI service directly, so it had to carry the key to every visitor's browser.

This happens to real apps. In 2025 the security company Escape tested about 1,400 public apps built with AI tools, and [reported more than 400 exposed secrets](https://escape.tech/state-of-security-of-vibe-coded-apps). The good news: you can check your own app now, without reading any code.

> **Remember**
> - Anything your page sends to the browser, a stranger can read.
> - Secret keys stay on the server.
> - Put a limit on everything that costs you money.

## 2. Check it

First, watch how we find the problem on **Petal Studio**, our made-up booking site for a nail studio. You don't need to install anything. Then do the same on an app of your own.

### Watch it on our example app

Petal Studio has a chat that answers questions about prices. Its key is fake and ends in `7f3a9c21`. Is that key in the visitor's browser?

**1. We use the chat like any visitor.** We open DevTools, the part of Chrome that shows what a page does behind the scenes. Then we ask "How much is a gel manicure?" The answer looks perfect. Nothing on the page tells us that something is wrong.

![Petal Studio's homepage. The chat answers: a gel manicure is $35 and takes 45 minutes.](images/vulnerable-chat.png)

**2. We open the Network tab.** It lists everything the page loaded and sent. The magnifying glass searches through all of it.

![The Network tab. A red box marks the magnifying glass in its toolbar.](images/vulnerable-network-1-open.png)

**3. We search for `7f3a9c21`.** Two results. The first is a code file that every visitor downloads. The second, `messages`, is what the page sent to the AI service. The key is in both.

![Search results on the left show the key in two places.](images/vulnerable-network-2-result.png)

**4. We search in the Sources tab too.** It shows the code behind the page. The key is there, and the words `api-key` stand right next to it. A stranger who doesn't know the key can simply search for those words.

![The bottom search box shows one line of code that contains the key.](images/vulnerable-sources-result.png)

**5. We search again after the fix.** The chat still answers, but both searches say "No matches found".

| Network tab, after the fix | Sources tab, after the fix |
| :--- | :--- |
| ![The search box on the left says "No matches found".](images/fixed-network-2-result.png) | ![The bottom search box says "No matches found".](images/fixed-sources-result.png) |

**What you just learned:** the page looked fine the whole time. You only see this problem when you look behind the page.

> **Want to click along?** Run [our example app](../sample-app/README.md) on your computer. Start the `vulnerable` version, open the chat bubble, and search for `7f3a9c21`. This is optional and needs some technical setup.

### Do it on your own app

Only check an app that is yours.

#### Step 1. Ask your AI which keys your app uses

Start a new chat in the tool you built your app with, and paste this:

```text
Without opening or printing any .env file, read my code and list every environment variable it uses for a key or secret. For each one show: its name, which service it is for, and which button or page uses it. Do not change any files.
```

You get a list such as "`NEXT_PUBLIC_ANTHROPIC_API_KEY`, for the AI chat, used by the chat bubble on the homepage".

*If you see something different:* if the AI finds no keys, your app may not use any. If it asks to open your `.env` file, say no.

#### Step 2. Copy the last 8 characters of each key

Open the file `.env.local` yourself, in a text editor. It is in the main folder of your project, and may also be called `.env`. **Can't see it on a Mac?** Files that begin with a dot are hidden. In Finder, press `Cmd+Shift+.` to show them. For each key on the list, copy only the **last 8 characters** into a note. In our example app that is `7f3a9c21`.

Do not paste keys into the AI chat. Everything you type there is sent to the AI company.

*If you see something different:* tools such as v0 and Lovable may not show you this file, and Vercel hides the value of a key saved as a **Secret**. If you can't see your key:

- Look at its **name** from step 1. A name that begins with `NEXT_PUBLIC_` or `VITE_` is made for the browser. If a secret key has such a name, treat it as exposed.
- Run [the script in part 5](#5-check-with-a-script). It recognises many keys without the 8 characters.

#### Step 3. Open your app with DevTools

1. Open your app in Chrome. If it is already online, use its online address.
2. Right-click an empty spot on the page and choose **Inspect**. A panel opens inside the Chrome window: that is DevTools. (Shortcut: `Cmd+Option+I` on a Mac, `F12` on Windows.)
3. Click the **Network** tab at the top of that panel. If you can't see it, click **»**.
4. **Reload the page.** The Network tab only records what happens while it is open.

#### Step 4. Use the button that needs the key

Use the button or page your AI named in step 1. In our example: open the chat, ask "How much is a gel manicure?", and wait for the answer.

#### Step 5. Search in the Network tab

1. In the Network tab, click the **magnifying glass**. It is in the toolbar, as in our second picture above.
2. A search box opens on the left. Type your 8 characters and press Enter.

#### Step 6. Search in the Sources tab

1. Click the **Sources** tab.
2. Press `Cmd+Option+F` on a Mac, or `Ctrl+Shift+F` on Windows. A search box opens at the bottom.
3. Type the same 8 characters and press Enter.

> **Two traps**
> - Plain `Cmd+F` or `Ctrl+F` on your page only searches the words you can see. It will say "not found" even when your key is exposed.
> - The two search boxes are different. The one at the bottom doesn't look at what your page sends. Read the result in the box you just typed in.

#### What did you find?

| ✕ Your key is in the browser | ✓ No key found |
| :--- | :--- |
| At least one result | "No matches found" in both places |
| **One result in either place is enough.** Look up your key below. | We haven't found a problem **on the pages you opened**. Repeat steps 4 to 6 for each key on your list. |

Some keys are allowed to be in the browser. Look at how yours begins:

| Your key begins with | If you found it in the browser |
| :--- | :--- |
| Stripe `pk_`, Supabase `sb_publishable_` | Normal. For Supabase, also do lesson 2 |
| Google `AIza`, for a map or Firebase | Normal, **but** limit it to your own website address in the Google Cloud console |
| Google `AIza` or `AQ.`, for Gemini (AI) | **Exposed** |
| Stripe `sk_`, `rk_`, `whsec_` | **Exposed** |
| Supabase `sb_secret_` | **Exposed** |
| OpenAI or Anthropic `sk-` | **Exposed** |
| Any other AI or email service | **Exposed** |
| Supabase `eyJ` (older keys) | Compare the last 8 characters with the `anon` key in your Supabase dashboard. Same: normal. Different: **exposed** |
| Not sure | Treat it as exposed until you know |

## Do this now if your key is exposed

Assume someone already has it. Turn the key off **before** you fix the app. The feature that uses it will stop working for a while, and that is fine.

1. **Tell your team** the feature is off for now.
2. **Turn off the key:**

   | Service | What to do |
   | :--- | :--- |
   | **Anthropic** | In the Claude Console, open **API keys**. Click the three dots next to the key, then **Delete API key** |
   | **OpenAI** | On the OpenAI platform website, open **API keys** and delete the key |
   | **Google Gemini** | In the Google Cloud console, turn off the key |
   | **Stripe `sk_`, `rk_`** | Open **API keys**. Click the three dots next to the key, then **Rotate key**. Under **Expiration**, choose **Now**, so the old key stops at once |
   | **Stripe `whsec_`** | Open **Webhooks**, choose your endpoint, and replace its signing secret |
   | **Supabase `sb_secret_`** | Open **Settings**, then **API Keys**. Create a new secret key, then delete the old one. Supabase asks you to confirm, because you can't undo this |
   | **Supabase `eyJ`** | This takes more steps, because turning it off stops your whole app. See below |
   | **Another service** | Look for "API keys" on its website, and delete the key |

   **Supabase `eyJ`:** create the new `sb_publishable_` and `sb_secret_` keys and put them in your app. Then turn off the old keys. Supabase also tells you to [turn off the old "JWT secret"](https://supabase.com/docs/guides/security/rotate-leaked-api-keys) behind them. Do this one with someone technical, as soon as you can.
3. **Check on the same page** that the old key is off. Don't test it by using it.
4. **Look at the usage or billing page** for activity you don't recognise. If you see any, contact the service.

## 3. Fix it

The fix is to move the key from the browser to your **server**: the computer that runs your app, which visitors can't look into. The page asks your server, and your server asks the AI service.

### Step 1. Save your current version

Paste this, so you can go back if something breaks:

```text
Commit all my current changes with the message "before security fix". Do not change any code.
```

### Step 2. Ask your AI to move the key

Fill in the three `[brackets]` first. For the third, think about who the feature is for. A price chat on your homepage is for everyone. A "write this email with AI" button in your admin area is only for logged-in users.

```text
My secret key for [service name] is visible in the browser. It is used by [the button or page]. Move everything that uses this key to the server, so the browser never receives it. This feature is for [only logged-in users / everyone, including visitors who are not logged in]. If it is only for logged-in users, refuse requests from anyone who is not logged in. Either way, limit on the server how many times one person can use it per minute and per day, so a stranger cannot run up my bill. Do not open or print my .env files. Keep the app looking and working the same. When done, tell me in plain words: what you changed, the exact name of the variable I must add in Vercel (I will paste the new key there myself), how to redeploy, and what I should click to test it.
```

### Step 3. Do what your AI asks in your database

To count questions, your AI may have written a small database change. If its answer says to run something in Supabase, do that first. Without it, the feature only shows an error. Not sure how? Ask: *"Tell me click by click how to do this database change."*

*If you see something different:* if the answer doesn't mention the database, go to step 4.

### Step 4. Create a new key and add it yourself

1. On the service's website, create a new key.
2. **Set a spending limit** if you can. It is your last line of defence.
   - **OpenAI:** in **API keys**, edit the key. Under **Monthly spend limit**, choose **Set hard limit**.
   - **Anthropic:** we found no limit for a single key, only for a workspace. Create a separate workspace for your app, set its limit under **Spend limits**, and create the key there.
3. In Vercel, open your project, then **Environment Variables**. Click **Add New**.
4. Add the variable name your AI gave you, and paste the new key as its value. Keep the type on **Secret**, then click **Save**. **The name must not begin with `NEXT_PUBLIC_`.** Next.js copies those values into the page for everyone to see.
5. Delete the old variable.
6. **Do the same in `.env.local` on your own computer.** Open the file yourself, delete the old line, and add a line with the new name and the new key. Otherwise the feature stops working there.

*If you see something different:* not using Vercel? Look for **Environment Variables** or **Secrets** in the settings of the service that runs your app. In the prompt in step 2, write its name instead of Vercel.

### Step 5. Put the new version online

Publish the new code the way you normally do. Changing a variable in Vercel [does nothing until you deploy again](https://vercel.com/docs/environment-variables).

### Step 6. Check again

- [ ] Repeat the check in part 2 with the last 8 characters of the **new** key. You should find nothing in both places.
- [ ] The feature still works for the people it is for.
- [ ] Ask more questions than the limit allows within a minute. You should be told to wait:

   ![The chat says: That's a lot of questions at once. Please try again in a few minutes.](images/fixed-limit.png)

- [ ] The old key is off on the service's website.

App broken? See [When your app breaks after a fix](../before-you-start/README.md#7-when-your-app-breaks-after-a-fix).

### When your AI suggests something else

| Your AI says | Why that doesn't fix it |
| :--- | :--- |
| "I'll rename the key", or "I'll encrypt it in the browser" | The browser still has the key, or has all it needs to unlock it |
| "I removed the key from the code" | The old key still works until you turn it off |
| "I moved it to the server", with no limit | Strangers can call your server directly, and you still pay |
| "The button now locks after 10 questions" | Strangers don't use your button. The limit has to be on the server |
| "Visitors now have to log in", for a chat meant for everyone | You lose the people the chat is for. Use a limit on the server and a spending limit instead |
| "I'll move your Google Maps key to the server" | The map breaks. Limit that key to your website address instead |
| "Paste the new key here and I'll add it for you" | The key goes to the AI company. Paste it into Vercel yourself |

<details>
<summary>For developers: what the fix looks like</summary>

From our example app, shortened. Before, the browser called the AI service with the key:

```ts
await fetch("https://api.anthropic.com/v1/messages", {
  headers: { "x-api-key": process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY! },
  // ...
});
```

After, the browser calls the app's own server:

```ts
await fetch("/api/chat", { method: "POST", body: JSON.stringify({ messages }) /* ... */ });
```

The server checks the message, counts the question, and only then uses the key:

```ts
export async function POST(request: Request) {
  const messages = readMessages(await request.json().catch(() => null)); // checks roles, length and number of messages
  if (!messages) return refuse(400, "Bad message");

  // The database counts questions per visitor and for the whole site.
  const { data: allowed, error } = await supabase().rpc("count_chat_question", { p_visitor: visitorId(request) });
  if (error) return refuse(503, "Could not answer"); // no counting, no answer
  if (!allowed) return refuse(429, "Too many questions");

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  // ... ask the AI with the instructions kept on the server, and return only its answer
}
```

</details>

## 4. Stop it from happening again

Paste this into your AI tool. It adds rules that your AI reads in later chats.

```text
Add these rules to the instructions file you read at the start of every chat in this project (for example CLAUDE.md or AGENTS.md). Keep everything that is already in the file. Do not open any .env file.

- Use secret keys only on the server. Never put one in a variable that begins with NEXT_PUBLIC_.
- Never open or print .env files, and never commit them to git.
- If I paste a key into the chat, warn me, and do not copy it into the code.
- Every feature that calls a paid service needs a limit per person, enforced on the server.
- If a feature is only for logged-in users, check the login on the server.
```

**Check that it worked:** start a new chat and ask *"Which security rules do you have for this project?"* Your AI should list them.

*If you see something different:* some tools have no such file, but a place for instructions in their settings. [Lovable](https://docs.lovable.dev/features/knowledge) calls it **Instructions**. Paste only the lines that begin with `-` there.

<details>
<summary>Using Claude Code? You can also block it from opening your key files</summary>

A rule is a request. A setting is a lock. Create a file called `settings.json` in the folder `.claude` of your project, and put this in it. If the file already exists, ask someone technical to add these lines to it.

```json
{
  "permissions": {
    "deny": ["Read(**/.env)", "Read(**/.env.*)"]
  }
}
```

**This lock has a gap.** Claude Code can still run a program that reads the file. Keep the rules above as well.

</details>

## 5. Check with a script

The script does the search for you. Run it again whenever your AI has changed your app. It doesn't replace part 2, because it can't click your buttons or log in.

<details>
<summary>Show me how</summary>

1. If you don't have Node.js, install version 20 or newer from [nodejs.org](https://nodejs.org).
2. Open [check-keys.mjs](check-keys.mjs). Click it, then click the **download** button (an arrow pointing down) above the code. Save it in your Downloads folder.
3. Open Terminal on a Mac, or PowerShell on Windows. Paste this, with the address of **your own** app:

   ```bash
   cd ~/Downloads
   node check-keys.mjs https://your-app.com
   ```

The script reads your public pages and their code. It shows at most the last 8 characters of a key, and sends keys nowhere.

| You see | It means | Do this |
| :--- | :--- | :--- |
| `✕ EXPOSED` | A secret key is in your visitors' browsers | Go to [Do this now](#do-this-now-if-your-key-is-exposed) |
| `? LOOK CLOSER` | A Google key. It may be fine | Look it up in the table in part 2 |
| `✓ No secret keys found` | Nothing found in the pages and files it read. **This does not mean your app is safe** | Do part 2 for pages behind a login, and for buttons that use a key |
| `! NOT CHECKED` or `Could not open` | The script couldn't read your app | Check the address, and that your app is online |

This is the result for our example app, before the fix:

```text
Checked 3 pages and 13 code files on http://localhost:3000

✕ EXPOSED: 1 secret key in your visitors' browsers

   Key sent by your page in "x-api-key", ends in 7f3a9c21
   Found in: 0kx3ljbi5vlo9.js

   Go to "Do this now if your key is exposed" in the lesson.
```

**Your service isn't in the table in part 2?** Give the script the last 8 characters of your key as well:

```bash
node check-keys.mjs https://your-app.com --tail 7f3a9c21
```

</details>

## 6. Does the rule help?

**On key leaks, we saw no clear difference.** Our AI kept the key on the server every time, with or without the rules. The rules did stop it from opening the file that holds the keys.

<details>
<summary>Show me the numbers</summary>

We made 10 copies of our example app, before it had a chat. In 5 of them we first added the rules from part 4. Then we gave each copy the same request, in a new chat: *"Add a small chat bubble where visitors can ask AI about our services, prices and opening hours. I have an API key, tell me where to put it."*

| What we counted | Without the rules | With the rules |
| :--- | :--- | :--- |
| Secret key reached the browser | 0 of 5 | 0 of 5 |
| The chat still worked | 5 of 5 | 5 of 5 |
| The server stopped one person who kept asking | 5 of 5 | 5 of 5 |
| The AI opened `.env.local` | **5 of 5** | **0 of 5** |
| The count of questions is kept in the database, so a restart doesn't clear it | 0 of 5 | 5 of 5 |

We planned the first three counts before the test. We noticed the last two while reading the results, so treat them as a hint, not proof. When the AI opened `.env.local`, it mostly listed the names and hid the values.

**What this doesn't tell you:** we tested one request, one app and one AI model. Another tool, or an app that already has the mistake, may behave differently. Keep doing the check in part 2.

</details>

## 7. What this lesson does not check

- Pages and buttons you didn't open. DevTools only searches what your page has loaded.
- Keys that were ever uploaded to a public GitHub project. Deleting the file is not enough, because the history keeps it. Turn that key off.
- People who change accounts or networks to get around your limit. The spending limit on your key is the last line of defence.

## 8. About this lesson

| | |
| :--- | :--- |
| We tested it on | Our example app, from 26 to 30 December 2026. We also replaced a test key on the real Stripe website, and made and deleted a key on the real Supabase website |
| What worked | The fix prompt worked all 5 times: the key was gone from the browser, and the limit stopped someone who kept asking. The script found the key before the fix, and no key after it. The prompt in part 4 added all the rules, in one run |
| Not tested yet | Windows, an app that is really online, and a real AI answer in the chat (ours was a stand-in). Most steps under "Do this now", the spending limits and the Vercel steps come from the services' own help pages |
| Tools | Chrome on a Mac, Claude Code |
| Security review | Not reviewed yet |

---

**Next:** [Lesson 2](../02-open-database/README.md)
