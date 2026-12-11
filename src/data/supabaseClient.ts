/**
 * The Supabase connection. It is only created when the project keys are present
 * in `.env.local` (locally) or in Vercel's environment settings. Without them
 * the site runs in demo mode.
 *
 * The browser key is meant to be public: everything private is protected by
 * the row-level security rules in supabase/migrations.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined

export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'olch-auth' },
        realtime: { params: { eventsPerSecond: 5 } },
      })
    : null

export const BACKEND_MODE: 'demo' | 'supabase' = supabase ? 'supabase' : 'demo'
