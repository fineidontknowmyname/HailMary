import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import type { User, Session } from '@supabase/supabase-js'
import { authRedirect, boundedAuth, initialAuthLink, hasRecoveryOwner, savedDestination, setRecoveryOwner } from './authFlow'

interface AuthState {
  user: User | null
  session: Session | null
  loading: boolean
  initialized: boolean
  callbackComplete: boolean
  initializationError: string | null
  passwordRecoveryPending: boolean
  setUser: (user: User | null) => void
  setSession: (session: Session | null) => void
  setPasswordRecoveryPending: (pending: boolean) => void
  signUp: (email: string, password: string) => Promise<{ error: string | null; signedIn?: boolean }>
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signOut: () => Promise<void>
  initialize: () => Promise<void>
}
let initializing: Promise<void> | null = null
let subscribed = false
let authVersion = 0
const message = (error: unknown) => error instanceof Error ? error.message : 'Authentication is unavailable. Please try again.'

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null, session: null, loading: true, initialized: false, callbackComplete: false, initializationError: null, passwordRecoveryPending: false,
  setUser: user => set({ user }),
  setSession: session => set({ session }),
  setPasswordRecoveryPending: pending => { setRecoveryOwner(pending ? get().user?.id ?? null : null); set({ passwordRecoveryPending: pending }); },
  signUp: async (email, password) => {
    set({ loading: true })
    try {
      const { data, error } = await boundedAuth(supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: authRedirect(savedDestination()) } }))
      if (error) return { error: error.message }
      if (data.session) set({ user: data.user, session: data.session })
      return { error: null, signedIn: !!data.session }
    } catch (error) { return { error: message(error) } }
    finally { set({ loading: false }) }
  },
  signIn: async (email, password) => {
    set({ loading: true })
    try {
      const { data, error } = await boundedAuth(supabase.auth.signInWithPassword({ email: email.trim(), password }))
      if (error) return { error: error.message }
      if (!data.session) return { error: 'Sign-in could not be confirmed. Please try again.' }
      set({ user: data.user, session: data.session })
      return { error: null }
    } catch (error) { return { error: message(error) } }
    finally { set({ loading: false }) }
  },
  signOut: async () => {
    set({ loading: true })
    try {
      const { error } = await boundedAuth(supabase.auth.signOut({ scope: 'local' }))
      if (error) throw error
      setRecoveryOwner(null)
      set({ user: null, session: null, passwordRecoveryPending: false })
    } finally { set({ loading: false }) }
  },
  initialize: () => {
    if (initializing) return initializing
    if (get().initialized && !get().initializationError) return Promise.resolve()
    set({ loading: true, initializationError: null })
    if (!subscribed) {
      subscribed = true
      supabase.auth.onAuthStateChange((event, session) => {
        authVersion++
        if ((event === 'SIGNED_IN' || event === 'PASSWORD_RECOVERY') && session && initialAuthLink.hasCredentials && !initialAuthLink.failed) set({ callbackComplete: true })
        if (event === 'PASSWORD_RECOVERY' && session) setRecoveryOwner(session.user.id)
        if (!session || event === 'SIGNED_OUT') setRecoveryOwner(null)
        set({ user: session?.user ?? null, session, initialized: true, initializationError: null,
          passwordRecoveryPending: !!session && (event === 'PASSWORD_RECOVERY' || hasRecoveryOwner(session.user.id)) })
      })
    }
    const version = authVersion
    initializing = (async () => {
      try {
        const { data, error } = await boundedAuth(supabase.auth.getSession())
        if (error) throw error
        if (version === authVersion) set({ user: data.session?.user ?? null, session: data.session,
          passwordRecoveryPending: hasRecoveryOwner(data.session?.user.id) })
      } catch (error) { if (version === authVersion) set({ initializationError: message(error) }) }
      finally { set({ initialized: true, loading: false }); initializing = null }
    })()
    return initializing
  },
}))

void useAuthStore.getState().initialize()
