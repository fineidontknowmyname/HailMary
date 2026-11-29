import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { pageForPath, portfolioHandle, normalizedPath } from '@hailmary/types/pageCatalog.cjs';

interface MetadataProps { title: string; description: string; privatePage?: boolean; path?: string; }

export function PageMetadata({ title, description, privatePage = false, path }: MetadataProps) {
  useEffect(() => {
    document.title = `${title} | HailMary`;
    const tags = { description, robots: privatePage ? 'noindex, nofollow' : 'index, follow', 'og:title': document.title, 'og:description': description, 'og:type': 'website', 'og:site_name': 'HailMary', 'twitter:card': 'summary', 'twitter:title': document.title, 'twitter:description': description };
    for (const [key, content] of Object.entries(tags)) {
      const attribute = key.startsWith('og:') ? 'property' : 'name';
      let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
      if (!element) { element = document.createElement('meta'); element.setAttribute(attribute, key); document.head.append(element); }
      element.content = content;
    }
    document.head.querySelector('link[rel="canonical"]')?.remove();
    document.head.querySelector('meta[property="og:url"]')?.remove();
    if (path && !privatePage) {
      const url = new URL(path, window.location.origin).href;
      const canonical = document.createElement('link'); canonical.rel = 'canonical'; canonical.href = url; document.head.append(canonical);
      const socialUrl = document.createElement('meta'); socialUrl.setAttribute('property', 'og:url'); socialUrl.content = url; document.head.append(socialUrl);
    }
  }, [title, description, privatePage, path]);
  return null;
}

export function RouteMetadata() {
  const { pathname } = useLocation();
  const page = pageForPath(pathname);
  if (page) return <PageMetadata {...page} />;
  if (portfolioHandle(pathname)) return null;
  return <PageMetadata title="Page not found" description="This HailMary page could not be found. Return to the library or tutorials." privatePage path={normalizedPath(pathname)} />;
}
