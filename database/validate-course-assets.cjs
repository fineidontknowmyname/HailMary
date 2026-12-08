// Structural release gate, not human content approval or a live provider check.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),seed=JSON.parse(fs.readFileSync(path.join(root,'apps/api/src/learning/course-candidates.json'),'utf8'));
const migration=fs.readFileSync(path.join(root,'database/migrations/017_reviewed_course_builder.sql'),'utf8');
const modules=new Set(seed.modules.map(a=>a.id)),sections=new Set(seed.sections.map(a=>a.id));
for(const a of [...seed.sections,...seed.modules,...seed.programmes]){
 assert(/^[0-9a-f-]{36}$/.test(a.id));assert(!('status' in a),'Seeds must not pre-approve/publish content');
 const prefix=`INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('${a.id}','${a.kind}','`;
 const line=migration.split('\n').find(line=>line.startsWith(prefix))?.trimEnd();assert(line,'Missing asset seed');assert.deepEqual(JSON.parse(line.slice(prefix.length,-"'::jsonb);".length).replaceAll("''","'")),a.payload,'Seed drift');
 if(a.kind==='module'){
  const m=a.payload,p=JSON.parse(fs.readFileSync(path.join(root,`apps/api/src/learning/${m.sourceProgrammeId==='independent-engineer'?'foundation-content':'sql-programme'}.json`),'utf8'));
  assert.equal(p.version,m.sourceVersion);assert(m.lessonIds.every(id=>p.lessons.some(l=>l.id===id)));assert(m.taskIds.every(id=>p.tasks.some(t=>t.id===id)));assert(m.objectiveIds.every(id=>p.objectives.some(o=>o.id===id)));assert(m.prerequisiteModules.every(id=>modules.has(id)));assert(m.requiredSections.every(id=>sections.has(id)));
  for(const key of ['setup','instruction','practice','retries','assessment','project','revision'])assert(m.effort[key].length===2&&m.effort[key][1]>=m.effort[key][0]);
 }else if(a.kind==='section'){
  const s=a.payload;assert.equal(s.license,'link-only');assert.equal(new URL(s.url).protocol,'https:');assert(s.researchedAt&&s.provenance);assert.deepEqual(Object.keys(s.costs).sort(),['credential','exam','lab','learning']);
  for(const cost of Object.values(s.costs))assert(['free','paid','unknown','not-applicable'].includes(cost.status)&&cost.detail);
  if(s.taskIds.length)assert(s.studyHours?.length===2&&s.objectiveIds.length);
 }
}
assert(!migration.includes('INSERT INTO public.learning_review_staff'),'Never auto-provision reviewer roles');
console.log(`${seed.modules.length} module drafts, ${seed.sections.length} provider candidates and ${seed.programmes.length} programme review drafts validated. Human approval remains required.`);
const transfer=JSON.parse(fs.readFileSync(path.join(root,'apps/api/src/learning/sql-transfer-programme.json'),'utf8'));
const reviewMigration=fs.readFileSync(path.join(root,'database/migrations/018_learning_attempt_review.sql'),'utf8');
const sourcePrefix=`INSERT INTO public.learning_programme_versions(programme_id,version,manifest) VALUES ('${transfer.id}','${transfer.version}','`;
const sourceLine=reviewMigration.split('\n').find(line=>line.startsWith(sourcePrefix))?.trimEnd();
assert(sourceLine,'Missing transfer source seed');assert.deepEqual(JSON.parse(sourceLine.slice(sourcePrefix.length,-"'::jsonb);".length).replaceAll("''","'")),transfer,'Transfer source seed drift');
const original=JSON.parse(fs.readFileSync(path.join(root,'apps/api/src/learning/sql-programme.json'),'utf8'));
assert.equal(transfer.supersedes,original.version);assert.equal(transfer.change,'substantial');
for(const task of original.tasks){const kept=transfer.tasks.find(t=>t.id===task.id);assert(kept&&kept.problem===task.problem&&kept.reference===task.reference,'Original SQL task changed unexpectedly');}
assert.equal(transfer.tasks.filter(t=>t.transferFor).length,4);
for(const task of transfer.tasks){assert(task.preparation.every(id=>transfer.lessons.some(l=>l.id===id)));assert(transfer.rubrics.some(r=>r.id===task.rubricId));if(task.transferFor){const prior=transfer.tasks.find(t=>t.id===task.transferFor);assert(prior&&!prior.transferFor&&task.id!==prior.id&&task.problem!==prior.problem);assert.equal(task.policy,'controlled');assert(task.objectiveIds.every(id=>prior.objectiveIds.includes(id)));assert(task.attemptRequirements.verification);}}
console.log('Four authored SQL near-transfer tasks and their draft snapshot seed validated; human review remains required.');
