CREATE TABLE public.learning_review_staff (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE, can_author boolean NOT NULL DEFAULT false,
 can_review boolean NOT NULL DEFAULT false, active boolean NOT NULL DEFAULT true
);
CREATE TABLE public.learning_course_assets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), kind text NOT NULL CHECK(kind IN ('module','section','programme')),
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','in_review','changes_requested','approved','published','outdated')),
 revision integer NOT NULL DEFAULT 0, payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object' AND octet_length(payload::text)<=524288),
 created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL, reviewer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 reviewed_at timestamptz, review_note text NOT NULL DEFAULT '', parent_id uuid REFERENCES public.learning_course_assets(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.learning_asset_health (
 asset_id uuid PRIMARY KEY REFERENCES public.learning_course_assets(id) ON DELETE CASCADE,
 status text NOT NULL CHECK(status IN ('reachable','unavailable','needs-review')), checked_at timestamptz NOT NULL DEFAULT now(), detail text NOT NULL
);
CREATE TABLE public.learning_review_audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 asset_id uuid REFERENCES public.learning_course_assets(id), action text NOT NULL, note text NOT NULL, occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.learning_course_plans (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, revision integer NOT NULL DEFAULT 0,
 config jsonb NOT NULL, preview jsonb NOT NULL, enrollment_id uuid REFERENCES public.learning_enrollments(id), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,user_id)
);
CREATE TABLE public.learning_course_proposals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 request_id uuid NOT NULL, fingerprint text NOT NULL, plan_id uuid NOT NULL, base_revision integer NOT NULL,
 config jsonb NOT NULL, preview jsonb NOT NULL, manifest jsonb NOT NULL, applied boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,request_id)
);
ALTER TABLE public.learning_task_reports ADD COLUMN triage_status text NOT NULL DEFAULT 'received' CHECK(triage_status IN ('received','investigating','resolved','deferred'));
ALTER TABLE public.learning_task_reports ADD COLUMN reviewer_note text NOT NULL DEFAULT '';
ALTER TABLE public.learning_task_reports ADD COLUMN triaged_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.learning_task_reports ADD COLUMN triaged_at timestamptz;
ALTER TABLE public.resource_link_reports ADD COLUMN reviewer_note text NOT NULL DEFAULT '';
ALTER TABLE public.resource_link_reports ADD COLUMN triaged_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.resource_link_reports ADD COLUMN triaged_at timestamptz;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['learning_review_staff','learning_course_assets','learning_asset_health','learning_review_audit','learning_course_plans','learning_course_proposals'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',t);
  EXECUTE format('GRANT ALL ON public.%I TO service_role',t);
 END LOOP;
 FOREACH t IN ARRAY ARRAY['learning_course_plans','learning_course_proposals'] LOOP
  EXECUTE format('GRANT SELECT ON public.%I TO authenticated',t);
  EXECUTE format('CREATE POLICY owner_read ON public.%I FOR SELECT TO authenticated USING(auth.uid()=user_id)',t);
 END LOOP;
END $$;
-- Owner-readable proposal metadata must never expose unreleased task references.
REVOKE SELECT ON public.learning_course_proposals FROM authenticated;
GRANT SELECT(id,user_id,request_id,fingerprint,plan_id,base_revision,config,preview,applied,created_at) ON public.learning_course_proposals TO authenticated;
GRANT USAGE,SELECT ON SEQUENCE public.learning_review_audit_id_seq TO service_role;

CREATE FUNCTION public.transition_course_asset(p_actor uuid,p_id uuid,p_revision integer,p_action text,p_payload jsonb,p_note text,p_attested boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.learning_course_assets; staff public.learning_review_staff; next_status text;
BEGIN
 SELECT * INTO staff FROM public.learning_review_staff WHERE user_id=p_actor AND active;
 IF NOT FOUND THEN RAISE SQLSTATE 'PT403' USING MESSAGE='Author/reviewer access is required.'; END IF;
 SELECT * INTO a FROM public.learning_course_assets WHERE id=p_id FOR UPDATE;
 IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Asset not found.'; END IF;
 IF p_revision IS NULL OR a.revision<>p_revision THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Asset changed. Reload before reviewing.'; END IF;
 IF p_action IN ('edit','submit') AND NOT staff.can_author THEN RAISE SQLSTATE 'PT403' USING MESSAGE='Author access is required.'; END IF;
 IF p_action IN ('approve','publish','request-changes','outdated') AND NOT staff.can_review THEN RAISE SQLSTATE 'PT403' USING MESSAGE='Reviewer access is required.'; END IF;
 CASE p_action
 WHEN 'edit' THEN
  IF a.status NOT IN ('draft','changes_requested') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Published/reviewed content is immutable. Create a replacement draft.'; END IF;
  UPDATE public.learning_course_assets SET payload=p_payload,status='draft',revision=revision+1,reviewer_id=NULL,reviewed_at=NULL WHERE id=p_id;
 WHEN 'submit' THEN
  IF a.status NOT IN ('draft','changes_requested') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Submit a draft for review.'; END IF;
  UPDATE public.learning_course_assets SET status='in_review',revision=revision+1 WHERE id=p_id;
 WHEN 'approve' THEN
  IF a.status<>'in_review' OR p_attested IS DISTINCT FROM true OR length(trim(p_note))<12 THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Review the actual content, alignment, prerequisites, costs and reuse rights; record an explicit human attestation and review note.'; END IF;
  UPDATE public.learning_course_assets SET status='approved',revision=revision+1,reviewer_id=p_actor,reviewed_at=clock_timestamp(),review_note=p_note WHERE id=p_id;
 WHEN 'publish' THEN
  IF a.status<>'approved' OR a.reviewer_id IS NULL THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Human approval is required before publication.'; END IF;
  IF a.kind='section' THEN
   IF NOT EXISTS(SELECT 1 FROM public.resources WHERE id=(a.payload->>'resourceId')::uuid AND status='approved' AND link=a.payload->>'url') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Approve the linked Library resource separately first.'; END IF;
   IF NOT EXISTS(SELECT 1 FROM public.learning_asset_health WHERE asset_id=p_id AND status='reachable' AND checked_at>now()-interval '30 days') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='A recent successful link check is required; it does not replace coverage review.'; END IF;
  END IF;
  UPDATE public.learning_course_assets SET status='published',revision=revision+1 WHERE id=p_id;
 WHEN 'request-changes' THEN
  IF a.status NOT IN ('in_review','approved') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='This asset is not awaiting review.'; END IF;
  UPDATE public.learning_course_assets SET status='changes_requested',revision=revision+1,review_note=p_note WHERE id=p_id;
 WHEN 'outdated' THEN
  UPDATE public.learning_course_assets SET status='outdated',revision=revision+1,review_note=p_note WHERE id=p_id;
 ELSE RAISE SQLSTATE 'PT400' USING MESSAGE='Unknown review action.';
 END CASE;
 INSERT INTO public.learning_review_audit(actor_id,asset_id,action,note) VALUES(p_actor,p_id,p_action,p_note);
 RETURN (SELECT to_jsonb(r) FROM public.learning_course_assets r WHERE id=p_id);
END $$;

CREATE FUNCTION public.apply_course_proposal(p_user uuid,p_proposal uuid,p_consent boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE proposal public.learning_course_proposals; plan public.learning_course_plans; asset jsonb; a public.learning_course_assets;
 new_enrollment uuid; same_content boolean; new_version text; initial jsonb;
BEGIN
 IF p_consent IS DISTINCT FROM true THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Review and consent to the proposed route before applying.'; END IF;
 SELECT * INTO proposal FROM public.learning_course_proposals WHERE id=p_proposal AND user_id=p_user FOR UPDATE;
 IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Proposal not found.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(proposal.plan_id::text,317));
 SELECT * INTO plan FROM public.learning_course_plans WHERE id=proposal.plan_id AND user_id=p_user FOR UPDATE;
 IF plan.id IS NULL AND EXISTS(SELECT 1 FROM public.learning_course_plans WHERE id=proposal.plan_id) THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Plan not found.'; END IF;
 IF proposal.applied THEN RETURN to_jsonb(plan); END IF;
 IF (plan.id IS NULL AND proposal.base_revision<>-1) OR (plan.id IS NOT NULL AND plan.revision<>proposal.base_revision) THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Plan changed. Preview again; existing work is retained.'; END IF;
 IF jsonb_array_length(proposal.preview->'blockers')>0 THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Resolve the preview blockers before enrolling.'; END IF;
 FOR asset IN SELECT * FROM jsonb_array_elements(proposal.preview->'assetVersions') LOOP
  SELECT * INTO a FROM public.learning_course_assets WHERE id=(asset->>'id')::uuid FOR SHARE;
  IF FOUND AND a.kind='section' AND (asset->>'required')::boolean=false THEN CONTINUE; END IF;
  IF NOT FOUND OR a.status<>'published' OR a.reviewer_id IS NULL OR a.reviewed_at IS NULL OR a.revision<>(asset->>'revision')::integer OR a.reviewed_at<now()-interval '90 days' THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Reviewed content changed or needs review. Preview again.'; END IF;
  IF a.kind='section' AND (asset->>'required')::boolean THEN
   IF NOT EXISTS(SELECT 1 FROM public.learning_asset_health WHERE asset_id=a.id AND status='reachable' AND checked_at>now()-interval '30 days') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Required provider section is unavailable or needs review. Choose a reviewed alternative or pause.'; END IF;
   IF NOT EXISTS(SELECT 1 FROM public.resources WHERE id=(a.payload->>'resourceId')::uuid AND status='approved' AND link=a.payload->>'url') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Required Library resource is no longer available.'; END IF;
  END IF;
 END LOOP;
 same_content=plan.id IS NOT NULL AND plan.config->'moduleIds'=proposal.config->'moduleIds' AND plan.config->'sectionIds'=proposal.config->'sectionIds';
 IF same_content THEN
  new_enrollment=plan.enrollment_id;
  UPDATE public.learning_enrollments SET state=jsonb_set(state,'{goal}',proposal.config->'goal'),revision=revision+1,updated_at=clock_timestamp() WHERE id=new_enrollment AND user_id=p_user;
 ELSE
  new_version='route-'||(proposal.base_revision+2)::text;
  INSERT INTO public.learning_programme_versions(programme_id,version,manifest) VALUES('custom-'||proposal.plan_id::text,new_version,proposal.manifest||jsonb_build_object('id','custom-'||proposal.plan_id::text,'version',new_version));
  initial=jsonb_build_object('consent',true,'goal',proposal.config->>'goal','experience',CASE WHEN proposal.config->>'experience'='upgrader' THEN 'upgrader' ELSE 'beginner' END,'studied','[]'::jsonb,'drafts','{}'::jsonb,'exposure','{}'::jsonb,'resume',NULL,'taskEvidence','{}'::jsonb,'reviews','[]'::jsonb);
  INSERT INTO public.learning_enrollments(user_id,programme_id,version,state) VALUES(p_user,'custom-'||proposal.plan_id::text,new_version,initial) RETURNING id INTO new_enrollment;
 END IF;
 INSERT INTO public.learning_course_plans(id,user_id,revision,config,preview,enrollment_id) VALUES(proposal.plan_id,p_user,proposal.base_revision+1,proposal.config,proposal.preview,new_enrollment)
 ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,config=excluded.config,preview=excluded.preview,enrollment_id=excluded.enrollment_id,updated_at=clock_timestamp();
 UPDATE public.learning_course_proposals SET applied=true WHERE id=p_proposal;
 INSERT INTO public.learning_activity_records(user_id,enrollment_id,kind,subject,detail) VALUES(p_user,new_enrollment,'course plan applied',proposal.plan_id::text,jsonb_build_object('paused',proposal.config->'paused','weeklyHours',proposal.config->'hoursPerWeek','evidence','planning activity only'));
 RETURN (SELECT to_jsonb(r) FROM public.learning_course_plans r WHERE id=proposal.plan_id);
END $$;
REVOKE ALL ON FUNCTION public.transition_course_asset(uuid,uuid,integer,text,jsonb,text,boolean),public.apply_course_proposal(uuid,uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.transition_course_asset(uuid,uuid,integer,text,jsonb,text,boolean),public.apply_course_proposal(uuid,uuid,boolean) TO service_role;
NOTIFY pgrst,'reload schema';

INSERT INTO public.resources(id,title,link,type,depth,status,curation) VALUES ('78334d8d-ba35-5bb3-93e5-a0a36076df2e','Use inner joins — Microsoft Learn','https://learn.microsoft.com/en-us/training/modules/query-multiple-tables-with-joins/3a-inner-joins','course','guided','pending','{"researchProposal":true,"humanReviewRequired":true}'::jsonb) ON CONFLICT(id) DO NOTHING;

INSERT INTO public.resources(id,title,link,type,depth,status,curation) VALUES ('9cbc5efb-f8ac-59ea-a0af-bd146fe942fc','Use outer joins — Microsoft Learn','https://learn.microsoft.com/en-us/training/modules/query-multiple-tables-with-joins/3b-outer-joins','course','guided','pending','{"researchProposal":true,"humanReviewRequired":true}'::jsonb) ON CONFLICT(id) DO NOTHING;

INSERT INTO public.resources(id,title,link,type,depth,status,curation) VALUES ('a191ce95-4cb4-526c-803e-81961c7268ea','IBM SkillsBuild AI learning — discovery candidate','https://skillsbuild.org/learning-catalog','course','guided','pending','{"researchProposal":true,"humanReviewRequired":true}'::jsonb) ON CONFLICT(id) DO NOTHING;

INSERT INTO public.resources(id,title,link,type,depth,status,curation) VALUES ('15dac982-91c1-5ae5-ab10-6140956380f2','AWS Cloud Essentials Learning Plan — discovery candidate','https://aws.amazon.com/training/learn-about/cloud-practitioner/','course','guided','pending','{"researchProposal":true,"humanReviewRequired":true}'::jsonb) ON CONFLICT(id) DO NOTHING;

INSERT INTO public.resources(id,title,link,type,depth,status,curation) VALUES ('cf62af6f-a10d-5bba-ba3e-f7d384c8a9af','Introduction to Generative AI — discovery candidate','https://www.skills.google/course_templates/536','course','guided','pending','{"researchProposal":true,"humanReviewRequired":true}'::jsonb) ON CONFLICT(id) DO NOTHING;
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('0c57e2a1-9fbf-5180-8fd8-3b67ec1c8805','section','{"provider":"Microsoft","title":"Use inner joins — Microsoft Learn","url":"https://learn.microsoft.com/en-us/training/modules/query-multiple-tables-with-joins/3a-inner-joins","resourceId":"78334d8d-ba35-5bb3-93e5-a0a36076df2e","section":"Use inner joins","sourceProgrammeId":"sql-foundation","sourceVersion":"sql-pilot-1.0.0","objectiveIds":["inner.objective"],"taskIds":["match"],"prerequisites":["SELECT and filtering before joins"],"coverage":"Candidate reading for matching rows using a relationship. HailMary aliases, exercise dataset and explanation still need a reviewed application bridge.","gaps":"Proposed mapping only. A human must verify this exact section against the task, preparation and rubric; use a reviewed bridge for any gap.","provenance":"Assistant research proposal from official public pages; not human approval. No provider content was copied into HailMary lessons or AI context.","access":"Provider-hosted reading; account and lab conditions may differ.","restrictions":"Confirm regional, age, language, account and time conditions with the provider. No endorsement or credential equivalence is implied.","costs":{"learning":{"status":"free","detail":"Microsoft Learn FAQ states training is free. This does not make a certification exam free."},"credential":{"status":"unknown","detail":"A badge/achievement claim is not evidence of a free professional certification; confirm current terms."},"exam":{"status":"unknown","detail":"No certification exam price or inclusion verified."},"lab":{"status":"unknown","detail":"Do not assume provider labs or cloud accounts are free."}},"license":"link-only","researchedAt":"2026-12-05","evidenceUrls":["https://learn.microsoft.com/en-us/training/modules/query-multiple-tables-with-joins/3a-inner-joins","https://learn.microsoft.com/en-us/training/support/faq"],"studyHours":[0.1,0.25]}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('6d7e5b99-a989-5240-8e45-d9eb79201800','section','{"provider":"Microsoft","title":"Use outer joins — Microsoft Learn","url":"https://learn.microsoft.com/en-us/training/modules/query-multiple-tables-with-joins/3b-outer-joins","resourceId":"9cbc5efb-f8ac-59ea-a0af-bd146fe942fc","section":"Use outer joins","sourceProgrammeId":"sql-foundation","sourceVersion":"sql-pilot-1.0.0","objectiveIds":["left.objective"],"taskIds":["missing"],"prerequisites":["SELECT and filtering before joins"],"coverage":"Candidate reading for retaining unmatched rows. The NULL-identifier anti-join task needs explicit human coverage verification.","gaps":"Proposed mapping only. A human must verify this exact section against the task, preparation and rubric; use a reviewed bridge for any gap.","provenance":"Assistant research proposal from official public pages; not human approval. No provider content was copied into HailMary lessons or AI context.","access":"Provider-hosted reading; account and lab conditions may differ.","restrictions":"Confirm regional, age, language, account and time conditions with the provider. No endorsement or credential equivalence is implied.","costs":{"learning":{"status":"free","detail":"Microsoft Learn FAQ states training is free. This does not make a certification exam free."},"credential":{"status":"unknown","detail":"A badge/achievement claim is not evidence of a free professional certification; confirm current terms."},"exam":{"status":"unknown","detail":"No certification exam price or inclusion verified."},"lab":{"status":"unknown","detail":"Do not assume provider labs or cloud accounts are free."}},"license":"link-only","researchedAt":"2026-12-05","evidenceUrls":["https://learn.microsoft.com/en-us/training/modules/query-multiple-tables-with-joins/3b-outer-joins","https://learn.microsoft.com/en-us/training/support/faq"],"studyHours":[0.1,0.25]}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('7637cedb-11ec-5335-8a00-389c1ae7ceb4','section','{"provider":"IBM","title":"IBM SkillsBuild AI learning — discovery candidate","url":"https://skillsbuild.org/learning-catalog","resourceId":"a191ce95-4cb4-526c-803e-81961c7268ea","section":"AI catalogue; exact course section still requires review","sourceProgrammeId":"","sourceVersion":"","objectiveIds":[],"taskIds":[],"prerequisites":[],"coverage":"The older AI route redirected to a general catalogue. Do not claim an exact current course section or assessment mapping.","gaps":"Proposed mapping only. A human must verify this exact section against the task, preparation and rubric; use a reviewed bridge for any gap.","provenance":"Assistant research proposal from official public pages; not human approval. No provider content was copied into HailMary lessons or AI context.","access":"Provider-hosted reading; account and lab conditions may differ.","restrictions":"Confirm regional, age, language, account and time conditions with the provider. No endorsement or credential equivalence is implied.","costs":{"learning":{"status":"unknown","detail":"Specific offering access/cost not confirmed from the inspected public page."},"credential":{"status":"unknown","detail":"A badge/achievement claim is not evidence of a free professional certification; confirm current terms."},"exam":{"status":"unknown","detail":"No certification exam price or inclusion verified."},"lab":{"status":"unknown","detail":"Do not assume provider labs or cloud accounts are free."}},"license":"link-only","researchedAt":"2026-12-05","evidenceUrls":["https://skillsbuild.org/learning-catalog"],"studyHours":null}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('79d2ac9b-28a6-5aba-839e-f0e87b9a737a','section','{"provider":"Amazon / AWS","title":"AWS Cloud Essentials Learning Plan — discovery candidate","url":"https://aws.amazon.com/training/learn-about/cloud-practitioner/","resourceId":"15dac982-91c1-5ae5-ab10-6140956380f2","section":"Cloud practitioner learning-plan overview","sourceProgrammeId":"","sourceVersion":"","objectiveIds":[],"taskIds":[],"prerequisites":[],"coverage":"Current official page links a cloud-essentials plan; authenticated sections and specific credential/lab terms have not been inspected.","gaps":"Proposed mapping only. A human must verify this exact section against the task, preparation and rubric; use a reviewed bridge for any gap.","provenance":"Assistant research proposal from official public pages; not human approval. No provider content was copied into HailMary lessons or AI context.","access":"Provider-hosted reading; account and lab conditions may differ.","restrictions":"Confirm regional, age, language, account and time conditions with the provider. No endorsement or credential equivalence is implied.","costs":{"learning":{"status":"unknown","detail":"Specific offering access/cost not confirmed from the inspected public page."},"credential":{"status":"unknown","detail":"A badge/achievement claim is not evidence of a free professional certification; confirm current terms."},"exam":{"status":"unknown","detail":"No certification exam price or inclusion verified."},"lab":{"status":"unknown","detail":"Do not assume provider labs or cloud accounts are free."}},"license":"link-only","researchedAt":"2026-12-05","evidenceUrls":["https://aws.amazon.com/training/learn-about/cloud-practitioner/"],"studyHours":null}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('020d5a69-64ce-5f79-b38d-c24a7d3b710a','section','{"provider":"Google","title":"Introduction to Generative AI — discovery candidate","url":"https://www.skills.google/course_templates/536","resourceId":"cf62af6f-a10d-5bba-ba3e-f7d384c8a9af","section":"Course overview; authenticated activities unverified","sourceProgrammeId":"","sourceVersion":"","objectiveIds":[],"taskIds":[],"prerequisites":[],"coverage":"Public course overview describes generative-AI concepts. No claim of SQL/practical engineering coverage, a free exam or free lab is made.","gaps":"Proposed mapping only. A human must verify this exact section against the task, preparation and rubric; use a reviewed bridge for any gap.","provenance":"Assistant research proposal from official public pages; not human approval. No provider content was copied into HailMary lessons or AI context.","access":"Provider-hosted reading; account and lab conditions may differ.","restrictions":"Confirm regional, age, language, account and time conditions with the provider. No endorsement or credential equivalence is implied.","costs":{"learning":{"status":"unknown","detail":"Specific offering access/cost not confirmed from the inspected public page."},"credential":{"status":"unknown","detail":"A badge/achievement claim is not evidence of a free professional certification; confirm current terms."},"exam":{"status":"unknown","detail":"No certification exam price or inclusion verified."},"lab":{"status":"unknown","detail":"Do not assume provider labs or cloud accounts are free."}},"license":"link-only","researchedAt":"2026-12-05","evidenceUrls":["https://www.skills.google/course_templates/536"],"studyHours":null}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('db64de4b-5799-549d-9303-7b1f2d98a313','module','{"title":"Day 0 orientation bridge","sourceProgrammeId":"independent-engineer","sourceVersion":"foundation-slice-1.0.0","lessonIds":["ie.orientation.day0"],"taskIds":["ie.orientation.task"],"objectiveIds":["ie.orientation.day0.objective"],"prerequisiteModules":[],"requiredSections":[],"tools":["browser"],"goals":["general-engineering","data-analysis","backend-development"],"bridge":true,"deliverable":"An independently explained solution, normal/boundary traces and rubric self-review; correctness and transfer may remain unassessed.","effort":{"setup":[0.25,0.5],"instruction":[0.5,1.0],"practice":[0.5,1.5],"retries":[0.25,0.75],"assessment":[0.25,0.75],"project":[0,0.5],"revision":[0.5,1.0]}}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('e97a0724-bf9d-5622-a749-c38e6b62bc51','module','{"title":"First-week engineering foundation","sourceProgrammeId":"independent-engineer","sourceVersion":"foundation-slice-1.0.0","lessonIds":["ie.lesson.001","ie.lesson.002","ie.lesson.003","ie.lesson.004","ie.lesson.005","ie.lesson.006","ie.lesson.007"],"taskIds":["ie.task.original.001.01","ie.task.original.001.02","ie.task.original.001.03","ie.task.original.001.04","ie.task.original.002.01","ie.task.original.002.02","ie.task.original.002.03","ie.task.original.003.01","ie.task.original.003.02","ie.task.original.003.03","ie.task.original.004.01","ie.task.original.004.02","ie.task.original.004.03","ie.task.original.005.01","ie.task.original.005.02","ie.task.original.005.03","ie.task.original.006.01","ie.task.original.006.02","ie.task.original.006.03","ie.task.original.007.01","ie.task.original.007.02","ie.task.original.007.03"],"objectiveIds":["ie.lesson.001.objective","ie.lesson.002.objective","ie.lesson.003.objective","ie.lesson.004.objective","ie.lesson.005.objective","ie.lesson.006.objective","ie.lesson.007.objective"],"prerequisiteModules":["db64de4b-5799-549d-9303-7b1f2d98a313"],"requiredSections":[],"tools":["browser"],"goals":["general-engineering","data-analysis","backend-development"],"bridge":false,"deliverable":"An independently explained solution, normal/boundary traces and rubric self-review; correctness and transfer may remain unassessed.","effort":{"setup":[0.25,0.5],"instruction":[0.5,1.0],"practice":[0.5,1.5],"retries":[0.25,0.75],"assessment":[0.25,0.75],"project":[0,0.5],"revision":[0.5,1.0]}}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('ea3b8a96-5435-57ea-84d3-21cd6f168702','module','{"title":"SQL selection and filtering","sourceProgrammeId":"sql-foundation","sourceVersion":"sql-pilot-1.0.0","lessonIds":["select"],"taskIds":["filter"],"objectiveIds":["select.objective"],"prerequisiteModules":[],"requiredSections":[],"tools":["browser"],"goals":["general-engineering","data-analysis","backend-development"],"bridge":false,"deliverable":"An independently explained solution, normal/boundary traces and rubric self-review; correctness and transfer may remain unassessed.","effort":{"setup":[0.25,0.5],"instruction":[0.5,1.0],"practice":[0.5,1.5],"retries":[0.25,0.75],"assessment":[0.25,0.75],"project":[0,0.5],"revision":[0.5,1.0]}}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('457e135b-1456-530d-abc3-e174f4451cf4','module','{"title":"SQL inner-join application bridge","sourceProgrammeId":"sql-foundation","sourceVersion":"sql-pilot-1.0.0","lessonIds":["inner"],"taskIds":["match"],"objectiveIds":["inner.objective"],"prerequisiteModules":["ea3b8a96-5435-57ea-84d3-21cd6f168702"],"requiredSections":[],"tools":["browser"],"goals":["general-engineering","data-analysis","backend-development"],"bridge":true,"deliverable":"An independently explained solution, normal/boundary traces and rubric self-review; correctness and transfer may remain unassessed.","effort":{"setup":[0.25,0.5],"instruction":[0.5,1.0],"practice":[0.5,1.5],"retries":[0.25,0.75],"assessment":[0.25,0.75],"project":[0,0.5],"revision":[0.5,1.0]}}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('8103d6b3-c163-5de3-9310-2ae86bda2ad8','module','{"title":"SQL outer-join application bridge","sourceProgrammeId":"sql-foundation","sourceVersion":"sql-pilot-1.0.0","lessonIds":["left"],"taskIds":["missing"],"objectiveIds":["left.objective"],"prerequisiteModules":["ea3b8a96-5435-57ea-84d3-21cd6f168702"],"requiredSections":[],"tools":["browser"],"goals":["general-engineering","data-analysis","backend-development"],"bridge":true,"deliverable":"An independently explained solution, normal/boundary traces and rubric self-review; correctness and transfer may remain unassessed.","effort":{"setup":[0.25,0.5],"instruction":[0.5,1.0],"practice":[0.5,1.5],"retries":[0.25,0.75],"assessment":[0.25,0.75],"project":[0,0.5],"revision":[0.5,1.0]}}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('0eb94432-706a-58f7-a319-675a236d939a','module','{"title":"SQL practical project","sourceProgrammeId":"sql-foundation","sourceVersion":"sql-pilot-1.0.0","lessonIds":["select","inner","left"],"taskIds":["filter","match","missing","project"],"objectiveIds":["select.objective","inner.objective","left.objective"],"prerequisiteModules":[],"requiredSections":[],"tools":["browser"],"goals":["general-engineering","data-analysis","backend-development"],"bridge":false,"deliverable":"An independently explained solution, normal/boundary traces and rubric self-review; correctness and transfer may remain unassessed.","effort":{"setup":[0.25,0.5],"instruction":[0.5,1.0],"practice":[0.5,1.5],"retries":[0.25,0.75],"assessment":[0.25,0.75],"project":[0,0.5],"revision":[0.5,1.0]}}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('39e6c56d-d6e7-5994-92f4-4aeb46f84cde','programme','{"title":"Independent Engineer — Day 0–7 foundation slice","sourceProgrammeId":"independent-engineer","sourceVersion":"foundation-slice-1.0.0"}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('b1159822-2536-5986-9c44-3349daeb4f02','programme','{"title":"SQL foundation — preserved pilot","sourceProgrammeId":"sql-foundation","sourceVersion":"sql-pilot-1.0.0"}'::jsonb);
