// Structural backlog/schema verification. Never changes a release status or supplies human acceptance.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),root=path.resolve(__dirname,'../..');
const spec=require('../../packages/types/specializations.json'),catalogue=require('../../packages/types/course-catalogue.json');
assert.deepEqual(spec.courses.map(c=>c.id),['java-full-stack','mern-full-stack','data-analysis','data-science','machine-learning','deep-learning','genai','devops','security']);
assert.equal(new Set(spec.courses.map(c=>c.id)).size,9);assert.equal(new Set(spec.gates.map(g=>g.id)).size,10);assert.equal(spec.demand.minimumCount,5);assert.equal(spec.demand.windowDays,90);
for(const c of spec.courses){assert(c.prerequisites.length&&c.shared.length&&c.outcome);const found=catalogue.filter(x=>x.id===c.id);assert.equal(found.length,1);assert.equal(found[0].status,'planned');}
const sql=fs.readFileSync(path.join(root,'database/migrations/027_specialization_release_planning.sql'),'utf8').replaceAll('\r\n','\n'),schema=fs.readFileSync(path.join(root,'database/schema.sql'),'utf8').replaceAll('\r\n','\n');assert(schema.includes(sql),'Fresh schema must contain exact migration');assert(!/INSERT INTO public.learning_(?:programme_versions|course_assets|enrollments)/.test(sql),'Planning cannot seed a course release or enrollment');
console.log('Nine planned specializations, distinct ML/DL tracks, ten release gates and private planning schema validate. No course launch is asserted.');
