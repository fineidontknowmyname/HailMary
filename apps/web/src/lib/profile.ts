import { api } from './api'
import type { UserProfile, ProfileUpdate } from '../types/profile'

export async function fetchProfile(): Promise<UserProfile | null> {
  try {
    const data = await api.get<UserProfile>('/api/profile')
    return data
  } catch (error) {
    console.error('Error fetching profile:', error)
    return null
  }
}

export async function upsertProfile(
  userId: string,
  updates: ProfileUpdate
): Promise<{ error: string | null }> {
  try {
    if (!userId) return { error: 'Sign in before updating your profile.' }
    const editable = ['username', 'name', 'location', 'bio', 'github_url', 'linkedin_url', 'twitter_url', 'reddit_url', 'website_url', 'leetcode_username', 'hackerrank_username', 'weekly_goal_hours', 'portfolio_theme', 'portfolio_published']
    const payload = Object.fromEntries(Object.entries(updates).filter(([key]) => editable.includes(key)))
    await api.put('/api/profile', payload)
    return { error: null }
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Unknown error' }
  }
}
