# Make your own Apartment 207

> **Easiest way:** the [guided setup page](https://apartment-207.vercel.app/setup) does most of this for you (it writes the SQL with your names and timezone, links straight to each screen, and has a one-click **Deploy** button). This page is the same thing in writing.

About **15–20 minutes** with the [setup page](https://apartment-207.vercel.app/setup), or about **30 minutes** following this page by hand. No coding. Everything is **free**. You only need a computer and an email address.
One of you does the setup; the other just gets a link and a password at the end.

You'll use three free services:
- **GitHub**: keeps your copy of the code
- **Supabase**: your private database (letters, notes, presents, photos) and the sign-in
- **Vercel**: puts your apartment online at an address like `our-apartment.vercel.app`

> Write down in a note as you go: your Supabase **Project URL**, your **publishable key**, and your site address.

---

## 1. Copy the project (2 min)

1. Create a free account at <https://github.com> if you don't have one.
2. Open this project on GitHub and click the green **Use this template** button → **Create a new repository**.
3. Give it a name (e.g. `our-apartment`), choose **Private**, and click **Create repository**.

## 2. Create your private database (10 min)

**Create the project**
1. Go to <https://supabase.com> → **Start your project** → sign up (the "Continue with GitHub" button is easiest).
2. If it asks you to create an **organization** first, give it any name and choose the **Free** plan.
3. Click **New project** (or open <https://supabase.com/dashboard/new/_>). Name it (e.g. `our-apartment`), click
   **Generate a password** (you won't need it again), keep the region it suggests and leave the other boxes as they are.
4. Wait about 2 minutes while it's created.

**Create the tables and the security rules**
1. In your copy on GitHub, open the folder **supabase** → file **setup.sql** → click the **Copy raw file** button (two squares icon).
2. In Supabase, left sidebar → **SQL Editor** → **New query** → paste.
3. *Optional*: presents open at midnight on Christmas in New York. To use your own timezone, find
   `America/New_York` in the pasted text (Ctrl/Cmd + F) and replace it with yours, e.g. `Europe/Paris`,
   `Europe/London`, `America/Mexico_City`, `America/Los_Angeles`
   ([full list](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones), column "TZ identifier").
4. Click **Run**. You should see **Success. No rows returned**. Run it only once.

**Close the door to strangers**
1. Left sidebar → **Authentication** → **Sign In / Providers** (sometimes called **Providers** or **Settings**).
2. Turn **off** "Allow new users to sign up" and save.

**Create your two accounts**
1. **Authentication** → **Users** → **Add user** → **Create new user**.
2. Enter the first person's email and a password, tick **Auto Confirm User**, and create it.
   Do the same for the second person. (Don't use "Send invitation": its link doesn't work for this.)

**Tell the apartment who is who**
1. **SQL Editor** → **New query** → paste this, put your two emails and names in it, and click **Run**:

```sql
insert into public.members (user_id, person, display_name)
select id, 'one', 'FIRST NAME' from auth.users where email = 'first.person@example.com';
insert into public.members (user_id, person, display_name)
select id, 'two', 'SECOND NAME' from auth.users where email = 'second.person@example.com';
```

2. Check it worked: run `select person, display_name from public.members;`. You should see **2 rows**.
   (Remember who is `one` and who is `two`: you'll use the same order for the names in step 3.)

**Keep "who's home" private**
1. Left sidebar → **Realtime** → **Settings**.
2. Turn **off** "Allow public access to channels" and click **Save changes** at the bottom.

**Copy your two keys**
Left sidebar → **Project Settings** (gear) → **API** / **API Keys**. Copy into your note:
- the **Project URL** (looks like `https://abcdefgh.supabase.co`)
- the **publishable** key (starts with `sb_publishable_`; on older projects it's called **anon public**)

⚠️ Never copy the **service_role** / **secret** key anywhere. The website doesn't need it.

## 3. Put it online (5 min)

1. Go to <https://vercel.com> → **Sign Up** → **Continue with GitHub** (the free **Hobby** plan).
   If Vercel asks you to confirm it's you with a 6-digit code sent to your email, or suggests turning on
   two-step login, that's normal: type the code (or choose "remind me later") and carry on.
2. Click **Add New…** → **Project**. If you're in more than one team, pick your **personal** one (it says **Hobby**), not a work team. Find your repository (`our-apartment`) and click **Import**.
3. Open **Environment Variables** and add these, one by one (Key on the left, Value on the right):

| Key | Value |
|---|---|
| `VITE_NAME_ONE` | the first name (same person as `one` above) |
| `VITE_NAME_TWO` | the second name |
| `VITE_TREE` | your tree: `classic`, `golden`, `snowy`, `handmade` or `dark` (or leave out for classic) |
| `VITE_TIMEZONE` | the same timezone as in step 2, e.g. `Europe/Paris` (or leave out for New York) |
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
a wish in their letter or a new song, and one at midnight on Christmas.

1. In GitHub, open your copy → **supabase/functions/notify/index.ts** → click the **Copy raw file** button
   (two squares, top right of the file).
2. Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**.
3. Select everything in the editor and delete it, then paste what you copied.
4. At the bottom, **Function name**: `notify` → **Deploy function**.
5. When it opens, go to the **Settings** tab, turn **off** "Verify JWT with legacy secret" → **Save changes**.
   (The function checks who is calling it by itself.)
6. *(Christmas notification)* In GitHub open **supabase/christmas-timer.sql**, copy it, paste it in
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
