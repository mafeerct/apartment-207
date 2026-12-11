/**
 * The private sign-in: a little paper note slipped out from under the door,
 * "Who's knocking?". Only used when the real backend is connected.
 */
import { motion } from 'motion/react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useAuth } from '../data/Auth'

export function DoorNote({ onSignedIn, message }: { onSignedIn?: () => void; message?: string }) {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  // iPhone: the keyboard shrinks the visible area and Safari scrolls the whole page up to make room,
  // which leaves a black gap. Instead keep the page where it is and lift the note above the keyboard.
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const fit = () => {
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop)
      rootRef.current?.style.setProperty('--kb', `${Math.round(kb)}px`)
      if (window.scrollY || document.documentElement.scrollTop) window.scrollTo(0, 0)
    }
    vv.addEventListener('resize', fit)
    vv.addEventListener('scroll', fit)
    fit()
    return () => {
      vv.removeEventListener('resize', fit)
      vv.removeEventListener('scroll', fit)
    }
  }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await signIn(email, password)
      onSignedIn?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The door stayed shut. Try again?')
      setBusy(false)
    }
  }

  return (
    <motion.div
      ref={rootRef}
      className="door-note-root"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.4 } }}
    >
      <motion.form
        className="door-note"
        onSubmit={submit}
        // iPhone pushes the page up to make room for the keyboard and leaves it there:
        // once no field is focused any more, put the hallway back where it belongs
        onBlur={() =>
          window.setTimeout(() => {
            if (!(document.activeElement instanceof HTMLInputElement)) window.scrollTo(0, 0)
          }, 60)
        }
        initial={{ y: 90, rotate: 4, scale: 0.92 }}
        animate={{ y: 0, rotate: -1.5, scale: 1 }}
        exit={{ y: 60, rotate: 3, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 120, damping: 16 }}
        aria-label="Sign in to come inside"
      >
        <p className="script">Who's knocking?</p>
        {message && <p className="door-note-msg">{message}</p>}
        <label>
          <span>your email</span>
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          <span>the secret word</span>
          <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && (
          <p className="door-note-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="wax-seal" disabled={busy} aria-label="Come inside">
          <span aria-hidden>{busy ? '…' : '♥'}</span>
        </button>
        <span className="door-note-hint">{busy ? 'the latch is lifting…' : 'press the seal to come in'}</span>
      </motion.form>
    </motion.div>
  )
}
