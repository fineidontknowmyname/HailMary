CREATE TABLE public.learning_pilot_consents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 protocol text NOT NULL, experience text NOT NULL CHECK(experience IN ('beginner','experienced')),
 consent_at timestamptz NOT NULL DEFAULT now(), withdrawn_at timestamptz, share boolean NOT NULL DEFAULT false,
 history jsonb NOT NULL DEFAULT '[]', UNIQUE(user_id,protocol), UNIQUE(id,user_id)
);
CREATE TABLE public.learning_pilot_observations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 consent_id uuid NOT NULL, session text NOT NULL CHECK(session IN ('day0','day1','day7','day14')),
 data jsonb NOT NULL CHECK(jsonb_typeof(data)='object' AND octet_length(data::text)<20000),
 shared boolean NOT NULL DEFAULT false, eligible_delayed boolean NOT NULL, origin text NOT NULL DEFAULT 'self-report' CHECK(origin='self-report'),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(), FOREIGN KEY(consent_id,user_id) REFERENCES public.learning_pilot_consents(id,user_id) ON DELETE CASCADE
);
CREATE TABLE public.learning_pilot_reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), observation_id uuid NOT NULL REFERENCES public.learning_pilot_observations(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, reviewer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 observed boolean NOT NULL CHECK(observed), rubric jsonb NOT NULL, note text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.learning_pilot_receipts (
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, request_id uuid NOT NULL, fingerprint text NOT NULL,
 response jsonb NOT NULL, PRIMARY KEY(user_id,request_id)
);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['learning_pilot_consents','learning_pilot_observations','learning_pilot_reviews','learning_pilot_receipts'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',t);
  EXECUTE format('GRANT ALL ON public.%I TO service_role',t);
  IF t<>'learning_pilot_receipts' THEN EXECUTE format('GRANT SELECT ON public.%I TO authenticated',t);EXECUTE format('CREATE POLICY owner_read ON public.%I FOR SELECT TO authenticated USING(auth.uid()=user_id)',t);END IF;
 END LOOP;
END $$;
CREATE FUNCTION public.learning_pilot_action(p_user uuid,p_request uuid,p_fingerprint text,p_action text,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c public.learning_pilot_consents; o public.learning_pilot_observations; r public.learning_pilot_receipts;
 response jsonb; days integer;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('learning-pilot:'||p_user::text,0));
 SELECT * INTO r FROM public.learning_pilot_receipts WHERE user_id=p_user AND request_id=p_request;
 IF FOUND THEN IF r.fingerprint<>p_fingerprint THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Pilot request reused for other data.';END IF;RETURN r.response;END IF;
 IF p_action='join' THEN
  IF p_payload->>'experience' NOT IN ('beginner','experienced') OR p_payload->>'protocol'<>'learning-pilot-2026-12-v1' THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Review the current pilot protocol and choose your starting experience.';END IF;
  SELECT * INTO c FROM public.learning_pilot_consents WHERE user_id=p_user AND protocol=p_payload->>'protocol' FOR UPDATE;
  IF FOUND AND jsonb_array_length(c.history)>=100 THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Pilot consent history is full. Keep your existing records.';END IF;
  INSERT INTO public.learning_pilot_consents(user_id,protocol,experience,share,history) VALUES(p_user,p_payload->>'protocol',p_payload->>'experience',(p_payload->>'share')::boolean,jsonb_build_array(jsonb_build_object('at',now(),'action','join')))
  ON CONFLICT(user_id,protocol) DO UPDATE SET experience=excluded.experience,share=excluded.share,withdrawn_at=NULL,history=learning_pilot_consents.history||jsonb_build_array(jsonb_build_object('at',now(),'action','join-or-update')) RETURNING * INTO c;
  response=to_jsonb(c);
 ELSIF p_action IN ('report','withdraw') THEN
  SELECT * INTO c FROM public.learning_pilot_consents WHERE user_id=p_user AND protocol='learning-pilot-2026-12-v1' FOR UPDATE;
  IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Pilot participation not found.';END IF;
  IF p_action='withdraw' THEN
   UPDATE public.learning_pilot_consents SET withdrawn_at=now(),share=false,history=history||jsonb_build_array(jsonb_build_object('at',now(),'action','withdraw','erased',p_payload->'erase')) WHERE id=c.id RETURNING * INTO c;
   IF (p_payload->>'erase')::boolean THEN DELETE FROM public.learning_pilot_observations WHERE consent_id=c.id;UPDATE public.learning_pilot_receipts pr SET response='{"erased":true}' WHERE pr.user_id=p_user OR pr.response->>'user_id'=p_user::text;END IF;
   response=to_jsonb(c);
  ELSE
   IF c.withdrawn_at IS NOT NULL THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Participation was withdrawn. Review the protocol and opt in again before reporting.';END IF;
   days=CASE p_payload->>'session' WHEN 'day0' THEN 0 WHEN 'day1' THEN 1 WHEN 'day7' THEN 7 WHEN 'day14' THEN 14 ELSE NULL END;
   IF days IS NULL THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Use a declared follow-up session.';END IF;
   INSERT INTO public.learning_pilot_observations(user_id,consent_id,session,data,shared,eligible_delayed) VALUES(p_user,c.id,p_payload->>'session',p_payload->'data',(p_payload->>'share')::boolean,clock_timestamp()>=c.consent_at+days*interval '1 day') RETURNING * INTO o;
   response=to_jsonb(o);
  END IF;
 ELSIF p_action='review' THEN
  IF NOT EXISTS(SELECT 1 FROM public.learning_review_staff WHERE user_id=p_user AND can_review AND active) THEN RAISE SQLSTATE 'PT403' USING MESSAGE='Course reviewer access required.';END IF;
  SELECT * INTO o FROM public.learning_pilot_observations WHERE id=(p_payload->>'observationId')::uuid;
  SELECT * INTO c FROM public.learning_pilot_consents WHERE id=o.consent_id FOR SHARE;
  SELECT * INTO o FROM public.learning_pilot_observations WHERE id=(p_payload->>'observationId')::uuid FOR UPDATE;
  IF o.id IS NULL OR NOT o.shared OR NOT c.share OR c.withdrawn_at IS NOT NULL THEN RAISE SQLSTATE 'PT403' USING MESSAGE='This report is not currently shared for observation review.';END IF;
  IF p_payload->>'observed' IS DISTINCT FROM 'true' OR length(trim(p_payload->>'note'))<12 THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Record an actual directly observed session and substantive note; do not infer observation from a survey.';END IF;
  INSERT INTO public.learning_pilot_reviews(observation_id,user_id,reviewer_id,observed,rubric,note) VALUES(o.id,o.user_id,p_user,true,p_payload->'rubric',p_payload->>'note') RETURNING to_jsonb(learning_pilot_reviews.*) INTO response;
 ELSE RAISE SQLSTATE 'PT400' USING MESSAGE='Unknown pilot action.';END IF;
 INSERT INTO public.learning_pilot_receipts VALUES(p_user,p_request,p_fingerprint,response);RETURN response;
END $$;
REVOKE ALL ON FUNCTION public.learning_pilot_action(uuid,uuid,text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.learning_pilot_action(uuid,uuid,text,text,jsonb) TO service_role;
