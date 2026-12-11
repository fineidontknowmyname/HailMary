-- Filter owner-scoped authoritative activity before applying the pagination cursor.
CREATE FUNCTION public.learning_timeline_filtered(
 p_user uuid,p_before timestamptz,p_key text,p_limit integer,p_category text,p_enrollment uuid
) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH evidence AS (
  SELECT 'activity:'||a.id AS key,a.enrollment_id,a.kind,a.subject,a.occurred_at,a.detail
  FROM public.learning_activity_records a WHERE a.user_id=p_user AND a.kind<>'submit'
  UNION ALL SELECT 'attempt:'||a.id,a.enrollment_id,'attempt',a.task_id,(a.body->>'submittedAt')::timestamptz,
   jsonb_build_object('version',a.task_version,'result',a.body->'result','assistance',a.body->'assistance','mode',a.body->>'mode',
    'attemptId',a.id,'evaluator',a.body->>'evaluator','explanationStatus',a.body->>'explanationStatus','attemptKind',a.body->>'kind')
  FROM public.learning_attempt_records a WHERE a.user_id=p_user
  UNION ALL SELECT 'session:'||s.id,NULL::uuid,'study session',s.resource_id::text,coalesce(s.ended_at,s.created_at),
   jsonb_build_object('status',s.status,'minutes',s.actual_minutes,'evidence','activity only') FROM public.study_sessions s WHERE s.user_id=p_user
  UNION ALL SELECT 'completion:'||r.resource_id,NULL::uuid,'resource completion',r.resource_id::text,coalesce(r.completed_at,'epoch'::timestamptz),
   jsonb_build_object('evidence',r.evidence_type,'dateUnknown',r.completed_at IS NULL) FROM public.user_progress r WHERE r.user_id=p_user
  UNION ALL SELECT 'assessment:'||a.id,NULL::uuid,'assessment',coalesce(a.variant,a.kind),coalesce(a.completed_at,a.created_at),
   jsonb_build_object('status',a.status,'version',a.content_version,'result',a.result,'evidence',
    CASE WHEN a.kind='mcq' THEN 'objective task evaluation' ELSE 'advisory AI feedback' END) FROM public.assessment_attempts a WHERE a.user_id=p_user
 ), classified AS (
  SELECT *,CASE
   WHEN kind='attempt' THEN 'attempts'
   WHEN kind IN ('assessment','assessment-remediation') THEN 'assessments'
   WHEN kind IN ('human review requested','human rubric review','review disputed') THEN 'reviews'
   WHEN kind IN ('course-project-created','course-project-evidence','course-project-review') THEN 'projects'
   ELSE 'activity'
  END AS category FROM evidence
 )
 SELECT coalesce(jsonb_agg(to_jsonb(page) ORDER BY page.occurred_at DESC,page.key DESC),'[]'::jsonb) FROM (
  SELECT * FROM classified
   WHERE (p_category='all' OR category=p_category)
     AND (p_enrollment IS NULL OR enrollment_id=p_enrollment)
     AND (p_before IS NULL OR (occurred_at,key)<(p_before,p_key))
   ORDER BY occurred_at DESC,key DESC LIMIT greatest(1,least(p_limit,101))
 ) page;
$$;
REVOKE ALL ON FUNCTION public.learning_timeline_filtered(uuid,timestamptz,text,integer,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.learning_timeline_filtered(uuid,timestamptz,text,integer,text,uuid) TO service_role;

-- Keep the existing unfiltered RPC shape for older API deployments.
CREATE OR REPLACE FUNCTION public.learning_timeline(p_user uuid,p_before timestamptz DEFAULT NULL,p_key text DEFAULT NULL,p_limit integer DEFAULT 51)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg((row - 'category') || jsonb_build_object('detail',(row->'detail') - 'attemptKind') ORDER BY ordinal),'[]'::jsonb)
 FROM jsonb_array_elements(public.learning_timeline_filtered(p_user,p_before,p_key,p_limit,'all',NULL)) WITH ORDINALITY AS e(row,ordinal);
$$;
