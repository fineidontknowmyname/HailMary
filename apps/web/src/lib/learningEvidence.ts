export function evidenceLabel(type?: string): string {
  switch (type) {
    case 'self_reported': return 'Self-reported';
    case 'ai_reviewed': return 'AI feedback (advisory)';
    case 'server_graded': return 'Objective evaluation';
    case 'legacy_unverified': return 'Unverified history';
    default: return 'Unknown evidence';
  }
}
