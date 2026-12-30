# Learn app security before you build with AI

**AI can build your app. This guide shows you what it may forget, and how to check it yourself. No coding needed.**

**[Start lesson 1](01-exposed-api-key/README.md)** | **[See all lessons](#the-learning-path)** | **[Something is leaking right now](#something-is-leaking-right-now)**

---

## Table of contents

- [The problem](#the-problem)
- [How this guide helps](#how-this-guide-helps)
- [The learning path](#the-learning-path)
  - [Lesson 1. Is a stranger using your API key?](01-exposed-api-key/README.md)
  - [Lesson 2. Can a stranger read your database?](02-open-database/README.md)
  - [Lesson 3. If you have someone else's link, can you see their data?](03-other-peoples-data/README.md)
- [See it on our example app](#see-it-on-our-example-app)
- [Something is leaking right now](#something-is-leaking-right-now)
- [Questions](#questions)

---

## The problem

You describe an app, AI builds it, and it works. So it feels finished. But "it works" and "it is safe" are two different things:

- **A security hole shows no error.** Your app looks fine to you, until a stranger finds the hole.
- **You try what should work.** A stranger tries what should not.
- **AI builds what you ask for.** If you don't know what to ask, it may not tell you what is missing.

You don't have to become a programmer. You need to know what can go wrong, where to look, and what to ask your AI. It is much easier to learn that now than after your customers' data is out.

---

## How this guide helps

You learn security step by step, one lesson at a time. Every lesson is about one question, such as "Can a stranger read your database?", and has the same parts:

1. **See it.** A short story with pictures shows what goes wrong.
2. **Check it.** You watch us find the problem in our example app, picture by picture. Then you do the same on an app of your own.
3. **Fix it.** You paste a prompt into your AI tool, then check again. If the app holds real customers' data, [back it up](before-you-start/README.md#9-back-up-your-database) first.
4. **Prevent it.** You give your AI rules to follow while it builds. Rules are a request, not a lock, so you still check.

---

## The learning path

Start with lesson 1 and go down. Lessons about the same thing are next to each other.

| | Lesson | What you learn | Reading time |
| :--- | :--- | :--- | :--- |
| | **Your keys** | | |
| 1 | [Is a stranger using your API key?](01-exposed-api-key/README.md) | Keep the codes that cost you money away from visitors | about 10 min |
| | **Who can see what** | | |
| 2 | [Can a stranger read your database?](02-open-database/README.md) | Lock the place where an app keeps its data | about 12 min |
| 3 | [If you have someone else's link, can you see their data?](03-other-peoples-data/README.md) | Make sure each person sees only their own things | about 10 min |
| 4 | Is your "owner only" page really locked? | Lock a page, instead of only hiding it | *Coming later* |
| 5 | Who else can open the files people upload? | Keep photos, contracts and other files private | *Coming later* |
| | **What strangers send you** | | |
| 6 | Can text that visitors type turn into a command? | Show visitors' text safely | *Coming later* |
| 7 | Can someone get the goods without paying? | Make sure an order was really paid | *Coming later* |
| | **Your AI itself** | | |
| 8 | If AI deletes your data, can you get it back? | Keep backups, and limit what AI may delete | *Coming later* |
| 9 | Is your AI taking orders from a stranger? | Spot hidden orders in things your AI reads | *Coming later* |
| 10 | Is the package your AI just installed real? | Check what your AI installs before you trust it | *Coming later* |

New to words like *server* or *database*? Look them up in [Before you start](before-you-start/README.md#8-words-you-may-not-know).

---

## See it on our example app

Petal Studio is a made-up booking site for a nail studio. The pictures in the lessons come from it. You can get both versions:

| [`vulnerable`](sample-app/vulnerable) | [`fixed`](sample-app/fixed) |
| :--- | :--- |
| Has security holes **on purpose** | The same app after the fixes |

You don't need to run it to follow the lessons. If you are comfortable with some technical setup, here is [how to run it](sample-app/README.md).

> **Never put the `vulnerable` version online.** Run it only on your own computer, with made-up data.

---

## Something is leaking right now

Go straight to the steps that stop it:

- [Your key is exposed](01-exposed-api-key/README.md#do-this-now-if-your-key-is-exposed)
- [A private table is open](02-open-database/README.md#do-this-now-if-a-private-table-is-open)
- [One customer can see or change another's data](03-other-peoples-data/README.md#do-this-now-if-a-can-see-or-change-bs-data)

---

## Questions

**Do I need to code, or download anything?**
No. You read here, click in your browser, and paste prompts into your AI tool.

**Can't I just ask my AI to make the app secure?**
Do ask. But "it is secure now" is only its answer. The lessons show you how to see it with your own eyes.

**Does it work with my tool?**
We tested with Claude Code, Next.js and Supabase. The ideas are the same in Cursor, v0 or Lovable, but the buttons may differ. Every lesson says what we tested, and when. We haven't yet tested the rules in an empty project.

**Is my app safe when I finish?**
Nobody can promise that. You will have looked for common holes and closed the ones you found.

**May I try this on someone else's app?**
No. Only check an app that is yours.

**I got stuck, or found a mistake.**
[Tell us](CONTRIBUTING.md). If you found a security problem in this project, see [SECURITY.md](SECURITY.md).

---

**Ready?** [Start lesson 1](01-exposed-api-key/README.md)
