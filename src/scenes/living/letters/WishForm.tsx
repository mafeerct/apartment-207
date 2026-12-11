/** Writing (or rewriting) a wish directly on the letter paper. */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Wish, WishInput } from '../../../data/types'

interface Props {
  initial?: Wish
  onSubmit: (input: WishInput) => Promise<void>
  onCancel: () => void
}

export function WishForm({ initial, onSubmit, onCancel }: Props) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [url, setUrl] = useState(initial?.url ?? '')
  const [preferences, setPreferences] = useState(initial?.preferences ?? '')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | undefined>(initial?.photo)
  const [removePhoto, setRemovePhoto] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const titleRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true })
    titleRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [])

  useEffect(() => {
    if (!file) return
    const u = URL.createObjectURL(file)
    setPreview(u)
    return () => URL.revokeObjectURL(u)
  }, [file])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      setError('Every wish needs a name.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await onSubmit({ title, description, url, preferences, photoFile: file, removePhoto })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The ink smudged — please try again.')
      setBusy(false)
    }
  }

  return (
    <form className="wish-form" onSubmit={submit}>
      <label className="ink-field">
        <span>I wish for…</span>
        <input ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} placeholder="the name of the gift" required />
      </label>
      <label className="ink-field">
        <span>a few words about it</span>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={600} rows={2} placeholder="why it makes you smile… (optional)" />
      </label>
      <label className="ink-field">
        <span>size, colour…</span>
        <input value={preferences} onChange={(e) => setPreferences(e.target.value)} maxLength={300} placeholder="e.g. size M, forest green (optional)" />
      </label>
      <label className="ink-field">
        <span>where to find it</span>
        <input value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" placeholder="a link (optional)" />
      </label>
      <div className="ink-photo">
        {preview && !removePhoto ? (
          <div className="polaroid small">
            <img src={preview} alt="Preview of the gift" />
            <button type="button" className="ink-link" onClick={() => { setFile(null); setRemovePhoto(true); setPreview(undefined) }}>
              remove photo
            </button>
          </div>
        ) : null}
        <label className="ink-link file-pick">
          {preview && !removePhoto ? 'choose another photograph' : '+ tuck in a photograph (optional)'}
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) {
                setFile(f)
                setRemovePhoto(false)
              }
            }}
          />
        </label>
      </div>
      {error && <p className="ink-error">{error}</p>}
      <div className="ink-actions">
        <button type="button" className="ink-link" onClick={onCancel} disabled={busy}>
          never mind
        </button>
        <button type="submit" className="wax-button" disabled={busy}>
          {busy ? 'sealing…' : initial ? 'Seal the changes' : 'Seal this wish'}
        </button>
      </div>
    </form>
  )
}
