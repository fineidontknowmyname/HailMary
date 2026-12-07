-- Planning only. No course source, approval, enrollment, evidence credit or launch date is seeded.
CREATE TABLE public.learning_specialization_plans (
 course_id text PRIMARY KEY CHECK(course_id IN ('java-full-stack','mern-full-stack','data-analysis','data-science','machine-learning','deep-learning','genai','devops','security')),
 revision bigint NOT NULL DEFAULT 0 CHECK(revision>=0), state jsonb NOT NULL,
 updated_by uuid NOT NULL REFERENCES auth.users(id), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(jsonb_typeof(state)='object' AND octet_length(state::text)<70000)
);
CREATE TABLE public.learning_specialization_history (
 course_id text NOT NULL REFERENCES public.learning_specialization_plans(course_id),revision bigint NOT NULL,
 actor_id uuid NOT NULL REFERENCES auth.users(id),state jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(course_id,revision)
);
CREATE TABLE public.learning_specialization_receipts (
 actor_id uuid NOT NULL REFERENCES auth.users(id), request_id uuid NOT NULL,fingerprint text NOT NULL,response jsonb NOT NULL,PRIMARY KEY(actor_id,request_id)
);
ALTER TABLE public.learning_specialization_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_specialization_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_specialization_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learning_specialization_plans,public.learning_specialization_history,public.learning_specialization_receipts FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.learning_specialization_plans,public.learning_specialization_history,public.learning_specialization_receipts TO service_role;

CREATE FUNCTION public.specialization_plan_save(p_actor uuid,p_course text,p_revision bigint,p_request uuid,p_fingerprint text,p_state jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE current public.learning_specialization_plans; receipt public.learning_specialization_receipts; response jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.learning_review_staff WHERE user_id=p_actor AND active AND can_review) THEN RAISE SQLSTATE 'PT403' USING MESSAGE='Active reviewer access required.';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('specialization-request:'||p_actor::text||':'||p_request::text,0));
 PERFORM pg_advisory_xact_lock(hashtextextended('specialization-plan:'||p_course,0));
 SELECT * INTO receipt FROM public.learning_specialization_receipts WHERE actor_id=p_actor AND request_id=p_request;
 IF FOUND THEN
  IF receipt.fingerprint<>p_fingerprint THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Request identifier was used for different planning changes.';END IF;
  RETURN receipt.response;
 END IF;
 IF p_state IS NULL OR jsonb_typeof(p_state) IS DISTINCT FROM 'object' OR p_state->>'decision' IS NULL OR p_state->>'decision' NOT IN ('unselected','candidate','deferred') OR octet_length(p_state::text)>=70000 THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Invalid specialization planning state.';END IF;
 INSERT INTO public.learning_specialization_plans(course_id,state,updated_by) VALUES(p_course,p_state,p_actor) ON CONFLICT DO NOTHING;
 SELECT * INTO current FROM public.learning_specialization_plans WHERE course_id=p_course FOR UPDATE;
 IF p_revision IS NULL OR current.revision<>p_revision THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Specialization plan changed in another tab. Keep your draft and reload before merging.';END IF;
 UPDATE public.learning_specialization_plans SET state=p_state,revision=revision+1,updated_by=p_actor,updated_at=clock_timestamp() WHERE course_id=p_course RETURNING jsonb_build_object('courseId',course_id,'revision',revision) INTO response;
 INSERT INTO public.learning_specialization_history(course_id,revision,actor_id,state) VALUES(p_course,(response->>'revision')::bigint,p_actor,p_state);
 INSERT INTO public.learning_specialization_receipts VALUES(p_actor,p_request,p_fingerprint,response);
 RETURN response;
END $$;
REVOKE ALL ON FUNCTION public.specialization_plan_save(uuid,text,bigint,uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.specialization_plan_save(uuid,text,bigint,uuid,text,jsonb) TO service_role;

CREATE FUNCTION public.specialization_demand(p_actor uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.learning_review_staff WHERE user_id=p_actor AND active AND can_review) THEN RAISE SQLSTATE 'PT403' USING MESSAGE='Active reviewer access required.';END IF;
 WITH courses(id) AS (VALUES ('java-full-stack'),('mern-full-stack'),('data-analysis'),('data-science'),('machine-learning'),('deep-learning'),('genai'),('devops'),('security')),
 votes AS (SELECT DISTINCT p.user_id,w.value AS id FROM public.learning_planners p CROSS JOIN LATERAL jsonb_array_elements_text(CASE WHEN jsonb_typeof(p.state->'wishlist')='array' THEN p.state->'wishlist' ELSE '[]'::jsonb END) w WHERE p.updated_at>=now()-interval '90 days' AND p.updated_at<=now())
 SELECT jsonb_agg(jsonb_build_object('courseId',id,'count',CASE WHEN n>=5 THEN n ELSE NULL END,'status',CASE WHEN n>=5 THEN 'reported' ELSE 'insufficient-observations' END) ORDER BY id) INTO result FROM (SELECT c.id,count(v.user_id) n FROM courses c LEFT JOIN votes v ON v.id=c.id GROUP BY c.id) counts;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.specialization_demand(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.specialization_demand(uuid) TO service_role;
