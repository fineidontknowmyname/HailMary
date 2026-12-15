import { api, type ApiRequestOptions } from './api'
import type { UserProfile, ProfileUpdate } from '../types/profile'

export async function fetchProfile(options?: ApiRequestOptions): Promise<UserProfile | null> {
  return api.get<UserProfile | null>('/api/profile', options)
}

export async function upsertProfile(
  userId: string,
  updates: ProfileUpdate
): Promise<{ error: string | null }> {
  try {
    if (!userId) return { error: 'Sign in before updating your profile.' }
    // Publication is an explicit action in PortfolioPage, not a routine profile save.
    const editable = ['username', 'name', 'location', 'bio', 'github_url', 'linkedin_url', 'twitter_url', 'reddit_url', 'website_url', 'leetcode_username', 'hackerrank_username', 'weekly_goal_hours', 'portfolio_theme']
    const payload = Object.fromEntries(Object.entries(updates).filter(([key]) => editable.includes(key)))
    await api.put('/api/profile', payload)
    return { error: null }
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Unknown error' }
  }
}
