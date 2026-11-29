export interface PageDefinition { path: string; title: string; description: string; privatePage: boolean; }
export const PAGES: readonly PageDefinition[];
export const RESERVED_HANDLES: readonly string[];
export function normalizedPath(pathname: string): string;
export function portfolioHandle(pathname: string): string | null;
export function pageForPath(pathname: string): PageDefinition | null;
export function portfolioPath(handle: string): string;
