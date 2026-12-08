// Production authoring gate. This validates structure/alignment, not human approval.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..');
const original=JSON.parse(fs.readFileSync(path.join(root,'curriculum/independent-engineer/preservation-manifest.json'),'utf8'));
const sql=fs.readFileSync(path.join(root,'database/migrations/016_connected_learning.sql'),'utf8');
for(const filename of ['foundation-content','sql-programme']){
 const p=JSON.parse(fs.readFileSync(path.join(root,`apps/api/src/learning/${filename}.json`),'utf8'));
 const line=sql.split('\n').find(l=>l.startsWith(`INSERT INTO public.learning_programme_versions(programme_id,version,manifest) VALUES ('${p.id}','${p.version}',`));
 assert(line,'Migration seed missing');
 assert(line.includes("'"+JSON.stringify(p).replaceAll("'","''")+"'::jsonb)"),'Migration seed differs from authoring snapshot');
 const ids=new Set(p.lessons.map(l=>l.id)),tasks=new Set(p.tasks.map(t=>t.id)),objectives=new Set(p.objectives.map(o=>o.id)),rubrics=new Set(p.rubrics.map(r=>r.id));
 assert.equal(tasks.size,p.tasks.length);assert.equal(ids.size,p.lessons.length);
 for(const l of p.lessons){assert(l.teach.length>=3);assert(l.example.answer&&l.example.trace.length&&l.example.mistakes&&l.example.tradeoff&&l.guided.reference);assert(l.objectiveIds.every(id=>objectives.has(id)));assert(l.taskIds.every(id=>tasks.has(id)));}
 for(const t of p.tasks){assert(t.reference&&t.hints.length&&rubrics.has(t.rubricId));assert(ids.has(t.lessonId));assert(t.preparation.every(id=>ids.has(id)));assert(t.objectiveIds.every(id=>objectives.has(id)));}
 for(const o of p.objectives)assert(o.taskIds.every(id=>tasks.has(id)));
 for(const s of p.placements){assert(['lesson','external-resource','practice','review','project'].includes(s.kind));assert(['required','optional','remedial'].includes(s.requirement));assert(s.why&&s.objectiveIds.every(id=>objectives.has(id)));if(s.kind==='lesson')assert(ids.has(s.targetId));else if(s.kind==='external-resource')assert(/^[0-9a-f-]{36}$/i.test(s.targetId));else assert(tasks.has(s.targetId));}
 if(p.id==='independent-engineer'){
  assert.equal(p.lessons.length,8);for(const l of original.lessons.slice(0,7))for(let i=0;i<l.taskIds.length;i++){const t=p.tasks.find(t=>t.id===l.taskIds[i]);assert(t);assert.equal(t.problem,l.sourceRecord.tasks[i][1]);}
  assert.match(p.reviewStatus,/human editorial approval/i);console.log(`Foundation slice: ${p.lessons.length} lessons, ${p.tasks.length} tasks; original Days 1–7 identities and problems retained. Human review still required.`);
 }
}
console.log('Teaching structure, version seeds, objectives, rubrics and placements passed.');
