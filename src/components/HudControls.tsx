/** Discreet controls that live in screen space: sound toggle and (demo) visitor name tag. */
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { pushState, turnOff, turnOn, type PushState } from '../data/push'
import { useAuth } from '../data/Auth'
import { useHome } from '../data/HomeData'
import { PEOPLE, type Person } from '../data/types'
import { useSound, useSoundEnabled } from '../lib/audio'

export function SoundToggle() {
  const { toggle } = useSound()
  const enabled = useSoundEnabled()
  return (
    <button
      type="button"
      className="hud-sound"
      // the toggle only changes audio: it never reaches the scene underneath
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        toggle()
      }}
      aria-pressed={enabled}
      aria-label={enabled ? 'Turn the room sounds off' : 'Turn the room sounds on'}
    >
      <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden>
        <circle cx="20" cy="20" r="19" fill="#1a110b" opacity="0.55" />
        <path d="M20 8 c -7 0 -10 6 -10 12 v 5 l -3 4 h 26 l -3 -4 v -5 c 0 -6 -3 -12 -10 -12 z" fill={enabled ? '#e6b54f' : '#7a6a58'} />
        <circle cx="20" cy="31.5" r="2.6" fill={enabled ? '#e6b54f' : '#7a6a58'} />
        <path d="M19 6 h 2 v 3 h -2 z" fill={enabled ? '#e6b54f' : '#7a6a58'} />
        {!enabled && <path d="M9 9 L 31 31" stroke="#efe2c6" strokeWidth="2.2" strokeLinecap="round" />}
      </svg>
      <span className="hud-label">{enabled ? 'sound on' : 'sound off'}</span>
    </button>
  )
}

/**
 * "alerts": phone notifications for this device, when the other person leaves something new.
 * Only shown with a real backend (not in the demo).
 */
function unsupportedHint() {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent)) return 'On iPhone, open the house in Safari, tap Share → “Add to Home Screen”, then open it from that icon.'
  if (ios) return 'This iPhone needs iOS 16.4 or newer for notifications (Settings → General → Software Update).'
  return 'This browser can’t receive notifications. Try Chrome, Edge, Firefox or Safari.'
}

export function NotifyToggle() {
  const { me, mode } = useAuth()
  const [state, setState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)
  const [hint, setHint] = useState<string | null>(null)
  useEffect(() => {
    if (mode !== 'supabase' || !me) return
    let alive = true
    void pushState().then((s) => alive && setState(s))
    return () => {
      alive = false
    }
  }, [me, mode])
  useEffect(() => {
    if (!hint) return
    const t = window.setTimeout(() => setHint(null), 7000)
    return () => window.clearTimeout(t)
  }, [hint])
  if (mode !== 'supabase' || !me || !state) return null
  const on = state === 'on'
  const click = async () => {
    if (state === 'unsupported') return setHint(unsupportedHint())
    if (state === 'needs-install') return setHint('On iPhone: tap Share → “Add to Home Screen”, then open the house from there and tap here again.')
    if (state === 'denied') return setHint('Notifications are blocked for this site. Allow them in your browser or phone settings, then tap here again.')
    setBusy(true)
    try {
      const next = on ? await turnOff() : await turnOn(me)
      setState(next)
      if (next === 'on') setHint('You’ll get a little note here when something new is waiting at home.')
      if (next === 'denied') setHint('Notifications are blocked for this site. Allow them in your settings to turn them on.')
    } catch (e) {
      setHint(e instanceof Error ? e.message : 'That didn’t work. Try again?')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <button
        type="button"
        className="hud-notify"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation()
          void click()
        }}
        disabled={busy}
        aria-pressed={on}
        aria-label={on ? 'Turn off notifications on this device' : 'Get a notification when something new is waiting at home'}
      >
        <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden>
          <circle cx="20" cy="20" r="19" fill="#1a110b" opacity="0.55" />
          <rect x="9" y="12" width="22" height="16" rx="1" fill={on ? '#e6b54f' : '#7a6a58'} />
          <path d="M9.5 12.5 L20 21 L30.5 12.5" fill="none" stroke="#1a110b" strokeWidth="2" />
          {on && <circle cx="30" cy="12" r="4" fill="#d6455a" stroke="#1a110b" strokeWidth="1.5" />}
          {!on && <path d="M9 9 L 31 31" stroke="#efe2c6" strokeWidth="2.2" strokeLinecap="round" />}
        </svg>
        <span className="hud-label">{busy ? '…' : on ? 'alerts on' : 'alerts off'}</span>
      </button>
      <AnimatePresence>
        {hint && (
          <motion.p className="hud-notify-hint" role="status" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {hint}
          </motion.p>
        )}
      </AnimatePresence>
    </>
  )
}

export function VisitorTag({ onLeave }: { onLeave?: () => void }) {
  const { me, mode, pickDemo, signOut } = useAuth()
  if (!me) return null
  if (mode === 'supabase')
    return (
      <button type="button" className="hud-visitor" onClick={() => void signOut().then(() => onLeave?.())} title="Sign out on this device">
        {PEOPLE[me].name} · leave the house
      </button>
    )
  return (
    <button type="button" className="hud-visitor" onClick={() => pickDemo(null)} title="Demo mode: switch who is visiting">
      home as {PEOPLE[me].name} <span aria-hidden>✎</span>
    </button>
  )
}

/** A quiet line when live updates drop (the data still syncs once it's back). */
export function ConnectionWhisper() {
  const { connection, me } = useHome()
  return (
    <AnimatePresence>
      {me && connection === 'reconnecting' && (
        <motion.p className="connection-whisper" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          the snow is heavy… reconnecting
        </motion.p>
      )}
    </AnimatePresence>
  )
}

/** Preview-only "who's coming home?" picker (no Supabase connected). Your real home uses a private sign-in. */
export function WhoIsHome() {
  const { me, mode, pickDemo: setMe } = useAuth()
  if (mode !== 'demo') return null
  return (
    <AnimatePresence>
      {!me && (
        <motion.div className="who-root" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ delay: 0.4, duration: 0.6 }}>
          <motion.div className="who-card" initial={{ y: 30, rotate: -2 }} animate={{ y: 0, rotate: 0 }} transition={{ delay: 0.5, duration: 0.7 }}>
            <p className="script">Who's coming home?</p>
            <div className="who-choices">
              {(['one', 'two'] as Person[]).map((p) => (
                <button key={p} type="button" className="who-choice" onClick={() => setMe(p)}>
                  <span>{PEOPLE[p].name}</span>
                </button>
              ))}
            </div>
            <p className="who-note">Just a preview: try it as either of you. Your own home has a private sign-in.</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
