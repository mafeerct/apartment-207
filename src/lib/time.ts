/**
 * Time helpers for the Christmas countdown.
 * The target is the day and time you picked (VITE_OPENS_AT, default 2026-12-25 00:00) in the timezone you
 * picked (VITE_TIMEZONE, default America/New_York),
 * computed with Intl so it stays correct regardless of the viewer's timezone.
 */

function tzOffsetMs(utcMs: number, timeZone: string): number {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  const parts: Record<string, number> = {}
  for (const p of dtf.formatToParts(new Date(utcMs))) {
    if (p.type !== 'literal') parts[p.type] = Number(p.value)
  }
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
  return asUtc - utcMs
}

/** Converts a wall-clock time in `timeZone` to a UTC timestamp (ms). */
export function zonedTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
): number {
  const guess = Date.UTC(year, month - 1, day, hour, minute, second)
  const first = guess - tzOffsetMs(guess, timeZone)
  // second pass handles DST boundaries
  return guess - tzOffsetMs(first, timeZone)
}

/**
 * When the presents open: the day and time you picked (VITE_OPENS_AT, e.g. "2026-12-25 20:00") in the
 * timezone you picked (VITE_TIMEZONE, e.g. "Europe/Paris"). It's one single instant for both of you,
 * whatever each phone's own timezone. Keep it in step with christmas_has_come() in the database, which
 * decides when presents can really be opened.
 */
const TIMEZONE = (() => {
  const tz = ((import.meta.env.VITE_TIMEZONE as string | undefined) ?? '').trim() || 'America/New_York'
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return tz
  } catch {
    return 'America/New_York'
  }
})()
const OPENS_AT = (() => {
  const m = ((import.meta.env.VITE_OPENS_AT as string | undefined) ?? '').trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/)
  return m ? m.slice(1).map(Number) : [2026, 12, 25, 0, 0]
})()
export const CHRISTMAS_TARGET_MS = zonedTimeToUtc(OPENS_AT[0], OPENS_AT[1], OPENS_AT[2], OPENS_AT[3], OPENS_AT[4], 0, TIMEZONE)

const [, month, day, hour, minute] = OPENS_AT
/** what the clock counts down to, and what it says when it gets there */
export const UNTIL = month === 12 && day === 25 && hour === 0 && minute === 0 ? 'until Christmas' : 'until presents'
export const GREETING = month === 12 && day >= 24 && day <= 26 ? 'Merry Christmas,' : 'It’s present time,'
/** the opening moment in the reader's OWN local time, e.g. "December 25 at 2:00 PM (your time)" */
export const OPENS_LABEL = (() => {
  const d = new Date(CHRISTMAS_TARGET_MS)
  return `${d.toLocaleDateString('en-US', { day: 'numeric', month: 'long' })} at ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} (your time)`
})()

/**
 * The clock the countdown reads. On the dev server only, `?now=2026-12-24T23:59:50-05:00`
 * in the address bar moves it, to rehearse midnight. Published builds always use the real time.
 */
const DEV_SHIFT = (() => {
  if (!import.meta.env.DEV || typeof location === 'undefined') return 0
  const q = new URLSearchParams(location.search).get('now')
  const t = q ? Date.parse(q) : NaN
  return Number.isFinite(t) ? t - Date.now() : 0
})()
export const clockNow = () => Date.now() + DEV_SHIFT

export interface Remaining {
  done: boolean
  days: number
  hours: number
  minutes: number
  seconds: number
}

export function remainingUntil(target: number, now = Date.now()): Remaining {
  const diff = Math.max(0, target - now)
  const s = Math.floor(diff / 1000)
  return {
    done: diff <= 0,
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
  }
}

export function formatWishDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
}
