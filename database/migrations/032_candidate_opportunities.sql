-- Private resume snapshots and reviewed opportunity sources.
CREATE TABLE public.career_resume_versions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 fingerprint text NOT NULL,
 input jsonb NOT NULL CHECK(jsonb_typeof(input)='object' AND octet_length(input::text)<=60000),
 analysis jsonb NOT NULL CHECK(jsonb_typeof(analysis)='object' AND octet_length(analysis::text)<=200000),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,fingerprint)
);
CREATE INDEX career_resume_owner ON public.career_resume_versions(user_id,created_at DESC);

CREATE TABLE public.career_opportunity_sources (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 company text NOT NULL CHECK(length(company) BETWEEN 1 AND 160),
 adapter text NOT NULL CHECK(adapter IN ('greenhouse','lever')),
 board text NOT NULL CHECK(board ~ '^[a-zA-Z0-9_-]{1,100}$'),
 official_url text NOT NULL CHECK(official_url LIKE 'https://%'),
 review_note text NOT NULL CHECK(length(review_note) BETWEEN 12 AND 2000),
 reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 reviewed_at timestamptz NOT NULL DEFAULT now(),
 enabled boolean NOT NULL DEFAULT true,
 checked_at timestamptz,
 attempted_at timestamptz,
 failure text,
 UNIQUE(adapter,board)
);
CREATE TABLE public.career_opportunities (
 source_id uuid NOT NULL REFERENCES public.career_opportunity_sources(id) ON DELETE CASCADE,
 external_id text NOT NULL,
 title text NOT NULL, company text NOT NULL, location text NOT NULL,
 url text NOT NULL CHECK(url LIKE 'https://%'),
 skill_ids text[] NOT NULL DEFAULT '{}',
 requirements text[] NOT NULL DEFAULT '{}',
 kind text NOT NULL CHECK(kind IN ('internship','job','unknown')),
 technical_relevance text NOT NULL CHECK(technical_relevance IN ('technical','uncertain')),
 posted_at timestamptz, checked_at timestamptz NOT NULL,
 first_seen_at timestamptz NOT NULL,
 open boolean NOT NULL DEFAULT true,
 suppressed_at timestamptz,
 suppression_note text,
 vtu_registered boolean,
 PRIMARY KEY(source_id,external_id)
);
CREATE INDEX career_opportunity_fresh ON public.career_opportunities(open,checked_at DESC);
CREATE TABLE public.career_opportunity_sync_history (
 source_id uuid NOT NULL REFERENCES public.career_opportunity_sources(id) ON DELETE CASCADE,
 attempted_at timestamptz NOT NULL,
 status text NOT NULL CHECK(status IN ('synced','failed')),
 listing_count integer NOT NULL CHECK(listing_count>=0),
 PRIMARY KEY(source_id,attempted_at)
);
CREATE TABLE public.career_opportunity_reports (
 id uuid PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 url text NOT NULL CHECK(url LIKE 'https://%'),
 kind text NOT NULL CHECK(kind IN ('suggestion','scam','closed','incorrect')),
 note text NOT NULL CHECK(length(note)<=2000),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','resolved','dismissed')),
 resolution text,
 reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 reviewed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);

DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['career_resume_versions','career_opportunity_sources','career_opportunities','career_opportunity_sync_history','career_opportunity_reports'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',t);
  EXECUTE format('GRANT ALL ON public.%I TO service_role',t);
 END LOOP;
END $$;

CREATE FUNCTION public.save_career_resume(p_user uuid,p_fingerprint text,p_input jsonb,p_analysis jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE saved public.career_resume_versions;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('career-resume:'||p_user::text,0));
 SELECT * INTO saved FROM public.career_resume_versions WHERE user_id=p_user AND fingerprint=p_fingerprint;
 IF NOT FOUND THEN
  IF (SELECT count(*) FROM public.career_resume_versions WHERE user_id=p_user)>=20 THEN
   RAISE SQLSTATE 'PT409' USING MESSAGE='Delete an old resume version before saving another (limit 20).';
  END IF;
  INSERT INTO public.career_resume_versions(user_id,fingerprint,input,analysis) VALUES(p_user,p_fingerprint,p_input,p_analysis) RETURNING * INTO saved;
 END IF;
 RETURN to_jsonb(saved)-'user_id'-'fingerprint';
END $$;

-- The feed snapshot is applied atomically. Only a successful complete fetch can close unseen listings.
CREATE FUNCTION public.sync_career_opportunities(p_source uuid,p_checked timestamptz,p_jobs jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE src public.career_opportunity_sources;
BEGIN
 SELECT * INTO src FROM public.career_opportunity_sources WHERE id=p_source FOR UPDATE;
 IF NOT FOUND OR NOT src.enabled OR src.attempted_at IS DISTINCT FROM p_checked OR (src.checked_at IS NOT NULL AND src.checked_at>=p_checked) THEN RETURN false; END IF;
 IF EXISTS(SELECT 1 FROM public.career_opportunity_sync_history WHERE source_id=p_source AND attempted_at=p_checked) THEN RETURN false; END IF;
 IF p_jobs IS NULL OR p_jobs='null'::jsonb THEN
  UPDATE public.career_opportunity_sources SET failure='Feed unavailable, invalid or incomplete; previous snapshot preserved.' WHERE id=p_source;
  INSERT INTO public.career_opportunity_sync_history VALUES(p_source,p_checked,'failed',0);
  RETURN false;
 END IF;
 IF jsonb_typeof(p_jobs) IS DISTINCT FROM 'array' OR jsonb_array_length(p_jobs)>1000 THEN
  RAISE SQLSTATE 'PT400' USING MESSAGE='Unsupported feed snapshot.';
 END IF;
 INSERT INTO public.career_opportunities(source_id,external_id,title,company,location,url,skill_ids,requirements,kind,technical_relevance,posted_at,checked_at,first_seen_at,open)
 SELECT p_source,j.external_id,j.title,src.company,j.location,j.url,j.skill_ids,j.requirements,j.kind,j.technical_relevance,j.posted_at,p_checked,p_checked,true
 FROM jsonb_to_recordset(p_jobs) AS j(external_id text,title text,location text,url text,skill_ids text[],requirements text[],kind text,technical_relevance text,posted_at timestamptz)
 ON CONFLICT(source_id,external_id) DO UPDATE SET title=excluded.title,company=excluded.company,location=excluded.location,url=excluded.url,
 skill_ids=excluded.skill_ids,requirements=excluded.requirements,kind=excluded.kind,technical_relevance=excluded.technical_relevance,posted_at=excluded.posted_at,checked_at=excluded.checked_at,open=true;
 UPDATE public.career_opportunities SET open=false,checked_at=p_checked
 WHERE source_id=p_source AND open AND checked_at<p_checked;
 UPDATE public.career_opportunity_sources SET checked_at=p_checked,attempted_at=p_checked,failure=NULL WHERE id=p_source;
 INSERT INTO public.career_opportunity_sync_history VALUES(p_source,p_checked,'synced',jsonb_array_length(p_jobs));
 RETURN true;
END $$;

REVOKE ALL ON FUNCTION public.save_career_resume(uuid,text,jsonb,jsonb),public.sync_career_opportunities(uuid,timestamptz,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_career_resume(uuid,text,jsonb,jsonb),public.sync_career_opportunities(uuid,timestamptz,jsonb) TO service_role;
