import { createHash } from 'node:crypto';
import { parse } from 'csv-parse/sync';
import { findSkill } from '@hailmary/types/competencies.cjs';
import type { ResearchBundle, ResearchManifest, ResearchPosting, ResearchPreview, ResearchSkill } from '@hailmary/types/src/cre';
import { ApiError } from '../middleware/errorHandler';
import { publicHttps } from './opportunity';

const fail = (message: string): never => { throw new ApiError(400, 'CRE_IMPORT_INVALID', message); };
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fail('Expected an object.');
  return value as Record<string, unknown>;
}
function txt(value: unknown, name: string, max: number, min = 1): string {
  if (typeof value !== 'string' || value.length > max || value.trim().length < min || value.includes('\0') || value.includes('\ufffd')) return fail('Invalid ' + name + '.');
  return value.trim();
}
function identifier(value: unknown, name: string) {
  const id = txt(value, name, 100);
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_.:-]*$/.test(id)) return fail('Invalid identifier for ' + name + '.');
  return id;
}
function pick<T extends string>(value: unknown, options: readonly T[], name: string): T {
  if (typeof value !== 'string' || !options.includes(value as T)) return fail('Invalid ' + name + '.');
  return value as T;
}
export function researchDate(value: unknown, name: string, optional = false): string | null {
  if (value === '' && optional) return null;
  const input = txt(value, name, 10);
  const date = new Date(input + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== input || input > new Date().toISOString().slice(0, 10)) return fail('Invalid or future date for ' + name + '.');
  return input;
}
function canonicalUrl(value: unknown) {
  try {
    const url = new URL(publicHttps(value));
    if ([...url.searchParams.keys()].some(key=>/(?:token|password|signature|session|credential|api[_-]?key|authorization|secret)/i.test(key))) return fail('Source URLs must be public links without credential or session query parameters.');
    for (const key of [...url.searchParams.keys()]) if (/^(utm_|gh_src$|ref$|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key);
    url.searchParams.sort(); url.hash = '';
    if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, '');
    return url.toString();
  } catch { return fail('Enter traceable public HTTPS source URLs.'); }
}
function rows(value: unknown, name: string, fields: string[], max: number): Record<string, string>[] {
  const csv = txt(value, name, 2_500_000);
  try {
    const result = parse(csv, { bom: true, columns: header => {
      if (header.length !== fields.length || fields.some(field => !header.includes(field)) || new Set(header).size !== header.length) throw new Error('expected headers ' + fields.join(', '));
      return header;
    }, skip_empty_lines:true, max_record_size:10000, trim:true }) as Record<string, string>[];
    if (result.length > max) return fail(name + ' has too many rows.');
    return result;
  } catch (error) { return fail(name + ' could not be parsed. ' + (error instanceof Error ? error.message.slice(0, 180) : 'Check UTF-8 CSV and headers.')); }
}
function unique<T extends { id: string }>(records: T[], name: string) {
  if (new Set(records.map(row => row.id)).size !== records.length) return fail('Duplicate identifiers in ' + name + '.');
  return new Map(records.map(row => [row.id, row]));
}

export function validateResearchImport(raw: unknown): { bundle: ResearchBundle; preview: ResearchPreview } {
  const input = object(raw), files = object(input.files);
  let m: Record<string, unknown>;
  try { m = object(JSON.parse(txt(files.manifest, 'manifest.json', 12000))); } catch { return fail('Invalid manifest.json.'); }
  const manifest: ResearchManifest = {
    schemaVersion: pick(m.schemaVersion, ['cre-1'], 'schemaVersion'),
    role: txt(m.role, 'role family', 80).toLowerCase(),
    stage: pick(m.stage, ['validation', 'pilot'], 'stage'),
    validationId: m.validationId === null ? null : txt(m.validationId, 'accepted validation dataset ID', 36),
    samplingMethod: txt(m.samplingMethod, 'sampling method', 2000, 20),
    limitations: txt(m.limitations, 'sampling limitations', 2000, 20),
  };
  if (!/^[a-z][a-z0-9-]{1,79}$/.test(manifest.role) || manifest.stage === 'validation' && manifest.validationId !== null ||
      manifest.stage === 'pilot' && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(manifest.validationId ?? '')) return fail('Choose a normalized single role and accepted validation ID for the pilot.');
  const expected = manifest.stage === 'validation' ? 100 : 500;
  const employers = rows(files.companies,'companies.csv',['employer_id','name'],500).map(r=>({id:identifier(r.employer_id,'employer'),name:txt(r.name,'employer name',160)}));
  const sources = rows(files.sources,'sources.csv',['source_id','url','method','permission','permission_evidence','verified_at'],500).map(r=>{
    if (r.permission !== 'permitted') return fail('Every source needs explicit permitted storage and provenance.');
    return {id:identifier(r.source_id,'source'),url:canonicalUrl(r.url),
      method:pick(r.method,['employer-feed','employer-page','permitted-research','licensed-export'],'collection method'),
      permission_evidence:txt(r.permission_evidence,'permission evidence',1000,12),verified_at:researchDate(r.verified_at,'source verification')!};
  });
  const employerById = unique(employers,'companies.csv'), sourceById = unique(sources,'sources.csv');
  if(new Set(employers.map(e=>e.name.toLowerCase().replace(/\s+/g,' '))).size!==employers.length) return fail('Resolve duplicate employer names before import.');
  if(new Set(sources.map(s=>s.url)).size!==sources.length) return fail('Resolve duplicate source URLs before import.');
  const postings: ResearchPosting[] = rows(files.jobs,'jobs.csv',['job_id','employer_id','source_id','title','role','cohort','region','location','work_mode','experience','posted_at','collected_at','source_url','status_at_collection'],500).map(r=>{
    const id = identifier(r.job_id,'job');
    const source = sourceById.get(r.source_id);
    if (!employerById.has(r.employer_id) || !source || r.role !== manifest.role) return fail('Invalid employer, source or role for job '+id+'.');
    const source_url = canonicalUrl(r.source_url);
    if (new URL(source_url).hostname !== new URL(source.url).hostname) return fail('Job '+id+' has a source URL outside its declared source host.');
    const collected_at = researchDate(r.collected_at,'collection date')!, posted_at = researchDate(r.posted_at,'posting date',true);
    if (posted_at && posted_at > collected_at) return fail('Posting date is after collection for '+id+'.');
    return {id,employer_id:r.employer_id,source_id:r.source_id,title:txt(r.title,'title',200),role:manifest.role,
      cohort:pick(r.cohort,['internship','entry','experienced','unknown'],'cohort'),region:txt(r.region,'region',100).toLowerCase(),
      location:txt(r.location,'location',200,0),work_mode:pick(r.work_mode,['remote','hybrid','onsite','unknown'],'work mode'),
      experience:txt(r.experience,'experience',200,0),posted_at,collected_at,source_url,
      status_at_collection:pick(r.status_at_collection,['open','closed','unknown'],'status at collection'),skills:[],requirements:[]};
  });
  const postingById = unique(postings,'jobs.csv');
  if (postings.length !== expected) return fail('This gate requires exactly '+expected+' unique postings; received '+postings.length+'.');
  if (new Set(postings.map(p=>p.source_url)).size !== postings.length) return fail('Duplicate canonical posting URLs. Resolve duplicates before import.');
  if (new Set(postings.map(p=>p.employer_id)).size !== employers.length || new Set(postings.map(p=>p.source_id)).size !== sources.length) return fail('Remove unused employers and sources from the import.');
  let unmappedMentions = 0, lowConfidenceMentions = 0;
  const identities = new Set<string>();
  for (const r of rows(files.skills,'job_skills.csv',['job_id','canonical_skill','original_skill','requirement_type','alternative_group','evidence','confidence'],10000)) {
    const posting = postingById.get(r.job_id);
    if (!posting || posting.skills.length >= 30) return fail('Unknown job or too many skill mentions for '+r.job_id+'.');
    const original = txt(r.original_skill,'original skill',160);
    const normalized = findSkill(original);
    const skill = r.canonical_skill ? findSkill(r.canonical_skill) : normalized;
    if (r.canonical_skill && (!skill || normalized && normalized.id !== skill.id)) return fail('Invalid or conflicting canonical skill for '+r.job_id+'.');
    const kind = pick(r.requirement_type,['required','preferred','alternative','unspecified'],'requirement type');
    const alternative_group = kind === 'alternative' ? identifier(r.alternative_group,'alternative group') : '';
    if (kind !== 'alternative' && r.alternative_group) return fail('Alternative groups apply only to alternative requirements.');
    const confidence = pick(r.confidence,['high','medium','low'],'confidence');
    const mention: ResearchSkill = {skill_id:skill?.id??null,original,kind,alternative_group,evidence:txt(r.evidence,'skill evidence',500),confidence};
    const key = JSON.stringify([r.job_id,mention.skill_id??original.toLowerCase(),kind,alternative_group]);
    if (identities.has(key)) return fail('Duplicate skill mapping for '+r.job_id+'.');
    identities.add(key); posting.skills.push(mention);
    if (!skill) unmappedMentions++;
    if (confidence === 'low') lowConfidenceMentions++;
  }
  for (const posting of postings) {
    const groups = new Map<string, Set<string>>();
    for (const skill of posting.skills.filter(s=>s.kind==='alternative')) {
      if (!groups.has(skill.alternative_group)) groups.set(skill.alternative_group,new Set());
      groups.get(skill.alternative_group)!.add(skill.skill_id??skill.original.toLowerCase());
    }
    if ([...groups.values()].some(group=>group.size<2)) return fail('Alternative group needs at least two distinct options for '+posting.id+'.');
  }
  for (const r of rows(files.requirements,'job_requirements.csv',['job_id','requirement_type','text','evidence'],10000)) {
    const posting = postingById.get(r.job_id);
    if (!posting || posting.requirements.length >= 20) return fail('Unknown job or too many requirements for '+r.job_id+'.');
    posting.requirements.push({kind:pick(r.requirement_type,['responsibility','qualification','eligibility','other'],'requirement type'),text:txt(r.text,'requirement',500),evidence:txt(r.evidence,'requirement evidence',500)});
  }
  const report = txt(files.report,'research_report.md',16000,20);
  employers.sort((a,b)=>a.id.localeCompare(b.id));sources.sort((a,b)=>a.id.localeCompare(b.id));postings.sort((a,b)=>a.id.localeCompare(b.id));
  for(const posting of postings){
    posting.skills.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
    posting.requirements.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  }
  const bundle = {manifest,employers,sources,postings,report};
  if (Buffer.byteLength(JSON.stringify(bundle)) > 4_000_000) return fail('Normalized research import exceeds 4 MB.');
  const fingerprint = createHash('sha256').update(JSON.stringify(bundle)).digest('hex');
  const duplicateKeys = postings.map(p=>[p.employer_id,p.title.toLowerCase().replace(/\s+/g,' '),p.region,p.location.toLowerCase(),p.posted_at].join('|'));
  const preview = {fingerprint,stage:manifest.stage,role:manifest.role,records:postings.length,employers:employers.length,sources:sources.length,
    missingDates:postings.filter(p=>!p.posted_at).length,unmappedMentions,lowConfidenceMentions,possibleDuplicates:postings.length-new Set(duplicateKeys).size};
  return {bundle,preview};
}
