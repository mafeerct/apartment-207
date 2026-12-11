/**
 * Sound engine — every sound is synthesised live with the Web Audio API,
 * so all audio is original (no third-party files, no licensing questions).
 *
 * Audio starts muted. It only starts after the visitor taps the sound toggle,
 * which also satisfies the browser rule that audio needs a user gesture.
 * On iPhone the page asks for "playback" audio, so it follows the volume buttons and still
 * plays when the ring/silent switch is on silent (like a video or music app would).
 * There is deliberately no background music.
 */
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'

export type SfxName = 'knock' | 'creak' | 'meow' | 'chime' | 'paper' | 'purr' | 'click' | 'step' | 'thud'

class Engine {
  ctx: AudioContext
  master: GainNode
  reverb: ConvolverNode
  wet: GainNode
  fireGain: GainNode | null = null
  fireTimer: number | null = null
  noise: AudioBuffer

  constructor() {
    this.ctx = new AudioContext()
    this.master = this.ctx.createGain()
    this.master.gain.value = 0.9
    this.master.connect(this.ctx.destination)
    this.reverb = this.ctx.createConvolver()
    this.reverb.buffer = this.impulse(2.4)
    this.wet = this.ctx.createGain()
    this.wet.gain.value = 0.35
    this.reverb.connect(this.wet).connect(this.master)
    this.noise = this.noiseBuffer(2)
  }

  impulse(seconds: number) {
    const rate = this.ctx.sampleRate
    const len = Math.floor(rate * seconds)
    const buf = this.ctx.createBuffer(2, len, rate)
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c)
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3)
    }
    return buf
  }

  noiseBuffer(seconds: number) {
    const len = Math.floor(this.ctx.sampleRate * seconds)
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    return buf
  }

  out(withReverb = true) {
    const g = this.ctx.createGain()
    g.connect(this.master)
    if (withReverb) g.connect(this.reverb)
    return g
  }

  // ——— one-shot sound effects ———
  knock() {
    const t0 = this.ctx.currentTime
    ;[0, 0.32, 0.6].forEach((dt) => {
      const t = t0 + dt
      const o = this.ctx.createOscillator()
      o.type = 'sine'
      o.frequency.setValueAtTime(140, t)
      o.frequency.exponentialRampToValueAtTime(55, t + 0.12)
      const g = this.out()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.9, t + 0.005)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
      o.connect(g)
      o.start(t)
      o.stop(t + 0.2)
      const n = this.ctx.createBufferSource()
      n.buffer = this.noise
      const f = this.ctx.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = 900
      const ng = this.out()
      ng.gain.setValueAtTime(0.5, t)
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.06)
      n.connect(f).connect(ng)
      n.start(t)
      n.stop(t + 0.08)
    })
  }

  creak() {
    const t = this.ctx.currentTime
    const o = this.ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(95, t)
    o.frequency.linearRampToValueAtTime(140, t + 0.6)
    o.frequency.linearRampToValueAtTime(110, t + 1.2)
    o.frequency.linearRampToValueAtTime(160, t + 1.7)
    const lfo = this.ctx.createOscillator()
    lfo.frequency.value = 23
    const lfoG = this.ctx.createGain()
    lfoG.gain.value = 18
    lfo.connect(lfoG).connect(o.frequency)
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 820
    bp.Q.value = 6
    const g = this.out()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.2)
    g.gain.setValueAtTime(0.16, t + 1.4)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.9)
    o.connect(bp).connect(g)
    o.start(t)
    lfo.start(t)
    o.stop(t + 2)
    lfo.stop(t + 2)
  }

  meow() {
    const t = this.ctx.currentTime
    const o = this.ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(480, t)
    o.frequency.linearRampToValueAtTime(760, t + 0.18)
    o.frequency.linearRampToValueAtTime(560, t + 0.55)
    const f1 = this.ctx.createBiquadFilter()
    f1.type = 'bandpass'
    f1.Q.value = 4
    f1.frequency.setValueAtTime(900, t)
    f1.frequency.linearRampToValueAtTime(1600, t + 0.2)
    f1.frequency.linearRampToValueAtTime(1000, t + 0.55)
    const g = this.out()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.06)
    g.gain.setValueAtTime(0.3, t + 0.35)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6)
    o.connect(f1).connect(g)
    o.start(t)
    o.stop(t + 0.65)
  }

  purr() {
    const t = this.ctx.currentTime
    const n = this.ctx.createBufferSource()
    n.buffer = this.noise
    const lp = this.ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 220
    const am = this.ctx.createGain()
    am.gain.value = 0
    const lfo = this.ctx.createOscillator()
    lfo.frequency.value = 26
    const lfoG = this.ctx.createGain()
    lfoG.gain.value = 0.5
    lfo.connect(lfoG).connect(am.gain)
    const g = this.out(false)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.3)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8)
    n.connect(lp).connect(am).connect(g)
    n.start(t)
    lfo.start(t)
    n.stop(t + 1.9)
    lfo.stop(t + 1.9)
  }

  musicNote(freq: number, when: number, dest: AudioNode, vol = 0.12) {
    // music-box tone: sine fundamental + soft inharmonic tine partials
    ;[
      [1, 1, 2.2],
      [2, 0.35, 0.9],
      [5.4, 0.08, 0.35],
    ].forEach(([mult, amp, decay]) => {
      const o = this.ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = freq * mult
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, when)
      g.gain.exponentialRampToValueAtTime(vol * amp, when + 0.006)
      g.gain.exponentialRampToValueAtTime(0.0001, when + decay)
      o.connect(g).connect(dest)
      o.start(when)
      o.stop(when + decay + 0.05)
    })
  }

  chime() {
    const t = this.ctx.currentTime
    const g = this.out()
    ;[1318.5, 1568, 2093, 2637].forEach((f, i) => this.musicNote(f, t + i * 0.07, g, 0.07))
  }

  /** a little lamp pull-switch */
  click() {
    const t = this.ctx.currentTime
    const g = this.out(false)
    const o = this.ctx.createOscillator()
    o.type = 'square'
    o.frequency.setValueAtTime(1800, t)
    o.frequency.exponentialRampToValueAtTime(600, t + 0.03)
    g.gain.setValueAtTime(0.08, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05)
    o.connect(g)
    o.start(t)
    o.stop(t + 0.06)
  }

  paper() {
    const t = this.ctx.currentTime
    const n = this.ctx.createBufferSource()
    n.buffer = this.noise
    const hp = this.ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 2500
    const g = this.out(false)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.05)
    g.gain.linearRampToValueAtTime(0.05, t + 0.25)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45)
    n.connect(hp).connect(g)
    n.start(t, Math.random())
    n.stop(t + 0.5)
  }

  // ——— loops ———
  startFire() {
    if (this.fireGain) return
    const g = this.out(false)
    g.gain.value = 0.0001
    g.gain.exponentialRampToValueAtTime(0.5, this.ctx.currentTime + 2)
    this.fireGain = g
    // low rumble bed
    const n = this.ctx.createBufferSource()
    n.buffer = this.noise
    n.loop = true
    const lp = this.ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 380
    const bed = this.ctx.createGain()
    bed.gain.value = 0.18
    n.connect(lp).connect(bed).connect(g)
    n.start()
    // crackles
    const crackle = () => {
      if (!this.fireGain) return
      const t = this.ctx.currentTime
      const count = 1 + Math.floor(Math.random() * 3)
      for (let i = 0; i < count; i++) {
        const s = this.ctx.createBufferSource()
        s.buffer = this.noise
        const hp = this.ctx.createBiquadFilter()
        hp.type = 'bandpass'
        hp.frequency.value = 1800 + Math.random() * 3500
        hp.Q.value = 1.5
        const cg = this.ctx.createGain()
        const at = t + Math.random() * 0.12
        cg.gain.setValueAtTime(0.0001, at)
        cg.gain.exponentialRampToValueAtTime(0.25 + Math.random() * 0.5, at + 0.002)
        cg.gain.exponentialRampToValueAtTime(0.0001, at + 0.02 + Math.random() * 0.05)
        s.connect(hp).connect(cg).connect(this.fireGain)
        s.start(at, Math.random() * 1.5)
        s.stop(at + 0.1)
      }
      this.fireTimer = window.setTimeout(crackle, 60 + Math.random() * 380)
    }
    crackle()
    ;(g as GainNode & { _src?: AudioBufferSourceNode })._src = n
  }

  stopFire() {
    if (!this.fireGain) return
    const g = this.fireGain as GainNode & { _src?: AudioBufferSourceNode }
    g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 1)
    const src = g._src
    window.setTimeout(() => src?.stop(), 1100)
    if (this.fireTimer) clearTimeout(this.fireTimer)
    this.fireGain = null
  }

  /** a soft paw on the floor: tiny, muffled, no reverb */
  step() {
    const t = this.ctx.currentTime
    const src = this.ctx.createBufferSource()
    src.buffer = this.noise
    const f = this.ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 520 + Math.random() * 160
    const g = this.out(false)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07)
    src.connect(f).connect(g)
    src.start(t, Math.random())
    src.stop(t + 0.09)
  }

  /** the door settling shut behind the cat */
  thud() {
    const t = this.ctx.currentTime
    const o = this.ctx.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(90, t)
    o.frequency.exponentialRampToValueAtTime(45, t + 0.2)
    const g = this.out()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
    o.connect(g)
    o.start(t)
    o.stop(t + 0.32)
  }
}

/**
 * Environmental sound only (paws, knock, door, fire, meows). There is no background music:
 * music only ever comes from a record the two of you put on (the official player).
 *
 * The API object is stable for the whole session — toggling sound never re-renders or
 * restarts anything that plays sounds (the intro, the cat). Only the toggle itself reads
 * `useSoundEnabled()`.
 */
interface SoundApi {
  toggle: () => void
  play: (name: SfxName) => void
  setAmbience: (a: { fire: boolean }) => void
  /** Spotify's rules: its music must never be mixed or overlapped with other audio,
   *  so every room sound goes quiet while a song is playing */
  setMusicPlaying: (on: boolean) => void
}

const SoundCtx = createContext<SoundApi>({ toggle: () => {}, play: () => {}, setAmbience: () => {}, setMusicPlaying: () => {} })
const EnabledCtx = createContext(false)

/** iPhone: web audio is "ambient" by default, so the ring/silent switch mutes it. Asking for
 *  "playback" (Safari 16.4+) makes it behave like a music app: only the volume buttons matter.
 *  Older iOS: a tiny silent <audio> loop started from the same tap switches the category too. */
let silentLoop: HTMLAudioElement | null = null
function playThroughSilentSwitch() {
  const nav = navigator as Navigator & { audioSession?: { type: string } }
  if (nav.audioSession) {
    try {
      nav.audioSession.type = 'playback'
    } catch {
      /* not allowed here */
    }
    return
  }
  if (!/iPhone|iPad|iPod/.test(navigator.userAgent) || silentLoop) return
  // 0.1 s of silence as a WAV data URL (no file, nothing audible)
  const n = 800
  const buf = new Uint8Array(44 + n)
  const dv = new DataView(buf.buffer)
  const w = (o: number, t: string) => [...t].forEach((c, k) => dv.setUint8(o + k, c.charCodeAt(0)))
  w(0, 'RIFF'); dv.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); dv.setUint32(16, 16, true)
  dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, 8000, true); dv.setUint32(28, 8000, true)
  dv.setUint16(32, 1, true); dv.setUint16(34, 8, true); w(36, 'data'); dv.setUint32(40, n, true)
  buf.fill(128, 44)
  silentLoop = new Audio('data:audio/wav;base64,' + btoa(String.fromCharCode(...buf)))
  silentLoop.loop = true
  silentLoop.setAttribute('playsinline', '')
  void silentLoop.play().catch(() => {})
}

export function SoundProvider({ children }: { children: ReactNode }) {
  const engine = useRef<Engine | null>(null)
  const [enabled, setEnabled] = useState(false)
  const enabledRef = useRef(false)
  const ambience = useRef({ fire: false })
  const music = useRef(false)

  const apply = useCallback(() => {
    const e = engine.current
    if (!e) return
    if (enabledRef.current && ambience.current.fire && !music.current) e.startFire()
    else e.stopFire()
  }, [])

  const toggle = useCallback(() => {
    const next = !enabledRef.current
    enabledRef.current = next
    if (next) {
      playThroughSilentSwitch()
      engine.current ??= new Engine()
      void engine.current.ctx.resume()
    }
    apply()
    setEnabled(next)
  }, [apply])

  const play = useCallback((name: SfxName) => {
    const e = engine.current
    if (!enabledRef.current || !e || music.current) return
    e[name]()
  }, [])

  const setAmbience = useCallback(
    (a: { fire: boolean }) => {
      ambience.current = a
      apply()
    },
    [apply],
  )

  const setMusicPlaying = useCallback(
    (on: boolean) => {
      music.current = on
      apply()
    },
    [apply],
  )

  const api = useMemo(() => ({ toggle, play, setAmbience, setMusicPlaying }), [toggle, play, setAmbience, setMusicPlaying])
  return (
    <SoundCtx.Provider value={api}>
      <EnabledCtx.Provider value={enabled}>{children}</EnabledCtx.Provider>
    </SoundCtx.Provider>
  )
}

export const useSound = () => useContext(SoundCtx)
export const useSoundEnabled = () => useContext(EnabledCtx)
