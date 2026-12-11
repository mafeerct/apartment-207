/**
 * Phone notifications (Web Push). Each person decides on each device ("alerts" in the corner).
 * The browser's subscription is saved in push_subscriptions (own rows only, RLS); the Edge Function
 * "notify" sends the actual notifications, never with what was written or given inside.
 * On iPhone/iPad this only works once the site is added to the Home Screen (iOS 16.4+).
 */
import { supabase } from './supabaseClient'

export type PushState = 'unsupported' | 'needs-install' | 'denied' | 'off' | 'on'

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

export async function pushState(): Promise<PushState> {
  if (!supabase || !('serviceWorker' in navigator)) return 'unsupported'
  if (!('PushManager' in window) || !('Notification' in window)) return isIos() && !standalone() ? 'needs-install' : 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  const reg = await navigator.serviceWorker.getRegistration('/')
  const sub = await reg?.pushManager.getSubscription()
  return sub ? 'on' : 'off'
}

/** ask (must be called from a tap), subscribe this browser and save it for `person` */
export async function turnOn(person: string): Promise<PushState> {
  if (!supabase) return 'unsupported'
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off'
  const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
  await navigator.serviceWorker.ready
  const { data, error } = await supabase.functions.invoke<{ publicKey: string }>('notify', { body: { kind: 'key' } })
  if (error || !data?.publicKey) throw new Error('Notifications are not set up on the server yet.')
  let sub = await reg.pushManager.getSubscription()
  if (sub && !sameKey(sub, data.publicKey)) {
    await sub.unsubscribe()
    sub = null
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64u(data.publicKey) })
  const j = sub.toJSON()
  const { error: saveError } = await supabase
    .from('push_subscriptions')
    .upsert({ endpoint: j.endpoint, person, p256dh: j.keys?.p256dh, auth: j.keys?.auth }, { onConflict: 'endpoint' })
  if (saveError) {
    await sub.unsubscribe()
    throw new Error('Could not save this device. Try again?')
  }
  void supabase.functions.invoke('notify', { body: { kind: 'hello' } }).catch(() => {})
  return 'on'
}

/** stop notifications on this browser (also used when leaving the house) */
export async function turnOff(): Promise<PushState> {
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration('/') : undefined
  const sub = await reg?.pushManager.getSubscription()
  if (sub) {
    await supabase?.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
    await sub.unsubscribe().catch(() => {})
  }
  return 'off'
}

/** tell the other person about something I just did (silently does nothing if it can't) */
export function notifyOther(kind: 'note' | 'present' | 'wish' | 'song', ref: { id?: string; at?: string }) {
  if (!supabase) return
  void supabase.functions.invoke('notify', { body: { kind, ...ref } }).catch(() => {})
}

function sameKey(sub: PushSubscription, publicKey: string) {
  const k = sub.options.applicationServerKey
  if (!k) return true
  const a = new Uint8Array(k)
  const b = fromB64u(publicKey)
  return a.length === b.length && a.every((v, i) => v === b[i])
}
function fromB64u(s: string) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

/** opening the house = everything new is seen: clear the red number on the app icon */
export function clearBadge() {
  const nav = navigator as Navigator & { clearAppBadge?: () => Promise<void> }
  void nav.clearAppBadge?.().catch(() => {})
  if ('caches' in window) void caches.delete('badge').catch(() => {})
}
