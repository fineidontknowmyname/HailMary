-- Versioned historical recruitment evidence. Learner data stays in existing owner records.
CREATE TABLE public.career_research_datasets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 role text NOT NULL CHECK(role ~ '^[a-z][a-z0-9-]{1,79}$'),
 stage text NOT NULL CHECK(stage IN ('validation','pilot')),
 status text NOT NULL DEFAULT 'imported' CHECK(status IN ('imported','accepted','active','retired')),
 validation_id uuid REFERENCES public.career_research_datasets(id),
 fingerprint text NOT NULL UNIQUE CHECK(fingerprint ~ '^[a-f0-9]{64}$'),
 record_count integer NOT NULL CHECK(record_count IN (100,500)),
 manifest jsonb NOT NULL, preview jsonb NOT NULL, report text NOT NULL CHECK(length(report)<=16000),
 imported_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 review_note text, review_metrics jsonb, reviewed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
 CHECK((stage='validation' AND record_count=100 AND validation_id IS NULL AND status IN ('imported','accepted','retired')) OR
       (stage='pilot' AND record_count=500 AND validation_id IS NOT NULL AND status IN ('imported','active','retired')))
);
CREATE UNIQUE INDEX career_research_active_role ON public.career_research_datasets(role) WHERE status='active';
CREATE TABLE public.career_research_employers (
 dataset_id uuid NOT NULL REFERENCES public.career_research_datasets(id) ON DELETE CASCADE,
 id text NOT NULL, name text NOT NULL,
 PRIMARY KEY(dataset_id,id)
);
CREATE TABLE public.career_research_sources (
 dataset_id uuid NOT NULL REFERENCES public.career_research_datasets(id) ON DELETE CASCADE,
 id text NOT NULL, url text NOT NULL CHECK(url LIKE 'https://%'), method text NOT NULL,
 permission_evidence text NOT NULL CHECK(length(permission_evidence)>=12),
 verified_at date NOT NULL,
 PRIMARY KEY(dataset_id,id)
);
CREATE TABLE public.career_research_postings (
 dataset_id uuid NOT NULL REFERENCES public.career_research_datasets(id) ON DELETE CASCADE,
 id text NOT NULL, employer_id text NOT NULL, source_id text NOT NULL,
 title text NOT NULL, role text NOT NULL, cohort text NOT NULL CHECK(cohort IN ('internship','entry','experienced','unknown')),
 region text NOT NULL, location text NOT NULL, work_mode text NOT NULL, experience text NOT NULL,
 posted_at date, collected_at date NOT NULL, source_url text NOT NULL CHECK(source_url LIKE 'https://%'),
 status_at_collection text NOT NULL CHECK(status_at_collection IN ('open','closed','unknown')),
 skills jsonb NOT NULL CHECK(jsonb_typeof(skills)='array' AND jsonb_array_length(skills)<=30),
 requirements jsonb NOT NULL CHECK(jsonb_typeof(requirements)='array' AND jsonb_array_length(requirements)<=20),
 PRIMARY KEY(dataset_id,id),
 UNIQUE(dataset_id,source_url),
 FOREIGN KEY(dataset_id,employer_id) REFERENCES public.career_research_employers(dataset_id,id),
 FOREIGN KEY(dataset_id,source_id) REFERENCES public.career_research_sources(dataset_id,id),
 CHECK(posted_at IS NULL OR posted_at<=collected_at)
);
CREATE INDEX career_research_segments ON public.career_research_postings(dataset_id,cohort,region,posted_at);
CREATE TABLE public.career_research_reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 dataset_id uuid NOT NULL REFERENCES public.career_research_datasets(id) ON DELETE CASCADE,
 actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 action text NOT NULL CHECK(action IN ('accept-validation','activate-pilot','retire','supersede')),
 note text NOT NULL, metrics jsonb, reviewed_at timestamptz NOT NULL DEFAULT now()
);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['career_research_datasets','career_research_employers','career_research_sources','career_research_postings','career_research_reviews'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',t);
  EXECUTE format('GRANT SELECT ON public.%I TO service_role',t);
 END LOOP;
END $$;

CREATE FUNCTION public.import_career_research(p_actor uuid,p_fingerprint text,p_bundle jsonb,p_preview jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE dataset uuid; m jsonb:=p_bundle->'manifest'; stage_name text:=m->>'stage'; role_name text:=m->>'role'; parent uuid:=(m->>'validationId')::uuid; n integer;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.learning_review_staff WHERE user_id=p_actor AND can_review AND active) THEN
  RAISE SQLSTATE 'PT403' USING MESSAGE='Active reviewer access is required.';
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('cre-import:'||role_name,0));
 SELECT id INTO dataset FROM public.career_research_datasets WHERE fingerprint=p_fingerprint;
 IF FOUND THEN RETURN dataset; END IF;
 IF m->>'schemaVersion'<>'cre-1' OR stage_name NOT IN ('validation','pilot') OR jsonb_typeof(p_bundle->'postings') IS DISTINCT FROM 'array' THEN
  RAISE SQLSTATE 'PT400' USING MESSAGE='Invalid research contract.';
 END IF;
 n:=jsonb_array_length(p_bundle->'postings');
 IF (stage_name='validation' AND (n<>100 OR parent IS NOT NULL)) OR
    (stage_name='pilot' AND (n<>500 OR NOT EXISTS(SELECT 1 FROM public.career_research_datasets WHERE id=parent AND role=role_name AND stage='validation' AND status='accepted'))) THEN
  RAISE SQLSTATE 'PT409' USING MESSAGE='Accept the same-role 100-record validation dataset before importing its 500-record pilot.';
 END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_bundle->'postings') AS p WHERE p->>'role' IS DISTINCT FROM role_name) THEN
  RAISE SQLSTATE 'PT400' USING MESSAGE='Use one role family per research dataset.';
 END IF;
 INSERT INTO public.career_research_datasets(role,stage,validation_id,fingerprint,record_count,manifest,preview,report,imported_by)
 VALUES(role_name,stage_name,parent,p_fingerprint,n,m,p_preview,p_bundle->>'report',p_actor) RETURNING id INTO dataset;
 INSERT INTO public.career_research_employers(dataset_id,id,name)
 SELECT dataset,e.id,e.name FROM jsonb_to_recordset(p_bundle->'employers') AS e(id text,name text);
 INSERT INTO public.career_research_sources(dataset_id,id,url,method,permission_evidence,verified_at)
 SELECT dataset,s.id,s.url,s.method,s.permission_evidence,s.verified_at FROM jsonb_to_recordset(p_bundle->'sources') AS s(id text,url text,method text,permission_evidence text,verified_at date);
 INSERT INTO public.career_research_postings(dataset_id,id,employer_id,source_id,title,role,cohort,region,location,work_mode,experience,posted_at,collected_at,source_url,status_at_collection,skills,requirements)
 SELECT dataset,p.id,p.employer_id,p.source_id,p.title,p.role,p.cohort,p.region,p.location,p.work_mode,p.experience,p.posted_at,p.collected_at,p.source_url,p.status_at_collection,p.skills,p.requirements
 FROM jsonb_to_recordset(p_bundle->'postings') AS p(id text,employer_id text,source_id text,title text,role text,cohort text,region text,location text,work_mode text,experience text,posted_at date,collected_at date,source_url text,status_at_collection text,skills jsonb,requirements jsonb);
 RETURN dataset;
END $$;

CREATE FUNCTION public.review_career_research(p_actor uuid,p_dataset uuid,p_action text,p_note text,p_metrics jsonb)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.career_research_datasets; next_status text;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.learning_review_staff WHERE user_id=p_actor AND can_review AND active) THEN
  RAISE SQLSTATE 'PT403' USING MESSAGE='Active reviewer access is required.';
 END IF;
 IF p_note IS NULL OR length(trim(p_note))<20 OR length(p_note)>2000 THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Record the actual cross-check and audit findings.'; END IF;
 SELECT * INTO d FROM public.career_research_datasets WHERE id=p_dataset;
 IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Dataset not found.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('cre-import:'||d.role,0));
 SELECT * INTO d FROM public.career_research_datasets WHERE id=p_dataset FOR UPDATE;
 IF p_action<>'retire' AND (jsonb_typeof(p_metrics) IS DISTINCT FROM 'object' OR
    coalesce((p_metrics->>'checkedRecords')::integer,0) NOT BETWEEN 1 AND d.record_count OR
    coalesce((p_metrics->>'correctRecords')::integer,-1) NOT BETWEEN 0 AND (p_metrics->>'checkedRecords')::integer OR
    coalesce((p_metrics->>'missedSkillMentions')::integer,-1)<0 OR coalesce((p_metrics->>'falseSkillMentions')::integer,-1)<0) THEN
  RAISE SQLSTATE 'PT400' USING MESSAGE='Record actual cross-check counts before accepting a research gate.';
 END IF;
 IF p_action='accept-validation' AND d.stage='validation' AND d.status='imported' THEN next_status:='accepted';
 ELSIF p_action='activate-pilot' AND d.stage='pilot' AND d.status='imported' AND EXISTS(SELECT 1 FROM public.career_research_datasets WHERE id=d.validation_id AND status='accepted') THEN
  INSERT INTO public.career_research_reviews(dataset_id,actor_id,action,note)
  SELECT id,p_actor,'supersede','Replaced by reviewed pilot '||p_dataset::text FROM public.career_research_datasets WHERE role=d.role AND status='active';
  UPDATE public.career_research_datasets SET status='retired' WHERE role=d.role AND status='active';
  next_status:='active';
 ELSIF p_action='retire' AND d.status='active' THEN next_status:='retired';
 ELSE RAISE SQLSTATE 'PT409' USING MESSAGE='Invalid research gate transition.';
 END IF;
 UPDATE public.career_research_datasets SET status=next_status,review_note=p_note,review_metrics=CASE WHEN p_action='retire' THEN review_metrics ELSE p_metrics END,reviewed_by=p_actor,reviewed_at=clock_timestamp() WHERE id=p_dataset;
 INSERT INTO public.career_research_reviews(dataset_id,actor_id,action,note,metrics) VALUES(p_dataset,p_actor,p_action,p_note,p_metrics);
 RETURN next_status;
END $$;
REVOKE ALL ON FUNCTION public.import_career_research(uuid,text,jsonb,jsonb),public.review_career_research(uuid,uuid,text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.import_career_research(uuid,text,jsonb,jsonb),public.review_career_research(uuid,uuid,text,text,jsonb) TO service_role;
