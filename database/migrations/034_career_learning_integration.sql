-- A career learning goal is an owner-private source snapshot. A course plan, if applied, uses the same identifier.
CREATE TABLE public.career_learning_routes (
 id uuid PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 fingerprint text NOT NULL CHECK(fingerprint ~ '^[a-f0-9]{64}$'),
 snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object' AND octet_length(snapshot::text)<=20000),
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK(jsonb_typeof(snapshot->'targets')='array' AND jsonb_array_length(snapshot->'targets') BETWEEN 1 AND 8)
);
CREATE INDEX career_learning_route_owner ON public.career_learning_routes(user_id,status,created_at DESC);
ALTER TABLE public.career_learning_routes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.career_learning_routes FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.career_learning_routes TO service_role;

CREATE FUNCTION public.save_career_learning_route(p_user uuid,p_request uuid,p_fingerprint text,p_snapshot jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE saved public.career_learning_routes;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('career-learning:'||p_user::text,0));
 SELECT * INTO saved FROM public.career_learning_routes WHERE id=p_request AND user_id=p_user;
 IF FOUND THEN
  IF saved.fingerprint<>p_fingerprint THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Request identifier already used for a different career learning goal.'; END IF;
  RETURN saved.id;
 END IF;
 IF EXISTS(SELECT 1 FROM public.career_learning_routes WHERE id=p_request) OR EXISTS(SELECT 1 FROM public.learning_course_plans WHERE id=p_request) OR EXISTS(SELECT 1 FROM public.learning_course_proposals WHERE plan_id=p_request) THEN
  RAISE SQLSTATE 'PT409' USING MESSAGE='Choose a new career goal request identifier.';
 END IF;
 IF (SELECT count(*) FROM public.career_learning_routes WHERE user_id=p_user AND status='active')>=20 THEN
  RAISE SQLSTATE 'PT409' USING MESSAGE='Archive one of your active career learning goals before creating another.';
 END IF;
 IF coalesce(p_snapshot->'source'->>'kind','') NOT IN ('market','opportunity','manual') OR
    jsonb_typeof(p_snapshot->'targets') IS DISTINCT FROM 'array' OR jsonb_array_length(p_snapshot->'targets') NOT BETWEEN 1 AND 8 THEN
  RAISE SQLSTATE 'PT400' USING MESSAGE='Invalid career learning source or targets.';
 END IF;
 IF p_snapshot->'source'->>'kind'='market' THEN
  PERFORM 1 FROM public.career_research_datasets
  WHERE id=(p_snapshot->'source'->>'datasetId')::uuid AND stage='pilot' AND status='active' AND fingerprint=p_snapshot->'source'->>'datasetFingerprint' FOR SHARE;
  IF NOT FOUND THEN RAISE SQLSTATE 'PT409' USING MESSAGE='The research source changed. Recompare before saving the career goal.'; END IF;
 ELSIF p_snapshot->'source'->>'kind'='opportunity' THEN
  PERFORM 1 FROM public.career_opportunity_sources s JOIN public.career_opportunities o ON o.source_id=s.id
  WHERE s.id=(p_snapshot->'source'->>'sourceId')::uuid AND s.enabled AND o.external_id=p_snapshot->'source'->>'externalId' AND o.open AND o.suppressed_at IS NULL
    AND o.checked_at=(p_snapshot->'source'->>'observedAt')::timestamptz FOR SHARE OF s,o;
  IF NOT FOUND THEN RAISE SQLSTATE 'PT409' USING MESSAGE='The opportunity changed. Recompare before saving the career goal.'; END IF;
 END IF;
 INSERT INTO public.career_learning_routes(id,user_id,fingerprint,snapshot) VALUES(p_request,p_user,p_fingerprint,p_snapshot);
 RETURN p_request;
END $$;

CREATE FUNCTION public.set_career_learning_route_status(p_user uuid,p_route uuid,p_status text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE saved public.career_learning_routes;
BEGIN
 IF p_status NOT IN ('active','archived') THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Choose an active or archived career goal.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('career-learning:'||p_user::text,0));
 SELECT * INTO saved FROM public.career_learning_routes WHERE id=p_route AND user_id=p_user FOR UPDATE;
 IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Career learning goal unavailable.'; END IF;
 IF p_status='active' AND saved.status<>'active' AND (SELECT count(*) FROM public.career_learning_routes WHERE user_id=p_user AND status='active')>=20 THEN
  RAISE SQLSTATE 'PT409' USING MESSAGE='Archive an active career goal first.';
 END IF;
 UPDATE public.career_learning_routes SET status=p_status WHERE id=p_route;
 RETURN p_status;
END $$;

-- Preserve the existing transactional course application and all legacy callers.
-- Guard an archived career goal even if a pending course preview survived in another tab.
ALTER FUNCTION public.apply_course_proposal(uuid,uuid,boolean) RENAME TO apply_course_proposal_core;
REVOKE ALL ON FUNCTION public.apply_course_proposal_core(uuid,uuid,boolean) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.apply_course_proposal(p_user uuid,p_proposal uuid,p_consent boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE proposal public.learning_course_proposals; route public.career_learning_routes;
BEGIN
 SELECT * INTO proposal FROM public.learning_course_proposals WHERE id=p_proposal AND user_id=p_user FOR UPDATE;
 IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Proposal not found.'; END IF;
 SELECT * INTO route FROM public.career_learning_routes WHERE id=proposal.plan_id FOR UPDATE;
 IF FOUND AND route.user_id<>p_user THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Plan not found.'; END IF;
 IF FOUND AND route.status='archived' AND NOT proposal.applied THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Restore the archived career learning goal before applying a new course preview.'; END IF;
 RETURN public.apply_course_proposal_core(p_user,p_proposal,p_consent);
END $$;
REVOKE ALL ON FUNCTION public.save_career_learning_route(uuid,uuid,text,jsonb),public.set_career_learning_route_status(uuid,uuid,text),public.apply_course_proposal(uuid,uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_career_learning_route(uuid,uuid,text,jsonb),public.set_career_learning_route_status(uuid,uuid,text),public.apply_course_proposal(uuid,uuid,boolean) TO service_role;
