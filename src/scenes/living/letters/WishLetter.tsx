/** Contents of an opened "Dear Santa" letter: the wishlist, readable by both, editable by its owner only. */
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { SparkleBurst } from '../../../components/Sparkles'
import { useHome } from '../../../data/HomeData'
import { PEOPLE, type Person, type Wish } from '../../../data/types'
import { useSound } from '../../../lib/audio'
import { formatWishDate } from '../../../lib/time'
import { WishForm } from './WishForm'

function WishItem({ wish, index, editable, onEdit, onDelete }: { wish: Wish; index: number; editable: boolean; onEdit: () => void; onDelete: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <motion.li
      className="wish"
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -30, transition: { duration: 0.3 } }}
      transition={{ duration: 0.45 }}
    >
      <span className="wish-num" aria-hidden>
        {index + 1}.
      </span>
      <div className="wish-body">
        {wish.photo && (
          <div className="polaroid" style={{ rotate: index % 2 ? '3deg' : '-3deg' }}>
            <img src={wish.photo} alt={`Photo of ${wish.title}`} loading="lazy" />
          </div>
        )}
        <h3 className="wish-title">{wish.title}</h3>
        {wish.description && <p className="wish-desc">{wish.description}</p>}
        {wish.preferences && <p className="wish-prefs">{wish.preferences}</p>}
        {wish.url && (
          <a className="ink-link" href={wish.url} target="_blank" rel="noopener noreferrer">
            have a look ↗
          </a>
        )}
        <p className="wish-date">wished on {formatWishDate(wish.createdAt)}</p>
        {editable && (
          <div className="wish-tools">
            {confirming ? (
              <>
                <span>cross it out?</span>
                <button
                  type="button"
                  className="ink-link danger"
                  onClick={async () => {
                    try {
                      await onDelete()
                    } catch (e) {
                      setError(e instanceof Error ? e.message : 'Could not remove it.')
                    }
                  }}
                >
                  yes
                </button>
                <button type="button" className="ink-link" onClick={() => setConfirming(false)}>
                  keep it
                </button>
              </>
            ) : (
              <>
                <button type="button" className="ink-link" onClick={onEdit}>
                  rewrite
                </button>
                <button type="button" className="ink-link" onClick={() => setConfirming(true)}>
                  cross out
                </button>
              </>
            )}
          </div>
        )}
        {error && <p className="ink-error">{error}</p>}
      </div>
    </motion.li>
  )
}

/** the line at the bottom of the letter; its owner taps it to write their own */
function Signature({ owner, editable }: { owner: Person; editable: boolean }) {
  const home = useHome()
  // no default text: the line stays blank until its owner signs it
  const line = home.signatures[owner] ?? ''
  const [draft, setDraft] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (draft === null)
    return editable ? (
      <button
        type="button"
        className={`letter-sign handwritten letter-sign-edit${line ? '' : ' is-blank'}`}
        onClick={() => setDraft(line)}
        aria-label={line ? `Your signature: ${line}. Tap to change it` : 'Sign your letter'}
      >
        {line || '\u00a0'}
      </button>
    ) : line ? (
      <p className="letter-sign handwritten">{line}</p>
    ) : null
  const save = async () => {
    setBusy(true)
    setError(null)
    try {
      await home.setSignature(draft)
      setDraft(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The ink wouldn’t take.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <form
      className="letter-sign-form"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <input
        className="handwritten"
        value={draft}
        maxLength={80}
        autoFocus
        onChange={(e) => setDraft(e.target.value)}
        aria-label="How you sign your letter"
      />
      <span className="letter-sign-actions">
        <button type="button" className="ink-link" onClick={() => setDraft(null)}>
          never mind
        </button>
        <button type="submit" className="ink-link" disabled={busy}>
          {busy ? 'signing…' : 'sign it'}
        </button>
      </span>
      {error && <p className="ink-error">{error}</p>}
    </form>
  )
}

export function WishLetter({ owner, onClose }: { owner: Person; onClose: () => void }) {
  const home = useHome()
  const sound = useSound()
  const wishes = home.wishesOf(owner)
  const editable = home.me === owner
  const [mode, setMode] = useState<{ kind: 'list' } | { kind: 'add' } | { kind: 'edit'; id: string }>({ kind: 'list' })
  const [burst, setBurst] = useState(0)
  const name = PEOPLE[owner].name

  useEffect(() => {
    home.markLetterSeen(owner)
    // keep "seen" fresh while the letter stays open and new wishes arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wishes.length])

  const sparkle = () => {
    setBurst((b) => b + 1)
    sound.play('chime')
  }

  return (
    <div className="letter-sheet">
      <button type="button" className="letter-close" onClick={onClose} aria-label="Fold the letter and hang it back on the tree">
        <span aria-hidden>✕</span>
      </button>
      <div className="letter-scroll">
        <header className="letter-head">
          <p className="script">Dear Santa,</p>
          <p className="letter-from handwritten">from {name}</p>
        </header>

        {home.status === 'loading' && <p className="letter-quiet">the ink is still drying…</p>}
        {home.status === 'error' && <p className="ink-error">{home.error} We'll keep trying quietly.</p>}

        <ol className="wish-list">
          <AnimatePresence initial={false}>
            {wishes.map((w, i) =>
              mode.kind === 'edit' && mode.id === w.id ? (
                <li key={w.id} className="wish">
                  <WishForm
                    initial={w}
                    onCancel={() => setMode({ kind: 'list' })}
                    onSubmit={async (input) => {
                      await home.updateWish(w.id, input)
                      setMode({ kind: 'list' })
                      sparkle()
                    }}
                  />
                </li>
              ) : (
                <WishItem
                  key={w.id}
                  wish={w}
                  index={i}
                  editable={editable && mode.kind === 'list'}
                  onEdit={() => setMode({ kind: 'edit', id: w.id })}
                  onDelete={() => home.deleteWish(w.id)}
                />
              ),
            )}
          </AnimatePresence>
        </ol>

        {/* the other person's letter shows only what's written in it: nothing more until a wish appears */}
        {editable && wishes.length === 0 && home.status === 'ready' && <p className="letter-quiet">The page is waiting for your first wish…</p>}

        <div className="letter-foot">
          {editable ? (
            mode.kind === 'add' ? (
              <WishForm
                onCancel={() => setMode({ kind: 'list' })}
                onSubmit={async (input) => {
                  await home.addWish(input)
                  setMode({ kind: 'list' })
                  sparkle()
                }}
              />
            ) : (
              mode.kind === 'list' && (
                <button type="button" className="wax-button" onClick={() => setMode({ kind: 'add' })}>
                  + Add a wish
                </button>
              )
            )
          ) : null}
          <Signature owner={owner} editable={editable && mode.kind === 'list'} />
        </div>
        <svg className="letter-holly" viewBox="0 0 120 60" width="120" height="60" aria-hidden>
          <ellipse cx="40" cy="30" rx="30" ry="12" fill="#2f5a3a" transform="rotate(-20 40 30)" />
          <ellipse cx="78" cy="30" rx="30" ry="12" fill="#24452c" transform="rotate(20 78 30)" />
          <circle cx="58" cy="34" r="7" fill="#b3202f" />
          <circle cx="66" cy="26" r="6" fill="#c8303c" />
          <circle cx="52" cy="24" r="5.5" fill="#9b1b2a" />
        </svg>
      </div>
      <AnimatePresence>{burst > 0 && <SparkleBurst key={burst} />}</AnimatePresence>
    </div>
  )
}
