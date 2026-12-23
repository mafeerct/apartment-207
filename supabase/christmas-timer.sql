-- Optional: the "presents can be opened" notification, at the day and time you picked.
-- Replace YOUR-PROJECT-REF below with your project's ID (the letters in your Supabase address:
-- https://supabase.com/dashboard/project/THIS-PART), then run it in Supabase → SQL Editor.
--
-- Every 5 minutes in December and January it asks the notify function; the function only sends it once
-- your moment has come (the same rule that opens the presents), and only once.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
select cron.schedule(
  'christmas-notification',
  '*/5 * * 12,1 *',
  $$ select net.http_post(
       url := 'https://YOUR-PROJECT-REF.supabase.co/functions/v1/notify',
       body := '{"kind":"christmas"}'::jsonb,
       headers := '{"Content-Type":"application/json"}'::jsonb
     ) $$
);
