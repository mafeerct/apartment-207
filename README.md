# Apartment 207 🌟🎄

**For my girlies in a long-distance relationship**

A tiny pixel christmas apartment for you and your person. Free template, 15-20 min setup, runs on your own
free accounts so only you two have the key.

**→ [try the demo](https://apartment-207.vercel.app)** · **[step-by-step setup](https://apartment-207.vercel.app/setup)**

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fmafeerct%2Fapartment-207&project-name=our-apartment&repository-name=our-apartment&env=VITE_NAME_ONE%2CVITE_NAME_TWO%2CVITE_TIMEZONE%2CVITE_OPENS_AT%2CVITE_SUPABASE_URL%2CVITE_SUPABASE_PUBLISHABLE_KEY&envDefaults=%7B%22VITE_OPENS_AT%22%3A%222026-12-25%2000%3A00%22%7D&envDescription=Your+two+names%2C+when+presents+open%2C+and+the+two+values+you+copied+from+Supabase.+The+setup+page+shows+each+one+ready+to+copy.&envLink=https%3A%2F%2Fapartment-207.vercel.app%2Fsetup%23deploy)

<img src="docs/apartment.gif" alt="the pixel living room: a christmas tree with letters hanging on it, snow falling outside the window, a fire, and a ginger cat sitting by the presents" width="360" />

This is my second Christmas without my boyfriend so to feel a little closer I decided to build 
my own living room. Where we can hang out together on this holiday, even when we're about 9,500 km apart.

Basically you each get a key to the same place, a ginger cat walks you down the hallway, you knock,
and you're in your living room with a: xmas tree, fire, snow outside, your letters to Santa hanging on the
branches. There's a board for you to leave each other post-its, you can make a playlist on Spotify, add
songs to it and listen from your record player, and put a real present under the tree (a link, a photo,
a little note). You can both see the presents sitting there with your names on them, but nobody can open
anything until the day and time you two pick. Then you open them together, wherever you both are!

This is a first version, it's a little test for this season. After the holidays the apartment might
grow (we'll see 🤞)

If you make one, I'd love to see it. Send me all your feedback on Instagram:
[@maferyaps](https://instagram.com/maferyaps) and I hope it helps, or at least makes you smile.

## Make your own (about 15-20 minutes, no coding required)

1. **Open the [step-by-step setup page](https://apartment-207.vercel.app/setup)** and type your two names and emails.
   It writes everything for you, and has a message you can paste in Claude Code if you want it to go through the steps with you.
2. **Create a free Supabase project**, make your two accounts, and paste the one text the page gives you.
3. **Put it online**: the page opens Vercel with almost everything filled in, you only paste your publishable key.
   (Or use this button and fill in the 6 values yourself:)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fmafeerct%2Fapartment-207&project-name=our-apartment&repository-name=our-apartment&env=VITE_NAME_ONE%2CVITE_NAME_TWO%2CVITE_TIMEZONE%2CVITE_OPENS_AT%2CVITE_SUPABASE_URL%2CVITE_SUPABASE_PUBLISHABLE_KEY&envDefaults=%7B%22VITE_OPENS_AT%22%3A%222026-12-25%2000%3A00%22%7D&envDescription=Your+two+names%2C+when+presents+open%2C+and+the+two+values+you+copied+from+Supabase.+The+setup+page+shows+each+one+ready+to+copy.&envLink=https%3A%2F%2Fapartment-207.vercel.app%2Fsetup%23deploy)

| Value Vercel asks for | What to put |
|---|---|
| `VITE_NAME_ONE` | Your name, as it should appear on your letter and presents |
| `VITE_NAME_TWO` | The other person's name |
| `VITE_TIMEZONE` | Your timezone, e.g. `Europe/Paris` or `America/Mexico_City` (the setup page picks yours) |
| `VITE_OPENS_AT` | The day and time presents open, in that timezone, e.g. `2026-12-25 20:00` (24-hour clock) |
| `VITE_SUPABASE_URL` | Your Supabase Project URL, like `https://abcdefgh.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Your Supabase **publishable** key (starts with `sb_publishable_`). Never the secret one |

Prefer a written guide? [English](SETUP.md) · [En español](SETUP.es.md)

## What's inside

- 🐈 **The cat** walks in with you, naps by the tree, dances now and then, hops onto the windowsill to
  watch pigeons, and comes to say hello when the other person arrives. Tap the floor and she walks there.
- 🎁 **Real presents.** Put a link, a photo and/or a note in the other person's stocking. They see a wrapped
  present with your name on it right away, but they can only open it at **the day and time you two pick**.
  This is enforced by the database, not by hiding buttons: nobody can peek, not even with developer tools.
- ✉️ **Letters to Santa** hanging on the tree: your wishlist (with links, sizes, colours, photos)
  and your own signature. Each of you edits only your own; both can read both.
- 📌 **A post-it board** above the fireplace for little notes and polaroids. A "new" pin shows up when the other person sticks one.
- 🕰️ **A countdown** to your presents on a retro clock, the same moment for both of you whatever your timezones.
- 🎶 **Your shared Spotify playlist** on the record player (optional, needs Spotify Premium), with a "new" tag
  when the other person adds a song.
- 🏠 **"… is home"**: see when the other person is in the apartment right now.
- 🔔 **Phone notifications** when something new is waiting at home (never what's inside), and when the presents can be opened.
- 🖼️ **Your photo:** tap the empty frame on the wall to hang one of you two, plus a little portrait of each of you.
- Works on phones (swipe around the room) and computers. Sound is off until you turn it on.

## Private by design

- Only your two accounts can get in. Sign-ups are closed; you create both accounts yourselves.
- Every rule lives in the database (Postgres row-level security), with **93 automated checks**
  (`npm run test:security`) that try to break them: strangers, peeking at presents early, editing the other's letter…
- Photos live in private storage and are only shown through links that expire after an hour.
- The site asks search engines not to index it.
- It runs on **your own** free Supabase and Vercel accounts: nobody else (including me) can see your data.

## Built with

React + TypeScript + Vite, Motion, Supabase (database, sign-in, storage, realtime), the official
Spotify Web Playback SDK, and all sounds synthesised in the browser with Web Audio.

## For developers

```bash
npm install
npm run dev            # http://127.0.0.1:5173, runs as a preview until Supabase is configured
npm run build          # type-check + production build
npm run test:security  # the 93 database permission checks (in-memory Postgres)
```

Configuration is all in environment variables: see [`.env.example`](.env.example).
The database is one file: [`supabase/setup.sql`](supabase/setup.sql).
Dev-only URL switches: `?as=one|two` (preview person per tab), `?now=2026-12-24T23:59:50-05:00` (clock), `?cat=window|away|pigeon`.

## License

Free for personal use, not for sale: [CC BY-NC 4.0](LICENSE). Make one for yourselves, for your friends,
change it, share it; please don't sell it or its art.

Made with love (and a lot of help from Claude) by Mafer.
