-- Optional: the "Merry Christmas!" notification at midnight on Christmas.
-- Replace YOUR-PROJECT-REF below with your project's ID (the letters in your Supabase address:
-- https://supabase.com/dashboard/project/THIS-PART), then run it in Supabase → SQL Editor.
--
-- Every 5 minutes on 24–25 December it asks the notify function; the function only sends it once
-- your Christmas midnight has come (the same rule that opens the presents), and only once.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
select cron.schedule(
  'christmas-notification',
  '*/5 * 24,25 12 *',
  $$ select net.http_post(
       url := 'https://YOUR-PROJECT-REF.supabase.co/functions/v1/notify',
       body := '{"kind":"christmas"}'::jsonb,
       headers := '{"Content-Type":"application/json"}'::jsonb
     ) $$
);
