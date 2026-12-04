import { requestAuth } from '../auth/authFlow';
import { useState, useEffect, useId } from 'react'
import { useNavigate } from 'react-router-dom'
import { User, LogOut } from 'lucide-react'
import { useAuth } from '../auth/useAuth'
import { fetchProfile, upsertProfile } from '../lib/profile'
import type { UserProfile } from '../types/profile'
import { useAppTheme } from '../lib/ThemeProvider'
import type { AppTheme } from '../lib/theme'
import { ApiErrorMessage } from '../components/ui/ApiErrorMessage'
import { StatusMessage } from '../components/ui/StatusMessage'

const SOCIAL_DRAFT_KEY = 'socialLinksDraft'

type SocialDraft = {
  github_url: string
  linkedin_url: string
  twitter_url: string
  reddit_url: string
  website_url: string
}

const DEFAULT_DRAFT: SocialDraft = {
  github_url: '',
  linkedin_url: '',
  twitter_url: '',
  reddit_url: '',
  website_url: '',
}

function readDraftFromStorage(): SocialDraft {
  if (typeof window === 'undefined') return DEFAULT_DRAFT
  try {
    const raw = localStorage.getItem(SOCIAL_DRAFT_KEY)
    return raw ? (JSON.parse(raw) as SocialDraft) : DEFAULT_DRAFT
  } catch {
    console.warn('Social-link draft storage is unavailable; using an in-memory draft.')
    return DEFAULT_DRAFT
  }
}

function getStoredDraft(): string | null {
  try {
    return localStorage.getItem(SOCIAL_DRAFT_KEY)
  } catch {
    console.warn('Social-link draft could not be read from storage.')
    return null
  }
}

function clearStoredDraft() {
  try {
    localStorage.removeItem(SOCIAL_DRAFT_KEY)
  } catch {
    console.warn('Social-link draft could not be cleared from storage.')
  }
}

function Section({ title, children, theme }: { title: string; children: React.ReactNode; theme: AppTheme }) {
  return (
    <div className="reference-panel p-6 space-y-4">
      <h2 className="text-sm font-bold font-mono tracking-wide border-b pb-3" style={{ color: theme.heading, borderColor: theme.cardBorder }}>
        {title}
      </h2>
      {children}
    </div>
  )
}

function Field({ label, value, onChange, placeholder, type = 'text', theme }: {
  label: string; value: string; onChange: (v: string) => void
  placeholder?: string; type?: string; theme: AppTheme
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-mono mb-2" style={{ color: theme.muted }}>{label}</label>
      {type === 'textarea' ? (
        <textarea
          id={id}
          value={value} onChange={e => onChange(e.target.value)}
          placeholder={placeholder} rows={3}
          className="reference-input w-full px-4 py-3 text-sm resize-none"
          style={{ background: theme.inputBg, border: `1px solid ${theme.inputBorder}`, color: theme.heading }}
        />
      ) : (
        <input
          id={id}
          type={type} value={value} onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className="reference-input w-full px-4 py-3 text-sm"
          style={{ background: theme.inputBg, border: `1px solid ${theme.inputBorder}`, color: theme.heading }}
        />
      )}
    </div>
  )
}

function SaveButton({ onClick, saving, saved }: {
  onClick: () => void; saving: boolean; saved: boolean
}) {
  return (
    <button
      onClick={onClick} disabled={saving}
      aria-live="polite"
      className="reference-primary px-6 py-2.5 text-sm disabled:opacity-50"
      style={saved
        ? { background: 'color-mix(in srgb, var(--green) 15%, transparent)', color: 'var(--green)', borderColor: 'var(--green)' }
        : undefined}
    >
      {saving ? 'Saving…' : saved ? '✓ Saved' : 'Save'}
    </button>
  )
}

export default function ProfilePage({ onBack }: { onBack: () => void }) {
  const { theme } = useAppTheme()
  const { user, loading: authLoading, signOut } = useAuth()
  const navigate = useNavigate()
  const [profile, setProfile] = useState<Partial<UserProfile>>({})
  const [loadError, setLoadError] = useState<unknown>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving]   = useState<Record<string, boolean>>({})
  const [saved,  setSaved]    = useState<Record<string, boolean>>({})
  const [error,  setError]    = useState<string | null>(null)

  const [socialDraft, setSocialDraft] = useState<SocialDraft>(readDraftFromStorage)

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      localStorage.setItem(SOCIAL_DRAFT_KEY, JSON.stringify(socialDraft))
    } catch {
      console.warn('Social-link draft could not be saved; changes remain in memory.')
    }
  }, [socialDraft])

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoadError(null); setProfile({});
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true); setLoadError(null);
    fetchProfile({ signal: controller.signal }).then(p => {
      if (controller.signal.aborted) return;
      if (p) {
        const storedRaw = typeof window !== 'undefined' ? getStoredDraft() : null
        if (!storedRaw) {
          setSocialDraft({
            github_url:   p.github_url   ?? '',
            linkedin_url: p.linkedin_url ?? '',
            twitter_url:  p.twitter_url  ?? '',
            reddit_url:   p.reddit_url   ?? '',
            website_url:  p.website_url  ?? '',
          })
        }
      }
      setProfile(p ?? { user_id: user.id })
    }).catch(error => {
      if (!controller.signal.aborted) setLoadError(error)
    }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [user, authLoading, loadAttempt])

  function set(field: keyof UserProfile) {
    return (value: string | number) =>
      setProfile(prev => ({ ...prev, [field]: value }))
  }

  async function handleSignOut() {
    try { await signOut(); navigate('/', { replace: true }) }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not sign out. Please try again.') }
  }

  async function saveSection(section: string, fields: Partial<UserProfile>) {
    if (!user) return
    setSaving(s => ({ ...s, [section]: true }))
    setSaved(s  => ({ ...s, [section]: false }))
    setError(null)
    try {
      const result = await upsertProfile(user.id, fields)
      if (result.error) {
        console.error(`[ProfilePage] Save failed for "${section}":`, result.error)
        setError(`Failed to save ${section}: ${result.error}`)
        setSaving(s => ({ ...s, [section]: false }))
        return
      }
      setSaving(s => ({ ...s, [section]: false }))
      setSaved(s  => ({ ...s, [section]: true }))
      if (section === 'social' && typeof window !== 'undefined') {
        clearStoredDraft()
      }
      setTimeout(() => setSaved(s => ({ ...s, [section]: false })), 2500)
    } catch (err) {
      console.error(`[ProfilePage] Unexpected error saving "${section}":`, err)
      setError(`Unexpected error saving ${section}. Check console for details.`)
      setSaving(s => ({ ...s, [section]: false }))
    }
  }

  if (loadError) return <ApiErrorMessage error={loadError} onRetry={() => setLoadAttempt(value => value + 1)} />

  if (loading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: theme.bgBase }}>
        <div className="font-mono text-sm animate-pulse" style={{ color: theme.muted }}>Loading profile…</div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-full flex flex-col" style={{ background: theme.bgBase, color: theme.heading }}>
        <div className="max-w-2xl mx-auto w-full px-6 pt-5">
          <button onClick={onBack} className="reference-outline text-sm font-mono">← Back</button>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center min-h-[50vh] px-4 text-center max-w-lg mx-auto">
          <div className="flex h-20 w-20 items-center justify-center rounded-full mb-6 border" style={{ background: theme.cardBg, borderColor: theme.cardBorder }}>
            <User className="h-10 w-10" style={{ color: theme.dim }} />
          </div>
          <h1 className="text-2xl font-bold mb-4" style={{ color: theme.heading }}>Sign in to your account</h1>
          <p className="mb-1" style={{ color: theme.muted }}>
            To track your assessment scores, save resources, and build your profile, sign in to your account.
          </p>
          <p className="text-sm mb-8" style={{ color: theme.accentText }}>
            New here? Choose Create account in the sign-in dialog.
          </p>
          <button
            onClick={() => requestAuth()}
            className="reference-primary px-8 py-3 text-sm font-bold"
          >
            Sign in →
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full" style={{ background: theme.bgBase, color: theme.heading }}>

      <div className="max-w-2xl mx-auto px-6 pt-5 flex items-center gap-4">
          <button
            onClick={onBack}
            className="reference-outline text-sm font-mono"
          >
            ← Back
          </button>
          <button
            onClick={handleSignOut}
            className="reference-outline ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
      </div>

      <div className="max-w-2xl mx-auto px-6 py-10 space-y-6">

        <div>
          <h1 className="text-xl font-bold">Edit Profile</h1>
          <p className="text-sm mt-1" style={{ color: theme.muted }}>{user?.email}</p>
        </div>

        {error && <StatusMessage tone="error" message={error} onDismiss={() => setError(null)} />}

        <Section title="Basic Information" theme={theme}>
          <Field theme={theme} label="Username"  value={profile.username ?? ''} onChange={set('username')}  placeholder="your-username" />
          <Field theme={theme} label="Full Name" value={profile.name     ?? ''} onChange={set('name')}      placeholder="Your Name" />
          <Field theme={theme} label="Location"  value={profile.location ?? ''} onChange={set('location')}  placeholder="City, Country" />
          <div className="flex justify-end pt-2">
            <SaveButton
              onClick={() => saveSection('basic', {
                username: profile.username ?? null,
                name:     profile.name     ?? null,
                location: profile.location ?? null,
              })}
              saving={saving['basic']} saved={saved['basic']}
            />
          </div>
        </Section>

        <Section title="About You" theme={theme}>
          <Field theme={theme} label="Bio" value={profile.bio ?? ''} onChange={set('bio')} placeholder="A short bio about yourself…" type="textarea" />
          <div className="flex justify-end pt-2">
            <SaveButton
              onClick={() => saveSection('bio', { bio: profile.bio ?? null })}
              saving={saving['bio']} saved={saved['bio']}
            />
          </div>
        </Section>

        <Section title="Social Links" theme={theme}>
          <Field
            theme={theme}
            label="GitHub"
            value={socialDraft.github_url}
            onChange={v => setSocialDraft(d => ({ ...d, github_url: v }))}
            placeholder="https://github.com/username"
            type="url"
          />
          <Field
            theme={theme}
            label="LinkedIn"
            value={socialDraft.linkedin_url}
            onChange={v => setSocialDraft(d => ({ ...d, linkedin_url: v }))}
            placeholder="https://linkedin.com/in/username"
            type="url"
          />
          <Field
            theme={theme}
            label="X (Twitter)"
            value={socialDraft.twitter_url}
            onChange={v => setSocialDraft(d => ({ ...d, twitter_url: v }))}
            placeholder="https://x.com/username"
            type="url"
          />
          <Field
            theme={theme}
            label="Reddit"
            value={socialDraft.reddit_url}
            onChange={v => setSocialDraft(d => ({ ...d, reddit_url: v }))}
            placeholder="https://reddit.com/user/username"
            type="url"
          />
          <Field
            theme={theme}
            label="Personal Website"
            value={socialDraft.website_url}
            onChange={v => setSocialDraft(d => ({ ...d, website_url: v }))}
            placeholder="https://yoursite.com"
            type="url"
          />
          <div className="flex justify-end pt-2">
            <SaveButton
              onClick={() => saveSection('social', {
                github_url:   socialDraft.github_url   || null,
                linkedin_url: socialDraft.linkedin_url || null,
                twitter_url:  socialDraft.twitter_url  || null,
                reddit_url:   socialDraft.reddit_url   || null,
                website_url:  socialDraft.website_url  || null,
              })}
              saving={saving['social']} saved={saved['social']}
            />
          </div>
        </Section>

        <Section title="Connected Platforms" theme={theme}>
          <p className="text-xs font-mono" style={{ color: theme.muted }}>
            Enter your usernames to sync progress across platforms (e.g., LeetCode, HackerRank). This will allow us to track your coding activity and display it on your profile.
          </p>
          <Field theme={theme} label="LeetCode Username"   value={profile.leetcode_username   ?? ''} onChange={set('leetcode_username')}   placeholder="your-leetcode-username" />
          <Field theme={theme} label="HackerRank Username" value={profile.hackerrank_username ?? ''} onChange={set('hackerrank_username')} placeholder="your-hackerrank-username" />
          <div className="flex justify-end pt-2">
            <SaveButton
              onClick={() => saveSection('platforms', {
                leetcode_username:   profile.leetcode_username   ?? null,
                hackerrank_username: profile.hackerrank_username ?? null,
              })}
              saving={saving['platforms']} saved={saved['platforms']}
            />
          </div>
        </Section>

        <Section title="Learning Goals" theme={theme}>
          <div className="mb-3 text-xs font-mono" style={{ color: theme.muted }}>Weekly goal (hours)</div>
          <div className="flex gap-3 flex-wrap" role="group" aria-label="Weekly goal in hours">
            {[1, 2, 3, 5, 7, 10].map(h => (
              <button
                key={h}
                onClick={() => setProfile(p => ({ ...p, weekly_goal_hours: h }))}
                aria-pressed={profile.weekly_goal_hours === h}
                className="reference-chip px-4 py-2 text-sm font-mono"
                style={profile.weekly_goal_hours === h
                  ? { background: theme.accentText, borderColor: theme.accentText, color: theme.bgBase, fontWeight: 700 }
                  : { background: theme.inputBg, borderColor: theme.cardBorder, color: theme.muted }}
              >
                {h}h
              </button>
            ))}
          </div>
          <div className="flex justify-end pt-2">
            <SaveButton
              onClick={() => saveSection('goals', { weekly_goal_hours: profile.weekly_goal_hours ?? 1 })}
              saving={saving['goals']} saved={saved['goals']}
            />
          </div>
        </Section>



      </div>
    </div>
  )
}
