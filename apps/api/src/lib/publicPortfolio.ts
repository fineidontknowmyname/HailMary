// Legacy records may predate API URL validation; never render unsafe schemes or credentials.
export function safePublicLink(value:unknown):string|null {
  if(typeof value!=='string'||!value.trim()||value.length>2048)return null;
  try{const url=new URL(value);return ['http:','https:'].includes(url.protocol)&&url.hostname&&!url.username&&!url.password?url.href:null;}catch{return null;}
}
export function normalizePublicProfile<T extends Record<string,unknown>>(row:T):T {
  return {...row,...Object.fromEntries(['github_url','linkedin_url','twitter_url','reddit_url','website_url'].map(key=>[key,safePublicLink(row[key])]))};
}
export function normalizePublicProjects(rows: Record<string, unknown>[] | null) {
  return (rows ?? []).map(row => ({
    ...row,
    github_url:safePublicLink(row.github_url),live_url:safePublicLink(row.live_url),
    tech_stack: Array.isArray(row.tech_stack)
      ? row.tech_stack.filter((value): value is string => typeof value === 'string')
      : [],
  }));
}
