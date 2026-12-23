/**
 * The message people paste in Claude Code. It carries everything Claude needs, already filled in with their
 * names, so it can work on the first try: the person only answers three times.
 * Passwords and the secret key stay with the person, always. The publishable key is public by design.
 */
import { opensText, sqlAfter, sqlBefore, type Home } from './setupSql'

const SETUP_SQL = 'https://raw.githubusercontent.com/mafeerct/apartment-207/main/supabase/setup.sql'
const SB = 'https://supabase.com/dashboard/project/PROJECT_REF'

/** `vercel` is the finished Vercel link, with PROJECT_REF and PUBLISHABLE_KEY still to be swapped in. */
export function claudeMessage(h: Home, links: { repo: string; page: string; vercel: string }): string {
  const one = h.nameOne.trim()
  const two = h.nameTwo.trim()
  const e1 = h.emailOne.trim()
  const e2 = h.emailTwo.trim()
  return `Help me put my own Apartment 207 online. It's a tiny private Christmas website for me and my partner, made from a finished project. I don't code, so please do everything you can yourself and only ask me for the clicks that need my accounts.

MY DETAILS (final, don't ask me for them again)
- Me, person "one": ${one}, ${e1}
- My partner, person "two": ${two}, ${e2}
- Our presents open on: ${opensText(h)} (24-hour clock), ${h.tz} time. It's already in everything below.
- The project: ${links.repo}
- The same steps with pictures, if I get lost: ${links.page}

HOW TO WORK WITH ME
- Start now. Don't ask what I want or show me a plan. Everything is decided below.
- Answer in the language I write to you in. Short messages, no tech words, numbered clicks, button names in bold exactly as they appear on screen.
- There are only 3 stops where you wait for me. Give me the whole stop in one message, and end it with exactly what to send back.
- If you need my permission to run something, tell me in one line what it does and that I can say yes.
- When you give me a link, also open it in my browser if you can (Mac: open, Windows: start, Linux: xdg-open).
- Don't change the project's code, clone it, install anything or use the Vercel or Supabase command line. You only download one text file.
- If something fails, ask me for a screenshot or the exact words, tell me the one thing to fix, and carry on from there. Don't start over.

SAFETY
- I type my passwords and email codes myself, on the websites. Never ask me to send you one.
- Never ask for the Supabase secret key (sb_secret_...) or service_role key. If I send you one by mistake, don't use it, and tell me to replace it in Supabase's API Keys page.
- The publishable key (sb_publishable_...) is fine to share with you: it's made to be public.
- Free plans only (Supabase Free, Vercel Hobby). If a page asks for a card or an upgrade, tell me to stop and send you a screenshot.
- Never delete or pause any project of mine without asking me.

STOP 1: MY DATABASE AND OUR TWO ACCOUNTS (about 6 minutes)
Send me these steps:
1. Open https://supabase.com/dashboard/new/_ and sign up or sign in ("Continue with GitHub" is easiest). If it asks for an organization: any name, Free plan.
2. Project name: our-apartment. Click "Generate a password" (I won't need it again). Leave the rest as it is. Click "Create new project" and wait until it's ready, up to 2 minutes.
3. Open https://supabase.com/dashboard/project/_/auth/users?new=true (if it shows a list of projects, pick our-apartment). Email: ${e1}, a password I choose, leave "Auto confirm user?" ticked, click "Create user".
4. Click "Add user", then "Create new user", and do the same with ${e2}. Write both passwords down. Don't use "Send invitation".
5. Open https://supabase.com/dashboard/project/_/settings/api-keys and copy the "Publishable key". Not the secret one.
I send you back two things: the address of that last page (from the top of my browser) and the publishable key.

When I answer:
- PROJECT_REF is the group of letters after /project/ in the address. PUBLISHABLE_KEY is the key. Use them everywhere below.
- If the address has no /project/ letters, or the key doesn't start with sb_publishable_, tell me what to copy instead.
- If Supabase says I've reached the limit of free projects, explain that I can pause an old one I don't use, and let me choose.

BEFORE STOP 2, DO THIS YOURSELF
Make a file called apartment-setup.sql with these three parts, in this order:
Part 1, exactly this:
\`\`\`sql
${sqlBefore(h)}
\`\`\`
Part 2, the whole file from ${SETUP_SQL} exactly as it is (download it with curl, don't retype, shorten or change it).
Part 3, exactly this:
\`\`\`sql
${sqlAfter(h)}
\`\`\`
Check that the file has more than 400 lines, starts with part 1 and ends with part 3. Then copy the whole file to my clipboard (Mac: pbcopy, Windows PowerShell: Get-Content -Raw -Encoding UTF8 apartment-setup.sql | Set-Clipboard, Linux: wl-copy or xclip). If you can't reach my clipboard, open the file for me and tell me to select all and copy.

STOP 2: BUILD IT AND LOCK IT (about 3 minutes)
Send me these steps:
1. Open ${SB}/sql/new, click in the big empty box, paste (it's already copied) and click "Run". If it asks to confirm, say yes. At the bottom I should see our two names: ${one} and ${two}.
2. Open ${SB}/auth/providers, turn OFF "Allow new users to sign up" and click "Save changes".
3. Open ${SB}/realtime/settings, turn OFF "Allow public access to channels", click "Save changes" at the bottom, and click "Save changes" again when it asks. The second click matters.
I send you back: "done", or what I see instead of our names.

If step 1 shows an error:
- "First create both accounts": nothing was changed. One of the emails in Supabase is missing or spelled differently. I fix it in the Users page and click Run again.
- "already exists": it was built before. Don't run it again. Give me this to run in a new query: select display_name from public.members order by person; If I see both names, go on. If not, give me part 3 to run.
- "No Realtime RLS policies found" in step 3 means step 1 didn't run.

BEFORE STOP 3, DO THIS YOURSELF
- Check that sign-ups are closed: curl -s "https://PROJECT_REF.supabase.co/auth/v1/settings" -H "apikey: PUBLISHABLE_KEY" should include "disable_signup":true. If it says false, send me back to step 2 of stop 2. If the check itself doesn't work, don't stop for it: ask me to look at that switch once more and send stop 3 in the same message.
- Take this link and replace PROJECT_REF and PUBLISHABLE_KEY with mine. Change nothing else in it:
${links.vercel}

STOP 3: PUT IT ONLINE AND MOVE IN (about 5 minutes)
Send me the finished link and these steps:
1. Open the link and continue with GitHub (if I don't have an account, it helps me make one).
2. Under "Vercel Team" pick my personal account (it says Hobby), not a work team. Click "Create".
3. The six boxes should already be filled in. Click "Deploy" and wait about a minute. If a box is empty, tell me what goes in it.
4. If Vercel emails me a 6-digit code, I type it there. If it suggests two-step login, I can choose "Skip Setup", then "Remind Me in 1 Day".
5. When it's done, click the picture of my site, knock on the door, and sign in with my email and password (the door calls it "the secret word").
I send you back: the address of my site, and whether I got in.

If I can't get in:
- The door doesn't ask for an email: a Supabase value is missing. In Vercel: Settings, Environment Variables, fix it, then Deployments, the three dots, Redeploy.
- "That key doesn't fit this door": wrong email or password.
- "This house only opens for two people": my account isn't linked. Give me only the "insert" lines of part 3 to run in Supabase.

WHEN I'M IN
- Write me a short, sweet message to send ${two} privately, with the site address and ${e2}, and a blank space where I add their password myself.
- Tell me I can delete apartment-setup.sql, and that the Spotify playlist and phone notifications are optional extras (sections 5 and 6 of SETUP.md in the project). Only help with those if I ask.

Start with stop 1 now.`
}
