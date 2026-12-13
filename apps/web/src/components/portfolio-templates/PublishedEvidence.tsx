import type { ShowcaseClaim } from '@hailmary/types/src/evidenceShowcase';
export function PublishedEvidence({evidence=[]}:{evidence?:ShowcaseClaim[]}) {
  if(!evidence.length)return null;
  return <section className="mt-10 space-y-4 break-words" aria-label="Reviewed evidence"><h2 className="text-lg font-semibold">Reviewed evidence</h2><p className="text-sm opacity-80">Selected, current learning and project evidence; not a degree, certification or employment guarantee.</p><ul className="space-y-3">{evidence.map((claim,index)=><li className="border-t pt-3" key={index}><h3 className="font-semibold">{claim.title}</h3><p className="text-sm">{claim.detail}</p><p className="text-xs opacity-80">{claim.version} · {claim.kind==='competency'?'Human rubric and delayed independent transfer':'Human project review'}</p></li>)}</ul></section>;
}
