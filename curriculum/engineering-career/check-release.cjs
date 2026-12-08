// Read-only evidence-completeness check, never a publication or deployment action.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),contract=require('./release-contract.json'),{readiness:foundationReadiness}=require('../release/check-readiness.cjs');
function docsFile(name){const target=path.resolve(root,name),docs=path.resolve(root,'docs')+path.sep;if(!target.startsWith(docs)||fs.existsSync(target)&&!fs.realpathSync(target).startsWith(docs))throw Error('Evidence must remain under docs/.');return target;}
function check(evidence,now=Date.now()){
 const source=fs.readFileSync(path.join(root,'apps/api/src/learning/engineering-career-sources.json'),'utf8'),sourceSha256=crypto.createHash('sha256').update(source).digest('hex'),blockers=[];
 if(evidence.sourceSha256!==sourceSha256)blockers.push('Evidence must match the exact specialization and role-source hash.');
 for(const gate of contract.required){const r=evidence.checks?.[gate.id],age=now-Date.parse(r?.performedAt);let valid=r?.status==='passed'&&typeof r?.reviewer==='string'&&r.reviewer.trim()&&Number.isFinite(age)&&age>=0&&age<=90*86400000&&typeof r.artifact==='string';if(valid){try{const file=docsFile(r.artifact);valid=fs.existsSync(file)&&fs.statSync(file).isFile()&&fs.statSync(file).size>0;}catch{valid=false;}}if(!valid)blockers.push(gate.id+': current attributed human evidence required.');}
 const foundationSource=fs.readFileSync(path.join(root,'apps/api/src/learning/foundation-complete.json'),'utf8'),foundationFile=docsFile('docs/phase8/release-evidence.json'),foundation=foundationReadiness(foundationSource,fs.existsSync(foundationFile)?JSON.parse(fs.readFileSync(foundationFile,'utf8')):{},now);
 if(!foundation.ready)blockers.push('Phase 8 prerequisite release remains blocked.');
 if(evidence.criticalIssues!==0)blockers.push('A reviewed count of zero unresolved critical issues is required.');
 return {contract:contract.version,ready:blockers.length===0,checkedAt:new Date(now).toISOString(),sourceSha256,blockers,discoveryEnabled:false,limitations:'Checks artifact existence and attribution, not the truth of observations or learning gains. Does not publish content or enable discovery.'};
}
module.exports={check};
if(require.main===module){try{const i=process.argv.indexOf('--evidence'),file=docsFile(i<0?'docs/phase9-10/release-evidence.json':process.argv[i+1]),r=check(fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{}),target=docsFile('docs/phase9-10/readiness-report.json');fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,JSON.stringify(r,null,2)+'\n');console.log(JSON.stringify(r,null,2));process.exitCode=r.ready?0:1;}catch(e){console.error(e.message);process.exitCode=1;}}
