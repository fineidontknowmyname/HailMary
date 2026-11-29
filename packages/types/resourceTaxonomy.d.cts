export const RESOURCE_TYPES: readonly ['course', 'doc', 'video', 'practice', 'project', 'roadmap', 'interview', 'opensource'];
export const DEPTH_LEVELS: readonly ['surface', 'guided', 'deep', 'foundational'];
export const TYPE_ALIASES: Readonly<Record<string, string>>;
export function normalizeResourceType(value: unknown): string | null;
export function normalizeDepth(value: unknown): string | null;
