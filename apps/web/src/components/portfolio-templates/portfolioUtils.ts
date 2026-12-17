import type { PortfolioViewport, PublicProfile } from './types';

export interface ContactLinkItem {
  key: string;
  label: string;
  href: string;
  display: string;
  kind: 'social' | 'platform';
}

export function getInitials(name: string | null | undefined, username: string | null | undefined): string {
  const source = (name || username || '').trim();
  if (!source) return 'HM';
  const words = source.split(/[\s._-]+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0].charAt(0)}${words[1].charAt(0)}`.toUpperCase();
  }
  return words[0].slice(0, 2).toUpperCase();
}

export function safeExternalHref(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function compactUrlDisplay(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
}

export function getContactLinks(profile: PublicProfile): ContactLinkItem[] {
  const items: ContactLinkItem[] = [];

  const pushLink = (key: string, label: string, raw: string | null | undefined) => {
    const href = safeExternalHref(raw);
    if (!href) return;
    items.push({ key, label, href, display: compactUrlDisplay(href), kind: 'social' });
  };

  pushLink('github', 'GitHub', profile.github_url);
  pushLink('linkedin', 'LinkedIn', profile.linkedin_url);
  pushLink('twitter', 'X / Twitter', profile.twitter_url);
  pushLink('reddit', 'Reddit', profile.reddit_url);
  pushLink('website', 'Website', profile.website_url);

  if (profile.leetcode_username?.trim()) {
    const handle = profile.leetcode_username.trim();
    items.push({
      key: 'leetcode',
      label: 'LeetCode',
      href: `https://leetcode.com/${encodeURIComponent(handle)}`,
      display: `@${handle}`,
      kind: 'platform',
    });
  }

  if (profile.hackerrank_username?.trim()) {
    const handle = profile.hackerrank_username.trim();
    items.push({
      key: 'hackerrank',
      label: 'HackerRank',
      href: `https://www.hackerrank.com/${encodeURIComponent(handle)}`,
      display: `@${handle}`,
      kind: 'platform',
    });
  }

  return items;
}

/**
 * Selects responsive vs forced viewport utility classes so the editor's
 * Desktop/Mobile preview switcher renders true mobile/desktop layouts inside
 * any host window width while public pages remain breakpoint-responsive.
 */
export function vp(
  viewport: PortfolioViewport | undefined,
  autoClasses: string,
  desktopClasses: string,
  mobileClasses: string,
): string {
  if (viewport === 'mobile') return mobileClasses;
  if (viewport === 'desktop') return desktopClasses;
  return autoClasses;
}
