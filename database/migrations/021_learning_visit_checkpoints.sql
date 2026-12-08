-- Account-owned visit snapshots; never update learner attempts or competency.
CREATE TABLE public.learning_visit_checkpoints (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object' AND octet_length(snapshot::text)<4000)
);
CREATE TABLE public.learning_visit_receipts (
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 request_id uuid NOT NULL, response jsonb NOT NULL,
 PRIMARY KEY(user_id,request_id)
);
ALTER TABLE public.learning_visit_checkpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_visit_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learning_visit_checkpoints,public.learning_visit_receipts FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.learning_visit_checkpoints,public.learning_visit_receipts TO service_role;
GRANT SELECT ON public.learning_visit_checkpoints TO authenticated;
CREATE POLICY owner_read ON public.learning_visit_checkpoints FOR SELECT TO authenticated USING(auth.uid()=user_id);
CREATE FUNCTION public.record_learning_visit(p_user uuid,p_request uuid,p_snapshot jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE old jsonb; response jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('learning-visit:'||p_user::text,0));
 SELECT r.response INTO response FROM public.learning_visit_receipts r WHERE user_id=p_user AND request_id=p_request;
 IF FOUND THEN RETURN response; END IF;
 IF p_request IS NULL OR jsonb_typeof(p_snapshot) IS DISTINCT FROM 'object' THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Use a visit identifier and server snapshot.'; END IF;
 SELECT snapshot INTO old FROM public.learning_visit_checkpoints WHERE user_id=p_user;
 INSERT INTO public.learning_visit_checkpoints(user_id,snapshot) VALUES(p_user,p_snapshot) ON CONFLICT(user_id) DO UPDATE SET snapshot=excluded.snapshot;
 response=jsonb_build_object('previous',old,'current',p_snapshot);
 INSERT INTO public.learning_visit_receipts VALUES(p_user,p_request,response);
 RETURN response;
END $$;
REVOKE ALL ON FUNCTION public.record_learning_visit(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_learning_visit(uuid,uuid,jsonb) TO service_role;
