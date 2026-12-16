#!/usr/bin/env node
// Read-only deployment gate: inspect metadata, never apply migrations or read learner rows.
import pg from 'pg';
import dotenv from 'dotenv';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export async function checkSchema(client) {
  const failures = [];
  const required = {
    library: { resources: ['id', 'status', 'type', 'depth', 'submitted_by', 'file_url', 'file_path', 'content_type'], resource_link_reports: ['resource_id', 'reporter_id'] },
    paths: { user_paths: ['id', 'user_id', 'path_order', 'revision'] },
    progress: { user_progress: ['resource_id', 'completed_at', 'evidence_type', 'evidence_id'], assessment_attempts: ['id'], assessment_secrets: ['attempt_id'] },
    sessions: { study_sessions: ['id', 'request_id', 'last_heartbeat_at', 'elapsed_seconds'] },
    studio: { learning_workspaces: ['user_id', 'state', 'revision'] },
    programmes: { learning_programme_versions: ['programme_id','version','manifest'], learning_enrollments: ['id','user_id','programme_id','version','state','revision'], learning_attempt_records: ['sequence','enrollment_id','user_id','body'], learning_activity_records: ['enrollment_id','user_id','kind','occurred_at'], learning_task_reports: ['content_version','shared_attempt_id'], learning_action_receipts: ['request_id','fingerprint','response'] },
    courseBuilder: { learning_review_staff:['user_id','can_author','can_review','active'],learning_course_assets:['kind','status','revision','payload','reviewer_id','reviewed_at'],learning_asset_health:['asset_id','status','checked_at'],learning_course_plans:['user_id','config','preview','revision','enrollment_id'],learning_course_proposals:['user_id','request_id','fingerprint','manifest','applied'],learning_review_audit:['actor_id','asset_id','action'],learning_task_reports:['triage_status','reviewer_note'] },
    attemptReview: {learning_review_requests:['user_id','attempt_id','enrollment_id','revision','status'],learning_review_decisions:['user_id','request_id','reviewer_id','body','rubric_version']},
    specializations: {learning_specialization_plans:['course_id','revision','state','updated_by'],learning_specialization_history:['course_id','revision','actor_id','state'],learning_specialization_receipts:['actor_id','request_id','fingerprint','response']},
    career: {learning_career_workspaces:['user_id','revision','state'],learning_career_receipts:['user_id','request_id','fingerprint','response']},
    careerIntelligence: {career_resume_versions:['user_id','fingerprint','input','analysis'],career_opportunity_sources:['adapter','board','enabled','reviewed_at','checked_at','attempted_at'],career_opportunities:['source_id','external_id','url','skill_ids','checked_at','first_seen_at','technical_relevance','open','suppressed_at','vtu_registered'],career_opportunity_sync_history:['source_id','attempted_at','status','listing_count'],career_opportunity_reports:['user_id','url','kind','status','reviewed_by']},
    careerResearch: {career_research_datasets:['role','stage','status','validation_id','fingerprint','record_count','manifest','preview','review_metrics'],career_research_employers:['dataset_id','id','name'],career_research_sources:['dataset_id','id','url','permission_evidence','verified_at'],career_research_postings:['dataset_id','id','employer_id','source_id','posted_at','collected_at','skills','requirements'],career_research_reviews:['dataset_id','actor_id','action','note','metrics','reviewed_at']},
    careerLearning: {career_learning_routes:['id','user_id','fingerprint','snapshot','status','created_at']},
    pilot: {learning_pilot_consents:['user_id','protocol','consent_at','withdrawn_at','share'],learning_pilot_observations:['user_id','consent_id','origin','eligible_delayed','shared'],learning_pilot_reviews:['observation_id','user_id','reviewer_id','observed','rubric'],learning_pilot_receipts:['user_id','request_id','fingerprint','response']},
    connections: {learning_project_links:['project_id','user_id','enrollment_id','source','state','revision','shared_revision'],learning_project_history:['project_id','user_id','revision','state'],learning_project_reviews:['project_id','user_id','revision','reviewer_id','verdict'],learning_remediations:['user_id','assessment_id','practice_task','fresh_task','enrollment_id'],learning_connection_receipts:['user_id','request_id','fingerprint','response']},
    visits: {learning_visit_checkpoints:['user_id','snapshot'],learning_visit_receipts:['user_id','request_id','response']},
    showcase: {learning_showcase_selections:['user_id','claim_key','target']},
    planner: {learning_planners:['user_id','revision','state'],learning_planner_receipts:['user_id','request_id','fingerprint','response']},
    recordImport: {learning_record_imports:['user_id','enrollment_id','request_id','raw']},
    publication: {
      public_profiles: ['username'], public_projects: ['id'],
      portfolio_workspaces: ['user_id', 'revision', 'draft'],
      portfolio_write_receipts: ['user_id', 'request_id', 'command'],
      portfolio_photo_assets: ['id', 'user_id', 'request_id', 'input_digest', 'width', 'height', 'ready', 'revoked_at'],
      portfolio_handles: ['handle_key', 'user_id', 'retired'],
      portfolio_publications: ['user_id', 'handle', 'page', 'published_draft', 'published_at'],
    },
  };
  await client.query('BEGIN READ ONLY');
  try {
    const { rows } = await client.query("SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public'");
    const columns = new Set(rows.map(r => `${r.table_name}.${r.column_name}`));
    for (const [feature, tables] of Object.entries(required)) for (const [table, names] of Object.entries(tables)) {
      for (const name of names) if (!columns.has(`${table}.${name}`)) failures.push(`${feature}: missing ${table}.${name}`);
    }
    const ledger = await client.query("SELECT relrowsecurity FROM pg_class WHERE oid=to_regclass('public.schema_migrations')");
    if (!ledger.rowCount) failures.push('deployment: migration ledger missing');
    else {
      if (!ledger.rows[0].relrowsecurity) failures.push('deployment: migration ledger RLS disabled');
      const grants = await client.query("SELECT has_table_privilege('anon','public.schema_migrations','SELECT,INSERT,UPDATE,DELETE') OR has_table_privilege('authenticated','public.schema_migrations','SELECT,INSERT,UPDATE,DELETE') AS exposed");
      if (grants.rows[0].exposed) failures.push('deployment: migration ledger exposed to browser roles');
      const applied = new Set((await client.query('SELECT version FROM public.schema_migrations')).rows.map(r => r.version));
      for (const file of readdirSync(new URL('./migrations/', import.meta.url)).filter(f => f.endsWith('.sql'))) if (!applied.has(file)) failures.push(`deployment: pending ${file}`);
    }
    const rpc = await client.query("SELECT to_regprocedure('public.set_resource_completion(uuid,uuid,boolean)') AS completion,to_regprocedure('public.save_learning_workspace(uuid,bigint,jsonb)') AS workspace");
    if (!rpc.rows[0].completion) failures.push('progress: completion function missing');
    if (!rpc.rows[0].workspace) failures.push('studio: workspace function missing');
    for (const [feature, signature] of [['progress', rpc.rows[0].completion], ['studio', rpc.rows[0].workspace]]) {
      if (!signature) continue;
      const permissions = await client.query("SELECT has_function_privilege('anon',$1,'EXECUTE') OR has_function_privilege('authenticated',$1,'EXECUTE') AS exposed, has_function_privilege('service_role',$1,'EXECUTE') AS service", [signature]);
      if (permissions.rows[0].exposed || !permissions.rows[0].service) failures.push(`${feature}: RPC execution grants need correction`);
    }
    for (const table of ['user_paths', 'user_progress', 'learning_workspaces','learning_programme_versions','learning_enrollments','learning_attempt_records','learning_activity_records','learning_task_reports','learning_action_receipts','learning_review_staff','learning_course_assets','learning_asset_health','learning_course_plans','learning_course_proposals','learning_review_audit','learning_review_requests','learning_review_decisions','learning_record_imports','learning_showcase_selections','learning_planners','learning_planner_receipts','learning_visit_checkpoints','learning_visit_receipts','learning_project_links','learning_project_history','learning_project_reviews','learning_remediations','learning_connection_receipts','learning_pilot_consents','learning_pilot_observations','learning_pilot_reviews','learning_pilot_receipts','learning_career_workspaces','learning_career_receipts','learning_specialization_plans','learning_specialization_history','learning_specialization_receipts','learning_community_moderators','learning_community_rooms','learning_community_members','learning_community_notes','learning_community_reports','learning_community_receipts']) {
      const result = await client.query('SELECT relrowsecurity FROM pg_class WHERE oid=to_regclass($1)', [`public.${table}`]);
      if (result.rowCount && !result.rows[0].relrowsecurity) failures.push(`privacy: ${table} RLS disabled`);
    }
    if (columns.has('learning_showcase_selections.user_id')) {
      const grants = await client.query("SELECT has_table_privilege('anon','public.learning_showcase_selections','SELECT,INSERT,UPDATE,DELETE') OR has_table_privilege('authenticated','public.learning_showcase_selections','SELECT,INSERT,UPDATE,DELETE') AS exposed, has_table_privilege('service_role','public.learning_showcase_selections','SELECT') AS service");
      if (grants.rows[0].exposed || !grants.rows[0].service) failures.push('showcase: selection table must remain service-only');
    }
    for (const table of ['user_profiles','hailmary_projects']) {
      if (!columns.has(table+'.user_id')) continue;
      const grants=await client.query("SELECT has_table_privilege('anon',$1,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') OR has_table_privilege('authenticated',$1,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') AS exposed, has_table_privilege('service_role',$1,'SELECT,INSERT,UPDATE,DELETE') AS service",['public.'+table]);
      if(grants.rows[0].exposed||!grants.rows[0].service)failures.push('privacy: '+table+' writes must use the validated API');
    }
    for (const index of ['learning_enrollments_active_owner_updated','learning_project_reviews_owner_current','hailmary_projects_owner_public_created','learning_showcase_owner_target']) {
      const result=await client.query("SELECT i.indisvalid FROM pg_index i WHERE i.indexrelid=to_regclass($1)",['public.'+index]);
      if(!result.rows[0]?.indisvalid)failures.push('performance: missing or invalid '+index);
    }
    const trigger = await client.query("SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('public.user_paths') AND tgname='user_paths_revision' AND tgenabled='O' AND NOT tgisinternal");
    if (!trigger.rowCount) failures.push('paths: revision trigger missing or disabled');
    for (const signature of ['public.specialization_demand(uuid)','public.specialization_plan_save(uuid,text,bigint,uuid,text,jsonb)','public.save_learning_career(uuid,bigint,uuid,text,jsonb)','public.enroll_learning_programme(uuid,text,text,jsonb)','public.save_programme_action(uuid,uuid,bigint,uuid,text,jsonb,text,text,jsonb,jsonb,jsonb,boolean)','public.learning_timeline(uuid,timestamp with time zone,text,integer)','public.transition_course_asset(uuid,uuid,integer,text,jsonb,text,boolean)','public.apply_course_proposal(uuid,uuid,boolean)','public.learning_attempt_review(uuid,uuid,text,jsonb)','public.learning_pilot_action(uuid,uuid,text,text,jsonb)','public.learning_connection_action(uuid,uuid,text,text,jsonb)','public.record_learning_visit(uuid,uuid,jsonb)','public.save_learning_planner(uuid,bigint,uuid,text,jsonb)','public.export_learning_programme(uuid,uuid)','public.apply_learning_record_import(uuid,uuid,bigint,uuid,text,jsonb,jsonb,uuid,jsonb)']) {
      const result=await client.query('SELECT to_regprocedure($1) AS rpc',[signature]);
      if (!result.rows[0].rpc) { failures.push(`programmes: missing ${signature}`); continue; }
      const grants=await client.query("SELECT has_function_privilege('anon',$1,'EXECUTE') OR has_function_privilege('authenticated',$1,'EXECUTE') AS exposed,has_function_privilege('service_role',$1,'EXECUTE') AS service",[signature]);
      if (grants.rows[0].exposed || !grants.rows[0].service) failures.push('programmes: RPC execution grants need correction');
    }
    const timeline = await client.query("SELECT to_regprocedure('public.learning_timeline_filtered(uuid,timestamp with time zone,text,integer,text,uuid)') AS rpc");
    if(!timeline.rows[0].rpc)failures.push('programmes: filtered timeline RPC missing');
    else {
      const grants=await client.query("SELECT has_function_privilege('anon',$1,'EXECUTE') OR has_function_privilege('authenticated',$1,'EXECUTE') AS exposed,has_function_privilege('service_role',$1,'EXECUTE') AS service",[timeline.rows[0].rpc]);
      if(grants.rows[0].exposed||!grants.rows[0].service)failures.push('programmes: filtered timeline RPC execution grants need correction');
    }
    if(columns.has('learning_course_proposals.manifest')){
      const result=await client.query("SELECT has_column_privilege('authenticated','public.learning_course_proposals','manifest','SELECT') OR has_column_privilege('anon','public.learning_course_proposals','manifest','SELECT') AS exposed");
      if(result.rows[0].exposed)failures.push('courseBuilder: private grading manifest exposed through proposal column grants');
    }
    const careerTables={...required.careerIntelligence,...required.careerResearch,...required.careerLearning};
    for (const table of Object.keys(careerTables)) {
      if (!columns.has(table + '.' + careerTables[table][0])) continue;
      const result=await client.query("SELECT relrowsecurity, has_table_privilege('anon',$1,'SELECT,INSERT,UPDATE,DELETE') OR has_table_privilege('authenticated',$1,'SELECT,INSERT,UPDATE,DELETE') AS exposed FROM pg_class WHERE oid=to_regclass($1)",['public.'+table]);
      if (!result.rows[0]?.relrowsecurity || result.rows[0]?.exposed) failures.push('career intelligence: storage permissions need correction for '+table);
    }
    for (const signature of ['public.save_career_resume(uuid,text,jsonb,jsonb)','public.sync_career_opportunities(uuid,timestamp with time zone,jsonb)','public.import_career_research(uuid,text,jsonb,jsonb)','public.review_career_research(uuid,uuid,text,text,jsonb)','public.save_career_learning_route(uuid,uuid,text,jsonb)','public.set_career_learning_route_status(uuid,uuid,text)']) {
      const result=await client.query('SELECT to_regprocedure($1) AS rpc',[signature]);
      if (!result.rows[0].rpc) { failures.push('career intelligence: missing '+signature); continue; }
      const grants=await client.query("SELECT has_function_privilege('anon',$1,'EXECUTE') OR has_function_privilege('authenticated',$1,'EXECUTE') AS exposed,has_function_privilege('service_role',$1,'EXECUTE') AS service",[signature]);
      if (grants.rows[0].exposed || !grants.rows[0].service) failures.push('career intelligence: RPC grants need correction for '+signature);
    }
    const courseCore=await client.query("SELECT to_regprocedure('public.apply_course_proposal_core(uuid,uuid,boolean)') AS rpc");
    if(!courseCore.rows[0].rpc)failures.push('career learning: missing internal course application');
    else {
      const grants=await client.query("SELECT has_function_privilege('anon',$1,'EXECUTE') OR has_function_privilege('authenticated',$1,'EXECUTE') OR has_function_privilege('service_role',$1,'EXECUTE') AS exposed",[courseCore.rows[0].rpc]);
      if(grants.rows[0].exposed)failures.push('career learning: internal course application is directly executable');
    }
    for (const signature of ['public.community_available()','public.community_snapshot(uuid,uuid,bigint,jsonb,text)','public.community_action(uuid,uuid,text,text,jsonb)','public.community_view(uuid)','public.community_queue(uuid)','public.community_retention()']) {
      const result=await client.query('SELECT to_regprocedure($1) AS rpc',[signature]);
      if (!result.rows[0].rpc) continue;
      const grants=await client.query("SELECT has_function_privilege('anon',$1,'EXECUTE') OR has_function_privilege('authenticated',$1,'EXECUTE') OR has_function_privilege('service_role',$1,'EXECUTE') AS exposed",[signature]);
      if(grants.rows[0].exposed)failures.push(`retired community: ${signature} remains executable`);
    }
    if(columns.has('learning_community_rooms.owner_id')){
      const grants=await client.query("SELECT has_table_privilege('anon','public.learning_community_rooms','SELECT,INSERT,UPDATE,DELETE') OR has_table_privilege('authenticated','public.learning_community_rooms','SELECT,INSERT,UPDATE,DELETE') OR has_table_privilege('service_role','public.learning_community_rooms','SELECT,INSERT,UPDATE,DELETE') AS exposed");
      if(grants.rows[0].exposed)failures.push('retired community: storage remains accessible');
    }
    return failures;
  } finally { await client.query('ROLLBACK'); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
  dotenv.config({ path: fileURLToPath(new URL('../apps/api/.env', import.meta.url)), quiet: true });
  if (!process.env.DATABASE_URL) { console.error('DATABASE_URL is required for the read-only schema check.'); process.exitCode = 1; }
  else {
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000, statement_timeout: 10000 });
    try {
      await client.connect();
      const failures = await checkSchema(client);
      if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; }
      else console.log('Required learning schema capabilities and migration ledger checks passed.');
    } catch (error) { console.error(`Schema check could not complete (${error.code || 'connection/check error'}).`); process.exitCode = 1; }
    finally { await client.end(); }
  }
}
