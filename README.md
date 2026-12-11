# Apartment 207 🎄🐈

**A tiny pixel-art Christmas home for two people who are far apart.**

A little ginger cat walks down an old apartment hallway to door 207. You knock, the door swings open, and
inside is *your* living room: the tree you chose (classic, golden, snowy, handmade or dark) with your two letters to Santa, a crackling fire, snow falling
outside the window, and presents under the tree that only open on Christmas morning.

I made it for my boyfriend, because we're spending Christmas in two different countries.
Ours is apartment 222. This one, apartment 207, is for you: free, private, and yours.

**→ [Try the demo](https://apartment-207.vercel.app)** · **→ [Make your own](SETUP.md)** (about 30 minutes, no coding) · [En español](SETUP.es.md)

<!-- screenshot / gif here -->

## What's inside

- 🐈 **The cat** walks in with you, naps by the tree, dances now and then, hops onto the windowsill to
  watch pigeons, and comes to say hello when the other person arrives. Tap the floor and she walks there.
- 🎁 **Real presents.** Put a link, a photo and/or a note in the other person's stocking. They see a wrapped
  present with your name on it right away, but they can only open it at **midnight on Christmas**.
  This is enforced by the database, not by hiding buttons: nobody can peek, not even with developer tools.
- ✉️ **Letters to Santa** hanging on the tree: your wishlist (with links, sizes, colours, photos)
  and your own signature. Each of you edits only your own; both can read both.
- 📌 **A post-it board** above the fireplace for little notes and polaroids. A "new" pin shows up when the other person sticks one.
- 🕰️ **A countdown** to Christmas on a retro clock, the same moment for both of you whatever your timezones.
- 🎶 **Your shared Spotify playlist** on the record player (optional, needs Spotify Premium), with a "new" tag
  when the other person adds a song.
- 🏠 **"… is home"**: see when the other person is in the apartment right now.
- 🔔 **Phone notifications** when something new is waiting at home (never what's inside), and at midnight on Christmas.
- 🖼️ **Your photo:** tap the empty frame on the wall to hang one of you two, plus a little portrait of each of you.
- Works on phones (swipe around the room) and computers. Sound is off until you turn it on.

## Private by design

- Only your two accounts can get in. Sign-ups are closed; you create both accounts yourselves.
- Every rule lives in the database (Postgres row-level security), with **79 automated checks**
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
npm run test:security  # the 79 database permission checks (in-memory Postgres)
```

Configuration is all in environment variables: see [`.env.example`](.env.example).
The database is one file: [`supabase/setup.sql`](supabase/setup.sql).
Dev-only URL switches: `?as=one|two` (preview person per tab), `?now=2026-12-24T23:59:50-05:00` (clock), `?cat=window|away|pigeon`.

## License

Free for personal use, not for sale: [CC BY-NC 4.0](LICENSE). Make one for yourselves, for your friends,
change it, share it; please don't sell it or its art.

Made with love (and a lot of help from Claude) by Mafer.
