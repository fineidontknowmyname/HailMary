-- Private owner workspace. No employer messages, application submission or competency awards.
CREATE TABLE public.learning_career_workspaces (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 revision bigint NOT NULL DEFAULT 0 CHECK(revision>=0),
 state jsonb NOT NULL DEFAULT '{"role":"","jd":"","sourceUrl":"","requirements":[],"applications":[]}',
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(jsonb_typeof(state)='object' AND octet_length(state::text)<=180000)
);
CREATE TABLE public.learning_career_receipts (
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, request_id uuid NOT NULL,
 fingerprint text NOT NULL, response jsonb NOT NULL, PRIMARY KEY(user_id,request_id)
);
ALTER TABLE public.learning_career_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_career_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learning_career_workspaces,public.learning_career_receipts FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.learning_career_workspaces,public.learning_career_receipts TO service_role;
GRANT SELECT ON public.learning_career_workspaces TO authenticated;
CREATE POLICY owner_read ON public.learning_career_workspaces FOR SELECT TO authenticated USING(auth.uid()=user_id);
CREATE FUNCTION public.save_learning_career(p_user uuid,p_revision bigint,p_request uuid,p_fingerprint text,p_state jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE current public.learning_career_workspaces; receipt public.learning_career_receipts; response jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('learning-career:'||p_user::text,0));
 SELECT * INTO receipt FROM public.learning_career_receipts WHERE user_id=p_user AND request_id=p_request;
 IF FOUND THEN
  IF receipt.fingerprint<>p_fingerprint THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Request identifier already used for different changes.';END IF;
  RETURN receipt.response;
 END IF;
 IF p_state IS NULL OR jsonb_typeof(p_state) IS DISTINCT FROM 'object' OR jsonb_typeof(p_state->'applications') IS DISTINCT FROM 'array' OR jsonb_typeof(p_state->'requirements') IS DISTINCT FROM 'array' OR octet_length(p_state::text)>180000 THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Invalid private career workspace.';END IF;
 IF jsonb_array_length(p_state->'applications')>100 OR jsonb_array_length(p_state->'requirements')>30 THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Workspace limit exceeded.';END IF;
 INSERT INTO public.learning_career_workspaces(user_id) VALUES(p_user) ON CONFLICT DO NOTHING;
 SELECT * INTO current FROM public.learning_career_workspaces WHERE user_id=p_user FOR UPDATE;
 IF p_revision IS NULL OR current.revision<>p_revision THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Career workspace changed in another tab. Keep your draft and reload before merging.';END IF;
 UPDATE public.learning_career_workspaces SET revision=revision+1,state=p_state,updated_at=clock_timestamp() WHERE user_id=p_user RETURNING jsonb_build_object('revision',revision,'state',state) INTO response;
 -- Deleted private notes/JDs must not survive inside replay receipts. Store only a revision marker.
 INSERT INTO public.learning_career_receipts VALUES(p_user,p_request,p_fingerprint,jsonb_build_object('revision',(response->>'revision')::bigint));
 RETURN response;
END $$;
REVOKE ALL ON FUNCTION public.save_learning_career(uuid,bigint,uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_learning_career(uuid,bigint,uuid,text,jsonb) TO service_role;
