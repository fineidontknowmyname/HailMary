-- Private course-to-project evidence; public portfolio views remain unchanged.
CREATE TABLE public.learning_project_links (
 project_id uuid PRIMARY KEY REFERENCES public.hailmary_projects(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 enrollment_id uuid NOT NULL, source jsonb NOT NULL,
 state jsonb NOT NULL CHECK(jsonb_typeof(state)='object' AND octet_length(state::text)<100000),
 revision bigint NOT NULL DEFAULT 0, shared_revision bigint, created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(enrollment_id,user_id) REFERENCES public.learning_enrollments(id,user_id)
);
CREATE UNIQUE INDEX learning_project_source ON public.learning_project_links(user_id,enrollment_id,(source->>'taskId'));
CREATE TABLE public.learning_project_history (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), project_id uuid NOT NULL REFERENCES public.learning_project_links(project_id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, revision bigint NOT NULL, state jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(project_id,revision)
);
CREATE TABLE public.learning_project_reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), project_id uuid NOT NULL REFERENCES public.learning_project_links(project_id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, revision bigint NOT NULL,
 reviewer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL, verdict text NOT NULL CHECK(verdict IN ('supported','revise')),
 note text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.learning_remediations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 assessment_id uuid NOT NULL REFERENCES public.assessment_attempts(id), section text NOT NULL,
 programme_id text NOT NULL, version text NOT NULL, practice_task text NOT NULL, fresh_task text NOT NULL,
 enrollment_id uuid REFERENCES public.learning_enrollments(id), created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,assessment_id,section,version)
);
CREATE TABLE public.learning_connection_receipts (
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, request_id uuid NOT NULL,
 fingerprint text NOT NULL, response jsonb NOT NULL, PRIMARY KEY(user_id,request_id)
);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['learning_project_links','learning_project_history','learning_project_reviews','learning_remediations','learning_connection_receipts'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',t);
  EXECUTE format('GRANT ALL ON public.%I TO service_role',t);
  IF t<>'learning_connection_receipts' THEN
   EXECUTE format('GRANT SELECT ON public.%I TO authenticated',t);
   EXECUTE format('CREATE POLICY owner_read ON public.%I FOR SELECT TO authenticated USING(auth.uid()=user_id)',t);
  END IF;
 END LOOP;
END $$;

CREATE FUNCTION public.learning_connection_action(p_user uuid,p_request uuid,p_fingerprint text,p_action text,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE receipt public.learning_connection_receipts; link public.learning_project_links; e public.learning_enrollments;
 a public.assessment_attempts; remedy public.learning_remediations; response jsonb; new_id uuid; snapshot jsonb;
 v_section text; published boolean; existing_id uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('learning-connection:'||p_user::text,0));
 SELECT * INTO receipt FROM public.learning_connection_receipts WHERE user_id=p_user AND request_id=p_request;
 IF FOUND THEN
  IF receipt.fingerprint<>p_fingerprint THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Request reused for different work.'; END IF;
  RETURN receipt.response;
 END IF;
 IF p_action='create-project' THEN
  SELECT * INTO e FROM public.learning_enrollments WHERE id=(p_payload->>'enrollmentId')::uuid AND user_id=p_user AND archived_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Active enrollment not found.'; END IF;
  IF EXISTS(SELECT 1 FROM public.learning_course_plans WHERE user_id=p_user AND enrollment_id=e.id AND config->>'paused'='true') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Resume the course plan before creating a project.'; END IF;
  IF p_payload->'source'->>'programmeId'<>e.programme_id OR p_payload->'source'->>'version'<>e.version THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Source does not match the pinned enrollment.'; END IF;
  SELECT project_id INTO existing_id FROM public.learning_project_links WHERE user_id=p_user AND enrollment_id=e.id AND source->>'taskId'=p_payload->'source'->>'taskId';
  IF existing_id IS NULL THEN
   INSERT INTO public.hailmary_projects(user_id,title,status,raw_notes,public_summary,tech_stack,sync_to_portfolio,sync_to_resume)
   VALUES(p_user,p_payload->'source'->>'title','Not Started','','',ARRAY[]::text[],false,false) RETURNING id INTO new_id;
   INSERT INTO public.learning_project_links(project_id,user_id,enrollment_id,source,state) VALUES(new_id,p_user,e.id,p_payload->'source',p_payload->'state') RETURNING * INTO link;
   INSERT INTO public.learning_activity_records(user_id,enrollment_id,kind,subject,detail) VALUES(p_user,e.id,'course-project-created',new_id::text,jsonb_build_object('taskId',link.source->>'taskId','version',e.version,'evidence','Private project draft; no competency awarded.'));
  ELSE SELECT * INTO link FROM public.learning_project_links WHERE project_id=existing_id; END IF;
  response=to_jsonb(link);
 ELSIF p_action IN ('save-project','review-project') THEN
  SELECT * INTO link FROM public.learning_project_links WHERE project_id=(p_payload->>'projectId')::uuid FOR UPDATE;
  IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Linked project not found.'; END IF;
  IF p_action='save-project' AND link.user_id<>p_user THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Linked project not found.'; END IF;
  IF p_action='review-project' AND NOT EXISTS(SELECT 1 FROM public.learning_review_staff WHERE user_id=p_user AND active AND can_review) THEN RAISE SQLSTATE 'PT403' USING MESSAGE='Reviewer access required.'; END IF;
  IF p_payload->>'revision' IS NULL OR link.revision<>(p_payload->>'revision')::bigint THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Project evidence changed. Keep your draft and reload.'; END IF;
  IF p_action='save-project' THEN
   INSERT INTO public.learning_project_history(project_id,user_id,revision,state) VALUES(link.project_id,link.user_id,link.revision,link.state);
   UPDATE public.learning_project_links SET state=p_payload->'state',revision=revision+1,shared_revision=CASE WHEN (p_payload->>'share')::boolean THEN revision+1 ELSE NULL END WHERE project_id=link.project_id RETURNING * INTO link;
   response=to_jsonb(link);
   INSERT INTO public.learning_activity_records(user_id,enrollment_id,kind,subject,detail) VALUES(p_user,link.enrollment_id,'course-project-evidence',link.project_id::text,jsonb_build_object('revision',link.revision,'evidence','Learner-authored artifacts and defense; grading remains separate.'));
  ELSE
   IF link.shared_revision IS DISTINCT FROM link.revision THEN RAISE SQLSTATE 'PT403' USING MESSAGE='This evidence version is not shared for review.'; END IF;
   IF p_payload->>'verdict' NOT IN ('supported','revise') OR length(trim(p_payload->>'note'))<12 THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Record a rubric verdict and a substantive review note.'; END IF;
   IF p_payload->>'verdict'='supported' AND (jsonb_array_length(link.state->'artifacts')=0 OR length(trim(link.state->>'defense'))=0 OR length(trim(link.state->>'testEvidence'))=0 OR EXISTS(SELECT 1 FROM jsonb_each(link.state->'milestones') m WHERE (m.value->>'done')::boolean IS DISTINCT FROM true OR length(trim(m.value->>'note'))=0)) THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Artifact support requires documented milestones, test evidence, artifact links and a defense.'; END IF;
   INSERT INTO public.learning_project_reviews(project_id,user_id,revision,reviewer_id,verdict,note) VALUES(link.project_id,link.user_id,link.revision,p_user,p_payload->>'verdict',p_payload->>'note') RETURNING to_jsonb(learning_project_reviews.*) INTO response;
   INSERT INTO public.learning_activity_records(user_id,enrollment_id,kind,subject,detail) VALUES(link.user_id,link.enrollment_id,'course-project-review',link.project_id::text,jsonb_build_object('revision',link.revision,'verdict',p_payload->>'verdict','evidence','Human project-artifact review; no automatic objective or credential credit.'));
  END IF;
 ELSIF p_action='remediation' THEN
  SELECT * INTO a FROM public.assessment_attempts WHERE id=(p_payload->>'assessmentId')::uuid AND user_id=p_user AND status='completed' AND result->>'evidenceType'='server_graded';
  IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Completed server-graded assessment not found.'; END IF;
  v_section=p_payload->>'section';
  IF v_section NOT IN ('quant','logic','verbal','data') OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(a.result->'sectionBreakdowns') s WHERE s->>'section'=v_section AND (s->>'score')::numeric<60) THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Choose a supported weak section from the saved result.'; END IF;
  INSERT INTO public.learning_remediations(user_id,assessment_id,section,programme_id,version,practice_task,fresh_task) VALUES(p_user,a.id,v_section,'career-practice','career-practice-1.0.0','career.'||v_section||'.practice','career.'||v_section||'.fresh') ON CONFLICT DO NOTHING;
  SELECT * INTO remedy FROM public.learning_remediations WHERE user_id=p_user AND assessment_id=a.id AND learning_remediations.section=v_section AND version='career-practice-1.0.0' FOR UPDATE;
  SELECT EXISTS(SELECT 1 FROM public.learning_course_assets WHERE kind='programme' AND status='published' AND reviewer_id IS NOT NULL AND reviewed_at>now()-interval '90 days' AND payload->>'sourceProgrammeId'=remedy.programme_id AND payload->>'sourceVersion'=remedy.version) INTO published;
  IF published AND remedy.enrollment_id IS NULL THEN
   snapshot=jsonb_build_object('consent',true,'goal','Learner-confirmed practice after assessment '||a.id::text,'experience','beginner','studied','[]'::jsonb,'drafts','{}'::jsonb,'exposure','{}'::jsonb,'resume',NULL,'taskEvidence','{}'::jsonb,'reviews','[]'::jsonb);
   new_id=public.enroll_learning_programme(p_user,remedy.programme_id,remedy.version,snapshot);
   IF EXISTS(SELECT 1 FROM public.learning_enrollments WHERE id=new_id AND archived_at IS NOT NULL) THEN RAISE SQLSTATE 'PT409' USING MESSAGE='The prior practice enrollment is archived. Preserve it and review your route before continuing.'; END IF;
   UPDATE public.learning_remediations SET enrollment_id=new_id WHERE id=remedy.id RETURNING * INTO remedy;
   INSERT INTO public.learning_activity_records(user_id,enrollment_id,kind,subject,detail) VALUES(p_user,new_id,'assessment-remediation',remedy.practice_task,jsonb_build_object('assessmentId',a.id,'section',v_section,'evidence','Learner-confirmed remedial route; original results unchanged.'));
  END IF;
  response=to_jsonb(remedy);
 ELSE RAISE SQLSTATE 'PT400' USING MESSAGE='Unknown connection action.';
 END IF;
 INSERT INTO public.learning_connection_receipts VALUES(p_user,p_request,p_fingerprint,response);
 RETURN response;
END $$;
REVOKE ALL ON FUNCTION public.learning_connection_action(uuid,uuid,text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.learning_connection_action(uuid,uuid,text,text,jsonb) TO service_role;
