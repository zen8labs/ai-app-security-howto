# Rules for your AI: exposed key

- Use secret keys only on the server. Never put one in a variable that begins with NEXT_PUBLIC_.
- Never open or print .env files, and never commit them to git.
- If I paste a key into the chat, warn me, and do not copy it into the code.
- Every feature that calls a paid service needs a limit per person, enforced on the server.
- If a feature is only for logged-in users, check the login on the server.
