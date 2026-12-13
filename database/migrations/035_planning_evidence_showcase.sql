-- Extend owner planner without replacing data or exposing applications.
CREATE OR REPLACE FUNCTION public.save_learning_planner(p_user uuid,p_revision bigint,p_request uuid,p_fingerprint text,p_state jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE current public.learning_planners; receipt public.learning_planner_receipts; response jsonb; block jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('learning-planner:'||p_user::text,0));
 SELECT * INTO receipt FROM public.learning_planner_receipts WHERE user_id=p_user AND request_id=p_request;
 IF FOUND THEN
  IF receipt.fingerprint<>p_fingerprint THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Request reused for different settings.'; END IF;
  RETURN receipt.response;
 END IF;
 INSERT INTO public.learning_planners(user_id,state) VALUES(p_user,'{"wishlist":[],"blocks":[],"weeklyMinutes":240}') ON CONFLICT DO NOTHING;
 SELECT * INTO current FROM public.learning_planners WHERE user_id=p_user FOR UPDATE;
 IF p_revision IS NULL OR current.revision<>p_revision THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Planner changed in another tab. Keep your changes and reload the saved plan before retrying.'; END IF;
 IF jsonb_typeof(p_state->'blocks') IS DISTINCT FROM 'array' OR jsonb_typeof(p_state->'wishlist') IS DISTINCT FROM 'array' THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Invalid planner state.'; END IF;
 FOR block IN SELECT value FROM jsonb_array_elements(p_state->'blocks') LOOP
  -- Existing cancelled/historical entries survive archival; new or changed blocks need an active owner enrollment.
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(current.state->'blocks') old WHERE old=block OR (block->>'status'='cancelled' AND old-'status'=block-'status')) THEN
   IF block->>'kind'='application' THEN
    IF NOT EXISTS(SELECT 1 FROM public.learning_career_workspaces w CROSS JOIN LATERAL jsonb_array_elements(w.state->'applications') a WHERE w.user_id=p_user AND a->>'id'=block->>'applicationId') THEN RAISE SQLSTATE 'PT403' USING MESSAGE='Choose a saved application from your own account.'; END IF;
   ELSE
   IF NOT EXISTS(SELECT 1 FROM public.learning_enrollments e WHERE e.id=(block->>'enrollmentId')::uuid AND e.user_id=p_user AND e.archived_at IS NULL) THEN RAISE SQLSTATE 'PT403' USING MESSAGE='Choose an active enrollment from your own account.'; END IF;
   IF block->>'status'='scheduled' AND EXISTS(SELECT 1 FROM public.learning_course_plans p WHERE p.user_id=p_user AND p.enrollment_id=(block->>'enrollmentId')::uuid AND p.config->>'paused'='true') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Resume the paused course plan before scheduling new study blocks.'; END IF;
   END IF;
  END IF;
 END LOOP;
 UPDATE public.learning_planners SET state=p_state,revision=revision+1,updated_at=clock_timestamp() WHERE user_id=p_user RETURNING jsonb_build_object('revision',revision,'state',state) INTO response;
 INSERT INTO public.learning_planner_receipts VALUES(p_user,p_request,p_fingerprint,response);
 RETURN response;
END $$;
REVOKE ALL ON FUNCTION public.save_learning_planner(uuid,bigint,uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_learning_planner(uuid,bigint,uuid,text,jsonb) TO service_role;

-- Publication consent is independent of learning/assessment records and project visibility.
CREATE TABLE public.learning_showcase_selections (
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 claim_key text NOT NULL CHECK(claim_key ~ '^[a-f0-9]{64}$'),
 target text NOT NULL CHECK(target IN ('portfolio','resume')),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,claim_key,target)
);
ALTER TABLE public.learning_showcase_selections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learning_showcase_selections FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.learning_showcase_selections TO service_role;
