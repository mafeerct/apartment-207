/**
 * /setup — the guided, step-by-step way to make your own apartment, for people who don't code.
 *
 * Nothing typed here leaves the browser: the names, emails and timezone only fill in the SQL and the
 * values to copy. It is a page of instructions; the apartment itself (and its security) is untouched.
 * The setup SQL is bundled from supabase/setup.sql at build time, so it always matches this version.
 */
import { useMemo, useState, type ReactNode } from 'react'
import setupSqlRaw from '../../supabase/setup.sql?raw'
import { buildSetupSql } from './setupSql'
import './setup.css'

const REPO = 'https://github.com/mafeerct/apartment-207'
const SETUP_PAGE = 'https://apartment-207.vercel.app/setup'
const SB = 'https://supabase.com/dashboard/project/_' // "_" = Supabase opens it in your project

/** Vercel's "copy this project" page, with everything that isn't a key already filled in. */
function deployUrl(values: Record<string, string>) {
  const filled = Object.fromEntries(Object.entries(values).filter(([, v]) => v))
  return (
    'https://vercel.com/new/clone?' +
    new URLSearchParams({
      'repository-url': REPO,
      'project-name': 'our-apartment',
      'repository-name': 'our-apartment',
      env: 'VITE_NAME_ONE,VITE_NAME_TWO,VITE_TIMEZONE,VITE_SUPABASE_URL,VITE_SUPABASE_PUBLISHABLE_KEY',
      envDefaults: JSON.stringify(filled),
      envDescription: 'Paste your publishable key from Supabase in the last box. The guide shows where it is.',
      envLink: `${SETUP_PAGE}#deploy`,
    }).toString()
  )
}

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

/** What to tell Claude Code. Passwords and the secret key stay with the person, always. */
function claudeMessage(h: { nameOne: string; emailOne: string; nameTwo: string; emailTwo: string; tz: string }) {
  const who = (name: string, email: string, fallback: string) => [name.trim() || fallback, email.trim() && `(${email.trim()})`].filter(Boolean).join(' ')
  return `help me make my own Apartment 207, a tiny christmas website for me and my person. i don't code.

the project: ${REPO}
the instructions: SETUP.md in that project
person one: ${who(h.nameOne, h.emailOne, '[my name and email]')}
person two: ${who(h.nameTwo, h.emailTwo, '[their name and email]')}
our timezone: ${h.tz}

read the instructions first, then take me through them one step at a time. tell me exactly what to click, write anything i have to paste with our names already in it, and wait until i say it worked before the next step.

i'll make the accounts and type the passwords myself. never ask me for a password or for supabase's secret / service_role key, and only use free plans.`
}

/** The form, the message for Claude Code, the six steps and the extras. */
export function GuideSteps() {
  const [nameOne, setNameOne] = useState('')
  const [emailOne, setEmailOne] = useState('')
  const [nameTwo, setNameTwo] = useState('')
  const [emailTwo, setEmailTwo] = useState('')
  const [tz, setTz] = useState(guessTimezone)
  const [dashUrl, setDashUrl] = useState('')
  const zones = useMemo(allTimezones, [])

  const e1 = emailOne.trim() || 'first.person@example.com'
  const e2 = emailTwo.trim() || 'second.person@example.com'
  const ready = !!nameOne.trim() && !!nameTwo.trim() && emailOk(emailOne) && emailOk(emailTwo)
  const sameEmail = ready && emailOne.trim().toLowerCase() === emailTwo.trim().toLowerCase()

  const home = { nameOne, emailOne, nameTwo, emailTwo, tz }
  const setupSql = useMemo(() => buildSetupSql(setupSqlRaw, { nameOne, emailOne, nameTwo, emailTwo, tz }), [nameOne, emailOne, nameTwo, emailTwo, tz])
  const canCopy = ready && !sameEmail

  // the project address from the browser bar → https://<ref>.supabase.co
  const ref = dashUrl.match(/supabase\.com\/dashboard\/project\/([a-z0-9]{10,})/i)?.[1] ?? dashUrl.match(/https?:\/\/([a-z0-9]{10,})\.supabase\.co/i)?.[1]
  const projectUrl = ref ? `https://${ref}.supabase.co` : ''

  const vercel = deployUrl({ VITE_NAME_ONE: nameOne.trim(), VITE_NAME_TWO: nameTwo.trim(), VITE_TIMEZONE: tz, VITE_SUPABASE_URL: projectUrl })

  return (
    <>
      <section className="setup-step" aria-labelledby="you">
        <h2 id="you">first, the two of you</h2>
        <p>this fills in the steps below for you. none of it comes to me, it’s only for your own steps.</p>
        <div className="setup-grid">
          <Field label="your name" value={nameOne} onChange={setNameOne} placeholder="your name" />
          <Field label="your email" value={emailOne} onChange={setEmailOne} placeholder="you@email.com" type="email" bad={!!emailOne && !emailOk(emailOne)} />
          <Field label="their name" value={nameTwo} onChange={setNameTwo} placeholder="their name" />
          <Field label="their email" value={emailTwo} onChange={setEmailTwo} placeholder="them@email.com" type="email" bad={!!emailTwo && !emailOk(emailTwo)} />
          <label className="setup-field">
            <span>christmas opens at midnight in</span>
            <select value={tz} onChange={(e) => setTz(e.target.value)}>
              {zones.map((z) => (
                <option key={z}>{z}</option>
              ))}
            </select>
          </label>
        </div>
        {sameEmail && <p className="setup-warn">the two emails are the same, each of you needs your own.</p>}
      </section>

      <section className="setup-step" aria-labelledby="claude">
        <h2 id="claude">do it with claude code</h2>
        <p>paste this in claude code and it goes through the whole thing with you, one step at a time. or skip it and follow the 6 steps yourself.</p>
        <CopyBlock label="message for claude" text={claudeMessage(home)} wrap />
      </section>

      <Step n={1} id="project" title="create your private database" time="5 min">
        <p>
          sign up at supabase (the <b>Continue with GitHub</b> button is easiest). if it asks you to create an <b>organization</b> first, give
          it any name and pick the <b>Free</b> plan. if it asks which organization, pick yours.
        </p>
        <p>
          then fill in the project: any name, click <b>Generate a password</b> (you won’t need it again), keep the region it suggests, leave
          the other boxes as they are, and click <b>Create new project</b>.
        </p>
        <Go href="https://supabase.com/dashboard/new/_">open supabase</Go>
        <Mock url="supabase.com/dashboard/new/…" title="Create a new project">
          <MockRow label="Project name" value="our-apartment" />
          <MockRow label="Database password" value="Generate a password" />
          <MockRow label="Region" value="the one it suggests" />
          <MockButton>Create new project</MockButton>
        </Mock>
        <p className="setup-note">it takes about 2 minutes to get ready. keep this page open.</p>
      </Step>

      <Step n={2} id="accounts" title="make your two keys" time="2 min">
        <p>
          the button opens the window to make an account. type your email and a password, leave <b>Auto confirm user</b> ticked and click{' '}
          <b>Create user</b>. then do the same for your person (click <b>Add user</b>, then <b>Create new user</b>). write both passwords down.
        </p>
        <ul className="setup-list">
          <li>
            {nameOne.trim() || 'you'}: <Copy text={e1} />
          </li>
          <li>
            {nameTwo.trim() || 'them'}: <Copy text={e2} />
          </li>
        </ul>
        <Go href={`${SB}/auth/users?new=true`}>make an account</Go>
        <Mock url="supabase.com/dashboard/project/…/auth/users" title="Create a new user">
          <MockRow label="Email" value={e1} />
          <MockRow label="Password" value="••••••••" />
          <MockCheck label="Auto confirm user?" />
          <MockButton>Create user</MockButton>
        </Mock>
      </Step>

      <Step n={3} id="tables" title="build the apartment" time="1 min">
        <p>
          copy this, paste it in supabase’s SQL Editor and click <b>Run</b>. when it’s done you’ll see your two names at the bottom.
        </p>
        {!canCopy && <p className="setup-warn">fill in both names and emails at the top first, they go in here.</p>}
        <CopyBlock
          label="your apartment"
          text={setupSql}
          disabled={!canCopy}
          preview={canCopy ? `-- for ${nameOne.trim()} and ${nameTwo.trim()}\n-- christmas opens at midnight in ${tz}\n-- ${setupSql.split('\n').length} lines, the button copies all of it` : '-- waiting for your names and emails'}
        />
        <Go href={`${SB}/sql/new`}>open the SQL Editor</Go>
        <Mock url="supabase.com/dashboard/project/…/sql/new" title="SQL Editor">
          <div className="mock-code">-- Apartment 207: everything in one go…</div>
          <MockButton>Run</MockButton>
          <div className="mock-ok">
            {nameOne.trim() || 'your name'}
            <br />
            {nameTwo.trim() || 'their name'}
          </div>
        </Mock>
        <p className="setup-note">if it says “First create both accounts”, one of the emails in step 2 doesn’t match the ones at the top. fix it and run it again.</p>
      </Step>

      <Step n={4} id="door" title="close the door to strangers" time="1 min">
        <p>two switches to turn off, so only your two accounts can come in.</p>
        <Mock url="supabase.com/dashboard/project/…/auth/providers" title="Sign In / Providers">
          <MockToggle label="Allow new users to sign up" />
          <MockButton>Save changes</MockButton>
        </Mock>
        <Go href={`${SB}/auth/providers`}>open the first one</Go>
        <Mock url="supabase.com/dashboard/project/…/realtime/settings" title="Realtime Settings">
          <MockToggle label="Allow public access to channels" />
          <MockButton>Save changes</MockButton>
        </Mock>
        <Go href={`${SB}/realtime/settings`}>open the second one</Go>
        <p className="setup-note">
          for the second one, <b>Save changes</b> is all the way down the page, and then it asks you again: click <b>Save changes</b> one more
          time or it won’t save. (if it says “No Realtime RLS policies found”, you skipped step 3.)
        </p>
      </Step>

      <Step n={5} id="deploy" title="put it online" time="5 min">
        <p>
          open API Keys and copy the <b>publishable</b> key (it starts with <code>sb_publishable_</code>).
        </p>
        <Go href={`${SB}/settings/api-keys`}>open API Keys</Go>
        <Mock url="supabase.com/dashboard/project/…/settings/api-keys" title="API Keys">
          <MockRow label="Publishable key" value="sb_publishable_••••••" target />
          <MockRow label="Secret key" value="never copy this one" danger />
        </Mock>
        <p className="setup-warn">never copy the secret key anywhere. the apartment doesn’t need it.</p>
        <p>now copy the address of that same page from the top of your browser and paste it here:</p>
        <label className="setup-field">
          <span>address of your supabase page</span>
          <input value={dashUrl} onChange={(e) => setDashUrl(e.target.value)} placeholder="https://supabase.com/dashboard/project/abcd…" autoComplete="off" spellCheck={false} />
        </label>
        {dashUrl.trim() && !projectUrl && <p className="setup-warn">that doesn’t look like the address of your project. it has /project/ and a bunch of letters in it.</p>}
        {projectUrl && <p className="setup-ok">got it, that’s your project.</p>}
        <p>
          then click the red button. on the first screen, under <b>Vercel Team</b>, pick your <b>personal</b> account (it says <b>Hobby</b>, not a
          work team) and click <b>Create</b>. that makes your own private copy of the code on github (if you don’t have an account, it asks you to
          make one).
        </p>
        {!(canCopy && projectUrl) && <p className="setup-warn">wait, something is still missing above: {!canCopy ? 'your names and emails' : 'the address of your supabase page'}.</p>}
        <a className="setup-deploy" href={vercel} target="_blank" rel="noreferrer">
          open vercel
        </a>
        <p>
          next come the boxes, almost all filled in. paste your publishable key in the empty one and click <b>Deploy</b>.
        </p>
        <Mock url="vercel.com/new/clone" title="You’re almost done.">
          <MockRow label="VITE_NAME_ONE" value={nameOne.trim() || 'your name'} />
          <MockRow label="VITE_NAME_TWO" value={nameTwo.trim() || 'their name'} />
          <MockRow label="VITE_TIMEZONE" value={tz} />
          <MockRow label="VITE_SUPABASE_URL" value={projectUrl || 'https://….supabase.co'} />
          <MockRow label="VITE_SUPABASE_PUBLISHABLE_KEY" value="paste it here" target />
          <MockButton>Deploy</MockButton>
        </Mock>
        <details className="setup-more">
          <summary>are the boxes empty? copy them from here</summary>
          <table className="setup-env">
            <tbody>
              <EnvRow k="VITE_NAME_ONE" v={nameOne.trim()} hint="your name" />
              <EnvRow k="VITE_NAME_TWO" v={nameTwo.trim()} hint="their name" />
              <EnvRow k="VITE_TIMEZONE" v={tz} hint="your timezone" />
              <EnvRow k="VITE_SUPABASE_URL" v={projectUrl} hint="shows up when you paste the address above" />
              <EnvRow k="VITE_SUPABASE_PUBLISHABLE_KEY" v="" hint="the publishable key you copied" />
            </tbody>
          </table>
        </details>
        <p className="setup-note">
          vercel may email you a 6-digit code, or suggest two-step login. both are normal: type the code (or choose <b>Skip Setup</b>, then{' '}
          <b>Remind Me in 1 Day</b>) and keep going.
        </p>
      </Step>

      <Step n={6} id="home" title="move in" time="1 min">
        <p>
          when vercel shows the confetti, click the picture of your site. knock on the door and sign in with your email and password (the note calls it “the secret word”). then send{' '}
          {nameTwo.trim() || 'them'}, privately, the site address, their email and their password.
        </p>
        <p className="setup-note">
          if the door doesn’t ask for an email, a supabase value is missing or mistyped. in vercel go to <b>Settings</b>,{' '}
          <b>Environment Variables</b>, fix it, then <b>Deployments</b> → ⋯ → <b>Redeploy</b>.
        </p>
      </Step>

      <section className="setup-step">
        <h2>extras, if you want</h2>
        <ul className="setup-list">
          <li>
            <a href={`${REPO}/blob/main/SETUP.md#5-your-spotify-playlist-on-the-record-player-optional-10-min`} target="_blank" rel="noreferrer">
              your spotify playlist on the record player
            </a>{' '}
            (10 min, needs spotify premium)
          </li>
          <li>
            <a href={`${REPO}/blob/main/SETUP.md#6-phone-notifications-optional-5-min`} target="_blank" rel="noreferrer">
              phone notifications
            </a>{' '}
            (5 min)
          </li>
          <li>
            this same guide in writing:{' '}
            <a href={`${REPO}/blob/main/SETUP.md`} target="_blank" rel="noreferrer">
              english
            </a>{' '}
            or{' '}
            <a href={`${REPO}/blob/main/SETUP.es.md`} target="_blank" rel="noreferrer">
              español
            </a>
          </li>
        </ul>
        <p className="setup-note">the little screens on this page are drawings, the real ones may look a bit different.</p>
      </section>
    </>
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
    <section className="setup-step" id={id} aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`}>
        <span className="setup-n">{n}</span> <span className="setup-title">{title}</span> <span className="setup-time">{time}</span>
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
      <code>{text}</code> <span>{done ? 'copied!' : 'copy'}</span>
    </button>
  )
}

function CopyBlock({ label, text, preview, disabled, wrap }: { label: string; text: string; preview?: string; disabled?: boolean; wrap?: boolean }) {
  const { done, copy } = useCopy()
  return (
    <div className={`setup-code${disabled ? ' is-off' : ''}${wrap ? ' is-wrap' : ''}`}>
      <div className="setup-code-bar">
        <span>{label}</span>
        <button type="button" onClick={() => copy(text)} disabled={disabled}>
          {done ? 'copied!' : 'copy'}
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
