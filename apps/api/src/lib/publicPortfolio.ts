export function normalizePublicProjects(rows: Record<string, unknown>[] | null) {
  return (rows ?? []).map(row => ({
    ...row,
    tech_stack: Array.isArray(row.tech_stack)
      ? row.tech_stack.filter((value): value is string => typeof value === 'string')
      : [],
  }));
}
