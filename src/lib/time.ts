/**
 * Time helpers for the Christmas countdown.
 * The target is midnight on 25 December 2026 in your timezone (VITE_TIMEZONE, default America/New_York),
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
 * Christmas midnight in the timezone you chose (VITE_TIMEZONE, e.g. "Europe/Paris"): the same instant
 * for both of you, whatever each phone's own timezone. Keep it in step with the timezone in the database
 * setup (christmas_has_come), which decides when presents can really be opened.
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
export const CHRISTMAS_TARGET_MS = zonedTimeToUtc(2026, 12, 25, 0, 0, 0, TIMEZONE)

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
