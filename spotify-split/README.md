# Spotify Split — setup (about 20 minutes, all free tiers)

Friends open a personal link (no accounts). The Telegram bot posts reminders to your group automatically.

## 1. Telegram bot
1. In Telegram, message **@BotFather** → `/newbot` → copy the **bot token**.
2. Add the bot to your group, then send any message in the group.
3. Open `https://api.telegram.org/bot<TOKEN>/getUpdates` in a browser. Find `"chat":{"id":-100...}` — that negative number is your **chat id**.

## 2. Supabase
1. Create a free project at supabase.com. Note the **project ref** (the part before `.supabase.co`).
2. SQL Editor → paste `supabase/schema.sql` → Run.
3. Install the CLI (https://supabase.com/docs/guides/cli), then in this folder:
```
supabase login
supabase link --project-ref YOUR_REF
supabase secrets set ADMIN_TOKEN=pick-a-long-random-string CRON_SECRET=another-long-random-string TELEGRAM_BOT_TOKEN=... TELEGRAM_CHAT_ID=-100...
supabase functions deploy api --no-verify-jwt
```

## 3. Website
1. Open `index.html`, set `API` to `https://YOUR_REF.supabase.co/functions/v1/api`.
2. Drag this folder's `index.html` (in its own folder) onto https://app.netlify.com/drop (or use GitHub Pages / Vercel).

## 4. Use it
1. Open `https://your-site/?t=YOUR_ADMIN_TOKEN` — that's the admin view. Keep this link private.
2. Set the amount and payment details, add your friends (add their Telegram username to get @mentioned).
3. Tap **Copy link** on each friend and DM it to them. It's their personal link — it also remembers them on their phone.
4. Test with **Send Telegram reminder now**.

## 5. Automatic reminders
Edit `supabase/cron.sql` (your ref + CRON_SECRET) and run it in the SQL Editor.
Default: 9 AM Manila time on the 1st, 4th, 7th, 10th, only if someone hasn't paid.

## Notes
- Receipts are private; only the admin and the person who uploaded can open them.
- Anyone with a personal link can mark only themselves paid; you can undo anyone.
- If a friend's link leaks, delete and re-add them.
