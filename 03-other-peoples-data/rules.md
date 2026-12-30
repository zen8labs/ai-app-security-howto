# Rules for your AI: other people's data

- Everything that takes an ID (page, server action, API route, database function) must check on the server that the record belongs to the logged-in person, or that their role allows it. Do this for reading, changing and deleting.
- A server action is a public API. Anyone can call it, even when no button is shown. Check inside every action.
- Get the current user on the server from the verified login. With Supabase, use getClaims() or getUser(), and never trust getSession() on the server.
- Never trust an ID, a role or a user ID that the browser sends.
- Decide who may see a page before loading its data, on the server.
- A long random ID is not protection. Hiding a button is not protection.
