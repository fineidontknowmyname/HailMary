-- Read-only, single-statement owner snapshot. Export never serializes private source keys.
CREATE TABLE public.learning_record_imports (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 enrollment_id uuid NOT NULL, request_id uuid NOT NULL, raw jsonb NOT NULL CHECK(octet_length(raw::text)<=1100000),
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,enrollment_id,request_id),
 FOREIGN KEY(enrollment_id,user_id) REFERENCES public.learning_enrollments(id,user_id) ON DELETE CASCADE
);
ALTER TABLE public.learning_record_imports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learning_record_imports FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.learning_record_imports TO service_role;
GRANT SELECT ON public.learning_record_imports TO authenticated;
CREATE POLICY owner_read ON public.learning_record_imports FOR SELECT TO authenticated USING(auth.uid()=user_id);

CREATE FUNCTION public.apply_learning_record_import(p_user uuid,p_enrollment uuid,p_revision bigint,p_request uuid,p_fingerprint text,p_state jsonb,p_result jsonb,p_import_id uuid,p_raw jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb; old public.learning_record_imports;
BEGIN
 result=public.save_programme_action(p_user,p_enrollment,p_revision,p_request,p_fingerprint,p_state,'import-records','',p_result,NULL,NULL,NULL);
 SELECT * INTO old FROM public.learning_record_imports WHERE user_id=p_user AND enrollment_id=p_enrollment AND request_id=p_request;
 IF FOUND THEN
  IF old.raw<>p_raw THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Import request was reused for different original data.'; END IF;
 ELSE
  INSERT INTO public.learning_record_imports(id,user_id,enrollment_id,request_id,raw) VALUES(p_import_id,p_user,p_enrollment,p_request,p_raw);
 END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.apply_learning_record_import(uuid,uuid,bigint,uuid,text,jsonb,jsonb,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.apply_learning_record_import(uuid,uuid,bigint,uuid,text,jsonb,jsonb,uuid,jsonb) TO service_role;

CREATE FUNCTION public.export_learning_programme(p_user uuid,p_enrollment uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('format','hailmary-programme-export/1','programmeId',e.programme_id,'version',e.version,
  'exportedAt',statement_timestamp(),'enrollment',to_jsonb(e),
  'attempts',coalesce((SELECT jsonb_agg(a.body ORDER BY a.sequence) FROM public.learning_attempt_records a WHERE a.enrollment_id=e.id AND a.user_id=p_user),'[]'::jsonb),
  'reports',coalesce((SELECT jsonb_agg(to_jsonb(r)) FROM public.learning_task_reports r WHERE r.enrollment_id=e.id AND r.user_id=p_user),'[]'::jsonb),
  'reviewRequests',coalesce((SELECT jsonb_agg(to_jsonb(r)) FROM public.learning_review_requests r WHERE r.enrollment_id=e.id AND r.user_id=p_user),'[]'::jsonb),
  'reviewDecisions',coalesce((SELECT jsonb_agg(to_jsonb(d)) FROM public.learning_review_decisions d JOIN public.learning_review_requests r ON r.id=d.request_id WHERE r.enrollment_id=e.id AND d.user_id=p_user),'[]'::jsonb),
  'originalImports',coalesce((SELECT jsonb_agg(to_jsonb(i)) FROM public.learning_record_imports i WHERE i.enrollment_id=e.id AND i.user_id=p_user),'[]'::jsonb))
 FROM public.learning_enrollments e WHERE e.id=p_enrollment AND e.user_id=p_user;
$$;
REVOKE ALL ON FUNCTION public.export_learning_programme(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.export_learning_programme(uuid,uuid) TO service_role;

NOTIFY pgrst,'reload schema';
