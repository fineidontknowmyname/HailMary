import type { ProgrammeDefinition, ProgrammeState } from '@hailmary/types/src/programmes';

export function offlineLessonAllowed(p:ProgrammeDefinition,lessonId:string){
  const l=p.lessons.find(l=>l.id===lessonId);
  return Boolean(l&&(l.authoringStatus==='expanded-draft'||['sql-foundation','career-practice'].includes(p.id)||l.id.startsWith('sql-foundation@'))&&l.authoringStatus!=='source-adapted');
}
export function offlineStudyPack(p:ProgrammeDefinition,lessonId:string,drafts:ProgrammeState['drafts']={}){
  const lesson=p.lessons.find(l=>l.id===lessonId);if(!lesson||!offlineLessonAllowed(p,lessonId))throw Error('This lesson is not in the declared offline teaching scope.');
  const tasks=p.tasks.filter(t=>t.lessonId===lessonId&&t.policy==='practice'&&!t.transferFor).map(t=>({id:t.id,title:t.title,problem:t.problem,format:t.format,criteria:p.rubrics.find(r=>r.id===t.rubricId)?.criteria??[]}));
  return {format:'hailmary-offline-study/1',programmeId:p.id,version:p.version,lessonId,lesson:{title:lesson.title,prerequisites:lesson.prerequisites,teach:lesson.teach,example:{problem:lesson.example.problem,answer:lesson.example.answer,trace:lesson.example.trace,verify:lesson.example.verify}},tasks,
    drafts:Object.fromEntries(tasks.filter(t=>drafts[t.id]).map(t=>[t.id,{answer:drafts[t.id].answer,reasoning:drafts[t.id].reasoning,verification:drafts[t.id].verification??''}])),
    limits:'Personal offline study/practice only. Controlled tasks, task references, hints, guided solutions, provider content and grades are excluded. Offline text requires a fresh online import preview; it never restores attempts or competency.'};
}
export function offlineStudyHtml(pack:ReturnType<typeof offlineStudyPack>){
  // JSON is data, never interpolated as executable markup or user HTML.
  const json=JSON.stringify(pack).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; img-src 'none'; base-uri 'none'; form-action 'none'"><title>Offline study — HailMary</title><style>body{font:17px/1.65 system-ui;max-width:850px;margin:auto;padding:24px;color:#202020;background:#faf9f5}textarea{display:block;width:100%;min-height:100px;box-sizing:border-box}pre{white-space:pre-wrap}button{padding:12px;margin:16px 0}section{border-top:1px solid #bbb;padding:20px 0}</style><h1>Offline study and practice</h1><p id="limits"></p><main id="content"></main><button id="save">Download my ungraded draft file</button><p>Keep the HTML and draft files private if they contain your work. This page sends no network requests and does not save to your HailMary account. Export before closing it.</p><script id="pack" type="application/json">${json}</script><script>
const pack=JSON.parse(document.getElementById('pack').textContent),main=document.getElementById('content');document.getElementById('limits').textContent=pack.limits;
function text(tag,value,parent=main){const e=document.createElement(tag);e.textContent=value;parent.append(e);return e;}
text('h2',pack.lesson.title);text('p',pack.lesson.prerequisites);for(const p of pack.lesson.teach)text('p',p);text('h3','Worked example');for(const key of ['problem','answer','verify'])text('pre',pack.lesson.example[key]);for(const step of pack.lesson.example.trace)text('p',step);
const editors=[];for(const task of pack.tasks){const section=document.createElement('section');main.append(section);text('h3',task.title,section);text('p',task.problem,section);for(const criterion of task.criteria)text('p',criterion,section);const row={id:task.id};for(const key of ['answer','reasoning','verification']){const label=text('label',key,section),input=document.createElement('textarea');input.maxLength=key==='answer'?12000:6000;input.value=pack.drafts[task.id]?.[key]??'';label.append(input);row[key]=input;}editors.push(row);}
document.getElementById('save').onclick=()=>{const drafts={};for(const row of editors)drafts[row.id]={answer:row.answer.value,reasoning:row.reasoning.value,verification:row.verification.value};const data={format:'hailmary-offline-drafts/1',programmeId:pack.programmeId,version:pack.version,lessonId:pack.lessonId,drafts,policy:'practice-unassessed'};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='hailmary-offline-drafts.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
</script></html>`;
}
