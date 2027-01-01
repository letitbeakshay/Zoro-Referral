import { createClient as createSupabaseClient } from '@supabase/supabase-js'

/**
 * Only for checking or changing a password. Nothing is kept afterwards: staying
 * signed in is handled by src/lib/fit/session.ts.
 */
export const createClient = () =>
  createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
  )
