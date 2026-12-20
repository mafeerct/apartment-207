/**
 * /setup — the guided, step-by-step way to make your own apartment, for people who don't code.
 *
 * Nothing typed here leaves the browser: the names, emails and timezone only fill in the SQL and the
 * values to copy. It is a page of instructions; the apartment itself (and its security) is untouched.
 * The setup SQL is bundled from supabase/setup.sql at build time, so it always matches this version.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import setupSqlRaw from '../../supabase/setup.sql?raw'
import './setup.css'

const REPO = 'https://github.com/mafeerct/apartment-207'
const SETUP_PAGE = 'https://apartment-207.vercel.app/setup'
const SB = 'https://supabase.com/dashboard/project/_' // "_" = Supabase opens it in your project
const TREES = ['classic', 'golden', 'snowy', 'handmade', 'dark'] as const

export const DEPLOY_URL =
  'https://vercel.com/new/clone?' +
  new URLSearchParams({
    'repository-url': REPO,
    'project-name': 'our-apartment',
    'repository-name': 'our-apartment',
    env: 'VITE_NAME_ONE,VITE_NAME_TWO,VITE_TIMEZONE,VITE_SUPABASE_URL,VITE_SUPABASE_PUBLISHABLE_KEY',
    envDescription:
      'Your two names, your timezone, and the two values you copied from Supabase. The setup page shows each one ready to copy.',
    envLink: `${SETUP_PAGE}#deploy`,
  }).toString()

const sqlText = (s: string) => `'${s.replace(/'/g, "''")}'`
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim())

function guessTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York'
  } catch {
    return 'America/New_York'
  }
}
function allTimezones(): string[] {
  try {
    return (Intl as unknown as { supportedValuesOf(k: string): string[] }).supportedValuesOf('timeZone')
  } catch {
    return ['America/New_York', 'America/Mexico_City', 'America/Los_Angeles', 'Europe/London', 'Europe/Paris', 'Europe/Zurich']
  }
}

export default function SetupGuide() {
  const [nameOne, setNameOne] = useState('')
  const [emailOne, setEmailOne] = useState('')
  const [nameTwo, setNameTwo] = useState('')
  const [emailTwo, setEmailTwo] = useState('')
  const [tz, setTz] = useState(guessTimezone)
  const [tree, setTree] = useState<(typeof TREES)[number]>('classic')
  const [dashUrl, setDashUrl] = useState('')
  const zones = useMemo(allTimezones, [])

  useEffect(() => {
    document.title = 'Make your own apartment · setup'
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
  }, [])

  const n1 = nameOne.trim() || 'FIRST NAME'
  const n2 = nameTwo.trim() || 'SECOND NAME'
  const e1 = emailOne.trim() || 'first.person@example.com'
  const e2 = emailTwo.trim() || 'second.person@example.com'
  const ready = !!nameOne.trim() && !!nameTwo.trim() && emailOk(emailOne) && emailOk(emailTwo)
  const sameEmail = ready && emailOne.trim().toLowerCase() === emailTwo.trim().toLowerCase()

  const setupSql = useMemo(() => setupSqlRaw.split("'America/New_York'").join(sqlText(tz)), [tz])
  const membersSql = [
    `insert into public.members (user_id, person, display_name)`,
    `select id, 'one', ${sqlText(n1)} from auth.users where lower(email) = lower(${sqlText(e1)});`,
    `insert into public.members (user_id, person, display_name)`,
    `select id, 'two', ${sqlText(n2)} from auth.users where lower(email) = lower(${sqlText(e2)});`,
    ``,
    `-- check: this should show 2 rows`,
    `select person, display_name from public.members;`,
  ].join('\n')

  // the project address from the browser bar → https://<ref>.supabase.co
  const ref = dashUrl.match(/supabase\.com\/dashboard\/project\/([a-z0-9]{10,})/i)?.[1] ?? dashUrl.match(/https?:\/\/([a-z0-9]{10,})\.supabase\.co/i)?.[1]
  const projectUrl = ref ? `https://${ref}.supabase.co` : ''

  return (
    <div className="setup-root">
      <main className="setup">
        <header className="setup-head">
          <img src="/icon-192.png" alt="" width={72} height={72} />
          <div>
            <p className="setup-kicker">Apartment 207</p>
            <h1>Make your own apartment</h1>
            <p className="setup-lede">
              About 15–20 minutes · free · no coding. One of you does this; the other just gets a link and a password at the end.
            </p>
          </div>
        </header>

        <section className="setup-card setup-form" aria-labelledby="you">
          <h2 id="you">First, the two of you</h2>
          <p className="setup-note">These only fill in the steps below. Nothing you type here is sent or saved anywhere.</p>
          <div className="setup-grid">
            <Field label="Your name" value={nameOne} onChange={setNameOne} placeholder="Mafer" />
            <Field label="Your email" value={emailOne} onChange={setEmailOne} placeholder="you@email.com" type="email" bad={!!emailOne && !emailOk(emailOne)} />
            <Field label="Their name" value={nameTwo} onChange={setNameTwo} placeholder="Louis" />
            <Field label="Their email" value={emailTwo} onChange={setEmailTwo} placeholder="them@email.com" type="email" bad={!!emailTwo && !emailOk(emailTwo)} />
          </div>
          <div className="setup-grid">
            <label className="setup-field">
              <span>Christmas opens at midnight in</span>
              <select value={tz} onChange={(e) => setTz(e.target.value)}>
                {zones.map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </select>
            </label>
            <label className="setup-field">
              <span>Your tree</span>
              <select value={tree} onChange={(e) => setTree(e.target.value as (typeof TREES)[number])}>
                {TREES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          </div>
          {sameEmail && <p className="setup-warn">The two emails are the same: each of you needs your own.</p>}
        </section>

        <Step n={1} id="project" title="Create your private database" time="5 min">
          <p>
            Sign up at Supabase (the <b>Continue with GitHub</b> button is easiest). If it asks you to create an{' '}
            <b>organization</b> first, give it any name and pick the <b>Free</b> plan. If it asks which organization, pick yours.
            Then fill in the project: any name, click <b>Generate a password</b> (you won’t need it again), keep the region it
            suggests, leave the other boxes as they are, and click <b>Create new project</b>.
          </p>
          <Go href="https://supabase.com/dashboard/new/_">Open “New project” in Supabase</Go>
          <Mock url="supabase.com/dashboard/new/…" title="Create a new project">
            <MockRow label="Project name" value="our-apartment" />
            <MockRow label="Database password" value="Generate a password" />
            <MockRow label="Region" value="the one it suggests" />
            <MockButton>Create new project</MockButton>
          </Mock>
          <p className="setup-note">It takes about 2 minutes to get ready. Keep this page open.</p>
        </Step>

        <Step n={2} id="tables" title="Add the rooms and the locks" time="1 min">
          <p>
            Copy the setup below (it already has your timezone), paste it in Supabase’s SQL Editor and click <b>Run</b>. You should
            see <b>Success. No rows returned</b>. Run it only once.
          </p>
          <CopyBlock label="setup.sql" text={setupSql} preview={`-- Apartment 207 setup · Christmas in ${tz}\n-- ${setupSql.split('\n').length} lines: copy it whole with the button →`} />
          <Go href={`${SB}/sql/new`}>Open the SQL Editor</Go>
          <Mock url="supabase.com/dashboard/project/…/sql/new" title="SQL Editor">
            <div className="mock-code">create table public.members (…</div>
            <MockButton>Run</MockButton>
            <div className="mock-ok">Success. No rows returned</div>
          </Mock>
        </Step>

        <Step n={3} id="door" title="Close the door to strangers" time="1 min">
          <p>
            Turn <b>off</b> “Allow new users to sign up” and save. Then in Realtime settings, turn <b>off</b> “Allow public access to channels”
            and click <b>Save changes</b> at the bottom. Now only the two accounts you create can come in.
          </p>
          <div className="setup-gos">
            <Go href={`${SB}/auth/providers`}>Open sign-in settings</Go>
            <Go href={`${SB}/realtime/settings`}>Open Realtime settings</Go>
          </div>
          <Mock url="supabase.com/dashboard/project/…/auth/providers" title="Sign In / Providers">
            <MockToggle label="Allow new users to sign up" />
            <MockButton>Save changes</MockButton>
          </Mock>
          <Mock url="supabase.com/dashboard/project/…/realtime/settings" title="Realtime Settings">
            <MockToggle label="Allow public access to channels" />
            <MockButton>Save changes</MockButton>
          </Mock>
        </Step>

        <Step n={4} id="accounts" title="Make your two keys" time="2 min">
          <p>
            <b>Add user</b> → <b>Create new user</b>, once for each of you. Type the email and a password, and tick <b>Auto Confirm User</b>.
            (Don’t use “Send invitation”: its link doesn’t work for this.)
          </p>
          <ul className="setup-list">
            <li>
              {n1}: <Copy text={e1} />
            </li>
            <li>
              {n2}: <Copy text={e2} />
            </li>
          </ul>
          <Go href={`${SB}/auth/users`}>Open Users</Go>
          <Mock url="supabase.com/dashboard/project/…/auth/users" title="Create new user">
            <MockRow label="Email" value={e1} />
            <MockRow label="Password" value="••••••••" />
            <MockCheck label="Auto Confirm User" />
            <MockButton>Create user</MockButton>
          </Mock>
        </Step>

        <Step n={5} id="members" title="Tell the apartment who is who" time="1 min">
          <p>Paste this in a new SQL Editor tab and click <b>Run</b>. At the bottom you should see 2 rows with your names.</p>
          {!ready && <p className="setup-warn">Fill in both names and emails at the top first: they go into this SQL.</p>}
          <CopyBlock label="members.sql" text={membersSql} disabled={!ready || sameEmail} />
          <Go href={`${SB}/sql/new`}>Open a new SQL Editor tab</Go>
        </Step>

        <Step n={6} id="keys" title="Copy your two addresses" time="1 min">
          <p>
            Paste here the address of any Supabase page of your project (from your browser’s address bar), and your Project URL appears
            ready to copy. Then copy the <b>publishable</b> key (it starts with <code>sb_publishable_</code>).
          </p>
          <label className="setup-field">
            <span>Your Supabase page address</span>
            <input value={dashUrl} onChange={(e) => setDashUrl(e.target.value)} placeholder="https://supabase.com/dashboard/project/abcd…" />
          </label>
          {projectUrl && (
            <p>
              Project URL: <Copy text={projectUrl} />
            </p>
          )}
          <Go href={`${SB}/settings/api-keys`}>Open API Keys</Go>
          <Mock url="supabase.com/dashboard/project/…/settings/api-keys" title="API Keys">
            <MockRow label="Publishable key" value="sb_publishable_••••••" target />
            <MockRow label="Secret key" value="never copy this one" danger />
          </Mock>
          <p className="setup-warn">Never copy the <b>secret</b> / <b>service_role</b> key anywhere. The website doesn’t need it.</p>
        </Step>

        <Step n={7} id="deploy" title="Put it online" time="3 min">
          <p>
            Click the button. Vercel makes your own copy of the code on GitHub (if you don’t have a GitHub account, it asks you to make
            one, free) and asks for 5 values. Copy them from here, then click <b>Deploy</b>.
          </p>
          <p className="setup-note">
            Under <b>Vercel Team</b>, pick your <b>personal</b> account (it says <b>Hobby</b>, free), not a work team.
            Vercel may also ask you to confirm it’s you with a 6-digit code sent to your email, or suggest turning on
            two-step login: both are normal. Type the code (or choose “remind me later”) and carry on.
          </p>
          <a className="setup-deploy" href={DEPLOY_URL} target="_blank" rel="noreferrer">
            <img src="https://vercel.com/button" alt="Deploy with Vercel" height={32} />
          </a>
          <table className="setup-env">
            <tbody>
              <EnvRow k="VITE_NAME_ONE" v={nameOne.trim()} hint="your name" />
              <EnvRow k="VITE_NAME_TWO" v={nameTwo.trim()} hint="their name" />
              <EnvRow k="VITE_TIMEZONE" v={tz} hint="your timezone" />
              <EnvRow k="VITE_SUPABASE_URL" v={projectUrl} hint="your Project URL (step 6)" />
              <EnvRow k="VITE_SUPABASE_PUBLISHABLE_KEY" v="" hint="paste the publishable key you copied in step 6" />
            </tbody>
          </table>
          {tree !== 'classic' && (
            <p className="setup-note">
              Your tree: after it’s online, in Vercel → <b>Settings</b> → <b>Environment Variables</b>, add <code>VITE_TREE</code> ={' '}
              <Copy text={tree} />, then <b>Deployments</b> → ⋯ → <b>Redeploy</b>.
            </p>
          )}
          <Mock url="vercel.com/new/clone" title="You’re almost done.">
            <MockRow label="VITE_NAME_ONE" value={nameOne.trim() || '…'} />
            <MockRow label="VITE_NAME_TWO" value={nameTwo.trim() || '…'} />
            <MockRow label="VITE_TIMEZONE" value={tz} />
            <MockRow label="VITE_SUPABASE_URL" value={projectUrl || 'https://….supabase.co'} />
            <MockRow label="VITE_SUPABASE_PUBLISHABLE_KEY" value="sb_publishable_…" />
            <MockButton>Deploy</MockButton>
          </Mock>
        </Step>

        <Step n={8} id="home" title="Move in 🎄" time="1 min">
          <p>
            When Vercel shows the confetti, click the picture of your site. Knock on the door and sign in with your email and password.
            Then send {nameTwo.trim() || 'them'}, privately: the site address, their email and their password.
          </p>
          <p className="setup-note">
            If the door doesn’t ask for an email, a Supabase value is missing or mistyped: Vercel → <b>Settings</b> →{' '}
            <b>Environment Variables</b>, fix it, then <b>Deployments</b> → ⋯ → <b>Redeploy</b>.
          </p>
        </Step>

        <section className="setup-card">
          <h2>Extras (optional)</h2>
          <ul className="setup-list">
            <li>
              <a href={`${REPO}/blob/main/SETUP.md#5-your-spotify-playlist-on-the-record-player-optional-10-min`} target="_blank" rel="noreferrer">
                Your Spotify playlist on the record player
              </a>{' '}
              (10 min, needs Spotify Premium)
            </li>
            <li>
              <a href={`${REPO}/blob/main/SETUP.md#6-phone-notifications-optional-5-min`} target="_blank" rel="noreferrer">
                Phone notifications
              </a>{' '}
              (5 min)
            </li>
            <li>
              The full written guide: <a href={`${REPO}/blob/main/SETUP.md`} target="_blank" rel="noreferrer">English</a> ·{' '}
              <a href={`${REPO}/blob/main/SETUP.es.md`} target="_blank" rel="noreferrer">Español</a>
            </li>
          </ul>
          <p className="setup-note">The pictures on this page are simplified drawings of each screen: the real ones may look a little different.</p>
        </section>

        <p className="setup-foot">
          <a href="/">← back to the demo apartment</a>
        </p>
      </main>
    </div>
  )
}

function Field({ label, value, onChange, placeholder, type = 'text', bad }: { label: string; value: string; onChange: (v: string) => void; placeholder: string; type?: string; bad?: boolean }) {
  return (
    <label className={`setup-field${bad ? ' is-bad' : ''}`}>
      <span>{label}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete="off" spellCheck={false} />
    </label>
  )
}

function Step({ n, id, title, time, children }: { n: number; id: string; title: string; time: string; children: ReactNode }) {
  return (
    <section className="setup-card setup-step" id={id} aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`}>
        <span className="setup-n">{n}</span> {title} <span className="setup-time">{time}</span>
      </h2>
      {children}
    </section>
  )
}

function Go({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="setup-go" href={href} target="_blank" rel="noreferrer">
      {children} ↗
    </a>
  )
}

function useCopy() {
  const [done, setDone] = useState(false)
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const t = document.createElement('textarea')
      t.value = text
      document.body.appendChild(t)
      t.select()
      document.execCommand('copy')
      t.remove()
    }
    setDone(true)
    window.setTimeout(() => setDone(false), 1600)
  }
  return { done, copy }
}

function Copy({ text }: { text: string }) {
  const { done, copy } = useCopy()
  return (
    <button type="button" className="setup-chip" onClick={() => copy(text)} title="Copy">
      <code>{text}</code> <span>{done ? 'copied ✓' : 'copy'}</span>
    </button>
  )
}

function CopyBlock({ label, text, preview, disabled }: { label: string; text: string; preview?: string; disabled?: boolean }) {
  const { done, copy } = useCopy()
  return (
    <div className={`setup-code${disabled ? ' is-off' : ''}`}>
      <div className="setup-code-bar">
        <span>{label}</span>
        <button type="button" onClick={() => copy(text)} disabled={disabled}>
          {done ? 'copied ✓' : 'copy'}
        </button>
      </div>
      <pre>{preview ?? text}</pre>
    </div>
  )
}

function EnvRow({ k, v, hint }: { k: string; v: string; hint: string }) {
  return (
    <tr>
      <th>
        <code>{k}</code>
      </th>
      <td>{v ? <Copy text={v} /> : <span className="setup-hint">{hint}</span>}</td>
    </tr>
  )
}

/* ── simplified drawings of the dashboards (not real screenshots, so they never show anyone's account) ── */
function Mock({ url, title, children }: { url: string; title: string; children: ReactNode }) {
  return (
    <figure className="mock" aria-hidden>
      <div className="mock-bar">
        <i />
        <i />
        <i />
        <span>{url}</span>
      </div>
      <div className="mock-body">
        <p className="mock-title">{title}</p>
        {children}
      </div>
    </figure>
  )
}
const MockRow = ({ label, value, target, danger }: { label: string; value: string; target?: boolean; danger?: boolean }) => (
  <div className={`mock-row${target ? ' is-target' : ''}${danger ? ' is-danger' : ''}`}>
    <span>{label}</span>
    <b>{value}</b>
  </div>
)
const MockButton = ({ children }: { children: ReactNode }) => <div className="mock-btn is-target">{children}</div>
const MockToggle = ({ label }: { label: string }) => (
  <div className="mock-row is-target">
    <span>{label}</span>
    <em className="mock-toggle">off</em>
  </div>
)
const MockCheck = ({ label }: { label: string }) => (
  <div className="mock-row is-target">
    <span>{label}</span>
    <em className="mock-check">✓</em>
  </div>
)
