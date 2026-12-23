# Make your own Apartment 207

> **Easiest way:** the [guided setup page](https://apartment-207.vercel.app/setup) does most of this for you (it writes the SQL with your names and the moment your presents open, links straight to each screen, and has a one-click **Deploy** button). This page is the same thing in writing.

About **15–20 minutes** with the [setup page](https://apartment-207.vercel.app/setup), or about **30 minutes** following this page by hand. No coding. Everything is **free**. You only need a computer and an email address.
One of you does the setup; the other just gets a link and a password at the end.

You'll use three free services:
- **GitHub**: keeps your copy of the code
- **Supabase**: your private database (letters, notes, presents, photos) and the sign-in
- **Vercel**: puts your apartment online at an address like `our-apartment.vercel.app`

> Write down in a note as you go: your Supabase **Project URL**, your **publishable key**, and your site address.

---

## 1. Create your private database (5 min)

**Create the project**
1. Go to <https://supabase.com> → **Start your project** → sign up (the "Continue with GitHub" button is easiest).
2. If it asks you to create an **organization** first, give it any name and choose the **Free** plan.
3. Click **New project** (or open <https://supabase.com/dashboard/new/_>). Name it (e.g. `our-apartment`), click
   **Generate a password** (you won't need it again), keep the region it suggests and leave the other boxes as they are.
4. Wait about 2 minutes while it's created.

## 2. Make it yours (5 min)

**Create your two accounts**
1. **Authentication** → **Users** → **Add user** → **Create new user**.
2. Enter the first person's email and a password, tick **Auto Confirm User**, and create it.
   Do the same for the second person. (Don't use "Send invitation": its link doesn't work for this.)

**Build the apartment**
1. Open [supabase/setup.sql](supabase/setup.sql) and click the **Copy raw file** button (two squares icon).
2. In Supabase, left sidebar → **SQL Editor** → **New query** → paste. Don't run it yet.
3. Go to the very end of what you pasted and paste this below it, with your two emails and names:

```sql
insert into public.members (user_id, person, display_name)
select id, 'one', 'FIRST NAME' from auth.users where email = 'first.person@example.com';
insert into public.members (user_id, person, display_name)
select id, 'two', 'SECOND NAME' from auth.users where email = 'second.person@example.com';
```

4. *Optional*: presents open at midnight on Christmas in New York. To pick your own day and time (one when you're
   both awake!), find `timestamp '2026-12-25 00:00:00' at time zone 'America/New_York'` in the pasted text
   (Ctrl/Cmd + F) and change the date, the time (24-hour clock) and the timezone, e.g.
   `timestamp '2026-12-25 20:00:00' at time zone 'Europe/Paris'`
   ([timezone list](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones), column "TZ identifier").
5. Click **Run**, only once. You should see **Success. No rows returned**.
6. Check it worked: in a **New query**, run `select person, display_name from public.members;`. You should see **2 rows**.
   (Remember who is `one` and who is `two`: you'll use the same order for the names in step 3.)

**Close the door to strangers**
1. Left sidebar → **Authentication** → **Sign In / Providers** (sometimes called **Providers** or **Settings**).
2. Turn **off** "Allow new users to sign up" and save.

**Keep "who's home" private**
1. Left sidebar → **Realtime** → **Settings**.
2. Turn **off** "Allow public access to channels" and click **Save changes** at the bottom.
   It asks you to confirm: click **Save changes** again, or it won't be saved.

**Copy your two keys**
Left sidebar → **Project Settings** (gear) → **API** / **API Keys**. Copy into your note:
- the **Project URL** (looks like `https://abcdefgh.supabase.co`)
- the **publishable** key (starts with `sb_publishable_`; on older projects it's called **anon public**)

⚠️ Never copy the **service_role** / **secret** key anywhere. The website doesn't need it.

## 3. Put it online (5 min)

1. Open [this Vercel page](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fmafeerct%2Fapartment-207&project-name=our-apartment&repository-name=our-apartment&env=VITE_NAME_ONE%2CVITE_NAME_TWO%2CVITE_TIMEZONE%2CVITE_OPENS_AT%2CVITE_SUPABASE_URL%2CVITE_SUPABASE_PUBLISHABLE_KEY&envDefaults=%7B%22VITE_OPENS_AT%22%3A%222026-12-25%2000%3A00%22%7D&envDescription=Your+two+names%2C+when+presents+open%2C+and+the+two+values+you+copied+from+Supabase.+The+setup+page+shows+each+one+ready+to+copy.&envLink=https%3A%2F%2Fapartment-207.vercel.app%2Fsetup%23deploy) and choose **Continue with GitHub**.
   Vercel makes your own copy of the code on GitHub (if you don't have an account, it asks you to make one).
   If it sends a 6-digit code to your email or suggests two-step login, that's normal: type the code (or choose **Skip Setup**, then **Remind Me in 1 Day**) and carry on.
2. Under **Vercel Team**, pick your **personal** account (it says **Hobby**), not a work team, and click **Create**.
3. Fill in the boxes:

| Key | Value |
|---|---|
| `VITE_NAME_ONE` | the first name (same person as `one` above) |
| `VITE_NAME_TWO` | the second name |
| `VITE_TIMEZONE` | the same timezone as in step 2, e.g. `Europe/Paris` (New York is `America/New_York`) |
| `VITE_OPENS_AT` | the same day and time as in step 2, e.g. `2026-12-25 20:00` |
| `VITE_SUPABASE_URL` | your Project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | your publishable key |

4. Click **Deploy** and wait a minute. 🎉 Click the picture of your site to open it, and copy its address
   (e.g. `https://our-apartment.vercel.app`) into your note.
5. Open it, knock on the door, and sign in with your email and password. You only need to do it once per device.

**Did something not work?** If the door doesn't ask for your email, the Supabase variables are missing or
mistyped: in Vercel, **Settings** → **Environment Variables**, fix them, then **Deployments** → the three dots
on the latest one → **Redeploy**. (Every time you change a variable, redeploy.)

## 4. Hang your photo (1 min)

Nothing to set up: once you're inside, there's an **empty frame on the wall** next to the window.
Tap it and choose a photo of you two from your phone or computer. That's it.

- To change it later, tap the photo → **change photo**. Either of you can, and the newest one wins.
- It's made smaller in your browser before it's saved, and only you two can see it
  (private storage, links that expire after an hour).
- Each of you also picks a little portrait of yourself the first time you come in.

## 5. Your Spotify playlist on the record player (optional, 10 min)

This needs **Spotify Premium** for whoever wants to listen in the apartment.

1. In Spotify, create a playlist for you two, open it → **⋯** → **Invite collaborators** and send the link to the other person.
   Then **⋯** → **Share** → **Copy link to playlist**.
2. Go to <https://developer.spotify.com/dashboard>, sign in with your Spotify account, accept the terms, and click **Create app**:
   - App name: `Our apartment` · Description: anything
   - Redirect URI: your site address + `/callback`, e.g. `https://our-apartment.vercel.app/callback` → **Add**
   - Tick **Web Playback SDK** and **Web API**, accept, **Save**.
3. In the app → **Settings** → **User Management**: add **both** of you (name + the email of each Spotify account).
   The email must be the one of the Spotify account, which can be different from the one you sign in to the apartment with.
4. Copy the **Client ID** (there is no secret to copy: none is needed).
5. In Vercel → **Settings** → **Environment Variables**, add:
   - `VITE_SPOTIFY_PLAYLIST` = the playlist link
   - `VITE_SPOTIFY_CLIENT_ID` = the Client ID
6. **Deployments** → ⋯ → **Redeploy**. Then tap the record player → **Connect Spotify**.

Music never plays by itself, and each of you listens on your own device (it isn't synchronised).

## 6. Phone notifications (optional, 5 min)

A little notification when the other person leaves you a post-it, a present (never saying what it is),
a wish in their letter or a new song, and one when the presents can be opened.

1. In GitHub, open your copy → **supabase/functions/notify/index.ts** → click the **Copy raw file** button
   (two squares, top right of the file).
2. Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**.
3. Select everything in the editor and delete it, then paste what you copied.
4. At the bottom, **Function name**: `notify` → **Deploy function**.
5. When it opens, go to the **Settings** tab, turn **off** "Verify JWT with legacy secret" → **Save changes**.
   (The function checks who is calling it by itself.)
6. *("presents can be opened" notification)* In GitHub open **supabase/christmas-timer.sql**, copy it, paste it in
   Supabase → **SQL Editor** → **New query**, replace `YOUR-PROJECT-REF` with the letters in your
   Supabase address (`supabase.com/dashboard/project/`**these-letters**) and click **Run**.

Now each of you, on your own phone: open the site, tap the little envelope **"alerts off"** in the corner
and allow notifications. A first "Notifications are on 🎄" arrives right away.
- **iPhone/iPad:** first add the site to your Home Screen (Safari → Share → **Add to Home Screen**),
  then open it from that icon. Notifications only work from there (iOS 16.4 or newer).
- A new song is noticed the next time whoever added it opens the house (Spotify doesn't tell websites).

## 7. Invite the other person 💌

Send them, privately: the site address, their email, and their password. They knock, sign in once, and they're home.

---

### Good to know
- **Is it really private?** Yes. Everything is checked by your database's rules, not by hiding buttons:
  presents can't be opened early, nobody can edit the other's letter, and strangers can't sign in.
  The address is not secret (only the door is visible), but there's nothing behind it without your password.
- **Forgot a password?** Supabase → Authentication → Users → the person → **⋯** → reset or set a new password.
- **Free plans**: Supabase pauses projects after a week without any visit; just open the site (or click **Restore** in Supabase).
- **Next Christmas**: dates are set for 2026 for now. An update is coming.

### Change when the presents open

Two places, with the same day, time and timezone in both:
1. Supabase → **SQL Editor** → **New query** → paste this with your day, time (24-hour clock) and timezone → **Run**:

```sql
create or replace function public.christmas_has_come()
returns boolean language sql stable set search_path = ''
as $$ select now() >= (timestamp '2026-12-25 20:00:00' at time zone 'Europe/Paris') $$;
```

2. Vercel → **Settings** → **Environment Variables** → change `VITE_OPENS_AT` (e.g. `2026-12-25 20:00`) and `VITE_TIMEZONE`,
   then **Deployments** → ⋯ → **Redeploy**. This one is the countdown; the first one is the real lock.

---

## Doing it with Claude Code

The [setup page](https://apartment-207.vercel.app/setup) writes a ready-to-paste message for Claude Code with everything already in it. Use that one: you only answer 3 times.

## If you're Claude Code helping someone with this

If they pasted the message from the setup page, follow that message. If not:

- Ask for everything in one go: both names, both emails, their timezone, and the day and time they want presents to open. Then only stop 3 times: (1) database and accounts, (2) build it and lock it, (3) put it online.
- Do the preparation yourself. Don't clone or change the code, install anything or use a command line for Vercel or Supabase.
- They make the accounts and type the passwords and email codes themselves. Never ask for those, or for the **secret** / **service_role** key, and never put them in a file. The publishable key is public by design, they can send it to you.
- Make the database text for them so it's a single paste: all of `supabase/setup.sql`, then the function from "Change when the presents open" with their moment, then the two `insert` lines from step 2 with their names and emails.
  The two accounts must exist first, or those lines add nobody.
- Make the Vercel link for them too: `envDefaults` (URL-encoded JSON) fills in all six boxes.
- It's done when the door asks for an email, both people can sign in, and new sign-ups are off.
