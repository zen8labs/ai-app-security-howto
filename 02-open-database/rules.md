# Rules for your AI: open database

- Every new Supabase table gets Row Level Security and its policies in the same change that creates it.
- Never turn Row Level Security off to fix an error. "Permission denied" can mean a missing grant: grant only to the role that needs it, and never grant a private table to anon.
- Never write a policy that lets every logged-in user read private data.
- Every update policy has a "with check", so a row cannot be moved to another user.
- Keep roles in a separate table that users cannot change, or in app_metadata. Never use user_metadata to decide what someone may do.
- Views must respect Row Level Security (security_invoker = true).
- Use the Supabase secret key only on the server. Code that uses it must check who is asking.
