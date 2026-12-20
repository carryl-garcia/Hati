-- Run AFTER deploying the function. Replace YOUR_REF and YOUR_CRON_SECRET.
-- Posts to your Telegram group at 9:00 AM Manila time on the 1st, 4th, 7th and 10th
-- (01:00 UTC). It only sends if someone is still unpaid.
select cron.schedule('spotify-remind', '0 1 1,4,7,10 * *', $$
  select net.http_post(
    url := 'https://YOUR_REF.supabase.co/functions/v1/api',
    headers := '{"Content-Type":"application/json","x-cron-secret":"YOUR_CRON_SECRET"}'::jsonb,
    body := '{"action":"remind"}'::jsonb
  );
$$);
-- To stop it later:  select cron.unschedule('spotify-remind');
