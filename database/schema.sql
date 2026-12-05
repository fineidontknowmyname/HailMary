CREATE TABLE resources (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title          text NOT NULL,
  description    text,
  understanding  text,
  depth          text DEFAULT 'surface',
  type           text,
  source         text,
  link           text,
  icon           text,
  color          text,
  tags           text[],
  domains        text[],
  difficulty     text,
  format         text,
  badge          text,
  video_id       text,
  playlist_id    text,
  channel_name   text,
  thumbnail_url  text,
  file_url       text,
  file_path      text,
  content_type   text,
  status         text DEFAULT 'pending',
  submitted_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE user_profiles (
  user_id             uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username            text UNIQUE,
  name                text,
  location            text,
  bio                 text,
  github_url          text,
  linkedin_url        text,
  x_url               text,
  reddit_url          text,
  personal_website    text,
  leetcode_username   text,
  hackerrank_username text,
  weekly_goal_hours   integer DEFAULT 1,
  created_at          timestamptz DEFAULT now(),
  comfort_zone_score  integer DEFAULT 100,
  last_new_domain_at  timestamptz,
  explored_languages  text[] DEFAULT '{}',
  portfolio_theme     text DEFAULT 'editorial',
  portfolio_published boolean NOT NULL DEFAULT false
);

CREATE UNIQUE INDEX user_profiles_username_case_insensitive ON user_profiles (lower(username)) WHERE username IS NOT NULL;

CREATE TABLE user_social_links (
  id            serial PRIMARY KEY,
  user_id       uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  platform_name varchar NOT NULL,
  url           varchar NOT NULL,
  created_at    timestamptz DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE user_progress (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  resource_id         uuid,
  completed_at        timestamptz DEFAULT now(),
  challenge_completed boolean DEFAULT false,
  feynman_response    text,
  verified_by         text CHECK (verified_by IN ('ai', 'fallback')),
  UNIQUE (user_id, resource_id)
);

CREATE TABLE user_resources (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid NOT NULL REFERENCES auth.users(id),
  resource_id         uuid NOT NULL REFERENCES resources(id),
  status              text DEFAULT 'in_progress',
  total_sessions      integer DEFAULT 0,
  total_minutes_spent integer DEFAULT 0,
  last_accessed       timestamptz DEFAULT now(),
  UNIQUE (user_id, resource_id)
);

CREATE TABLE study_sessions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES auth.users(id),
  resource_id     uuid NOT NULL REFERENCES resources(id),
  planned_minutes integer NOT NULL,
  actual_minutes  integer DEFAULT 0,
  feeling         text,
  status          text DEFAULT 'active',
  created_at      timestamptz DEFAULT now(),
  ended_at        timestamptz
);

CREATE TABLE learner_knowledge_state (
  user_id           uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  topic             text NOT NULL,
  difficulty        text DEFAULT 'easy',
  solved_streak     integer DEFAULT 0,
  hard_skips        integer DEFAULT 0,
  status            text,
  source            text,
  confidence        numeric,
  last_verified_at  timestamptz,
  last_tested_at    timestamptz,
  last_struggled_at timestamptz,
  struggle_count    integer DEFAULT 0,
  last_misconception text,
  updated_at        timestamptz DEFAULT now(),
  PRIMARY KEY (user_id, topic)
);

CREATE TABLE user_paths (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  domain     text NOT NULL,
  language   text,
  level      text,
  goal       text,
  path_order text[] DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE ai_doubts (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES auth.users(id),
  resource_id  uuid NOT NULL REFERENCES resources(id),
  user_message text NOT NULL,
  ai_response  text NOT NULL,
  created_at   timestamptz DEFAULT now()
);

CREATE TABLE aptitude_questions (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category       text NOT NULL,
  question_text  text NOT NULL,
  options        jsonb NOT NULL,
  correct_answer text NOT NULL,
  created_at     timestamptz DEFAULT now()
);

CREATE TABLE mock_test_questions (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company        text NOT NULL,
  question_text  text NOT NULL,
  options        jsonb NOT NULL,
  correct_answer text NOT NULL,
  created_at     timestamptz DEFAULT now()
);

CREATE TABLE assessment_results (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  company_simulated  text,
  score              integer NOT NULL,
  total_questions    integer NOT NULL,
  time_taken_seconds integer NOT NULL,
  section_breakdown  jsonb,
  created_at         timestamptz DEFAULT now()
);

CREATE TABLE hailmary_projects (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  title                text NOT NULL,
  status               text DEFAULT 'Not Started'
                         CHECK (status IN ('Not Started', 'Ongoing', 'Finished')),
  raw_notes            text,
  public_summary       text,
  technical_challenges text,
  metrics              text,
  tech_stack           text[] DEFAULT '{}',
  github_url           text,
  live_url             text,
  sync_to_portfolio    boolean DEFAULT false,
  sync_to_resume       boolean DEFAULT true,
  created_at           timestamptz DEFAULT now()
);

CREATE TABLE hailmary_education (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  institution text NOT NULL,
  degree      text NOT NULL,
  cgpa        text,
  start_year  text,
  end_year    text,
  created_at  timestamptz DEFAULT now()
);

CREATE TABLE hailmary_experience (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  company    text NOT NULL,
  role       text NOT NULL,
  raw_notes  text,
  start_year text,
  end_year   text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE resources               ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles           ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_social_links       ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_progress           ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_resources          ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_sessions          ENABLE ROW LEVEL SECURITY;
ALTER TABLE learner_knowledge_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_paths              ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_doubts             ENABLE ROW LEVEL SECURITY;
ALTER TABLE aptitude_questions    ENABLE ROW LEVEL SECURITY;
ALTER TABLE mock_test_questions   ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessment_results    ENABLE ROW LEVEL SECURITY;
ALTER TABLE hailmary_projects     ENABLE ROW LEVEL SECURITY;
ALTER TABLE hailmary_education    ENABLE ROW LEVEL SECURITY;
ALTER TABLE hailmary_experience   ENABLE ROW LEVEL SECURITY;

CREATE POLICY resources_public_approved ON resources
  FOR SELECT TO anon, authenticated USING (status = 'approved');

CREATE POLICY profiles_owner ON user_profiles FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can manage their own links" ON user_social_links
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "users can view own progress" ON user_progress
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "users can insert own progress" ON user_progress
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "users can delete own progress" ON user_progress
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own resource tracking" ON user_resources
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own study sessions" ON study_sessions
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "users can manage own knowledge state" ON learner_knowledge_state
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "users can view own path" ON user_paths
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "users can insert own path" ON user_paths
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "users can update own path" ON user_paths
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "users can delete own path" ON user_paths
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own AI chats" ON ai_doubts
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Allow public read access for aptitude" ON aptitude_questions
  FOR SELECT USING (true);
CREATE POLICY "Allow public read access for mock tests" ON mock_test_questions
  FOR SELECT USING (true);

CREATE POLICY "Users can manage their own assessment results" ON assessment_results
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY projects_owner ON hailmary_projects FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can manage their own education" ON hailmary_education
  FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage their own experience" ON hailmary_experience
  FOR ALL USING (auth.uid() = user_id);

REVOKE ALL ON public.resources FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, title, description, understanding, depth, type, source, link, icon, color,
              tags, domains, difficulty, format, badge, video_id, playlist_id, channel_name,
              thumbnail_url, status, created_at) ON public.resources TO anon, authenticated;
GRANT ALL ON public.resources TO service_role;
REVOKE ALL ON public.user_profiles, public.hailmary_projects FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_profiles, public.hailmary_projects TO authenticated;
GRANT ALL ON public.user_profiles, public.hailmary_projects TO service_role;

CREATE VIEW public.public_profiles WITH (security_barrier = true, security_invoker = false) AS
SELECT username, name, location, bio, github_url, linkedin_url, x_url, reddit_url,
       personal_website, leetcode_username, hackerrank_username, portfolio_theme
FROM public.user_profiles
WHERE portfolio_published = true AND username IS NOT NULL;

CREATE VIEW public.public_projects WITH (security_barrier = true, security_invoker = false) AS
SELECT p.username, j.id, j.title, j.status, j.public_summary, j.metrics, j.tech_stack,
       j.github_url, j.live_url, j.created_at
FROM public.hailmary_projects j
JOIN public.user_profiles p ON p.user_id = j.user_id
WHERE p.portfolio_published = true AND p.username IS NOT NULL AND j.sync_to_portfolio = true;

ALTER VIEW public.public_profiles OWNER TO postgres;
ALTER VIEW public.public_projects OWNER TO postgres;
REVOKE ALL ON public.public_profiles, public.public_projects FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_profiles, public.public_projects TO anon, authenticated, service_role;

ALTER TABLE public.study_sessions ADD COLUMN IF NOT EXISTS request_id uuid;
ALTER TABLE public.study_sessions ADD COLUMN IF NOT EXISTS active_seconds integer NOT NULL DEFAULT 0;
ALTER TABLE public.study_sessions ADD COLUMN IF NOT EXISTS last_heartbeat_at timestamptz;
ALTER TABLE public.study_sessions ADD COLUMN IF NOT EXISTS elapsed_seconds integer;
ALTER TABLE public.study_sessions ADD COLUMN IF NOT EXISTS reported_minutes integer;
ALTER TABLE public.study_sessions ADD COLUMN IF NOT EXISTS time_source text NOT NULL DEFAULT 'legacy_unverified';
ALTER TABLE public.study_sessions ADD COLUMN IF NOT EXISTS completion_result jsonb;
CREATE UNIQUE INDEX IF NOT EXISTS study_sessions_request_key ON public.study_sessions(user_id, request_id) WHERE request_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS study_sessions_open_owner ON public.study_sessions(user_id, created_at) WHERE status IN ('active', 'paused');

REVOKE ALL ON public.study_sessions, public.user_resources FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.study_sessions, public.user_resources TO authenticated;
GRANT ALL ON public.study_sessions, public.user_resources TO service_role;
DO $$ DECLARE policy_row record; BEGIN
  FOR policy_row IN SELECT tablename, policyname FROM pg_policies
    WHERE schemaname='public' AND tablename IN ('study_sessions','user_resources')
  LOOP EXECUTE format('DROP POLICY %I ON public.%I', policy_row.policyname, policy_row.tablename); END LOOP;
END $$;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_resources ENABLE ROW LEVEL SECURITY;
CREATE POLICY study_sessions_owner_read ON public.study_sessions FOR SELECT TO authenticated USING (auth.uid()=user_id);
CREATE POLICY user_resources_owner_read ON public.user_resources FOR SELECT TO authenticated USING (auth.uid()=user_id);

CREATE OR REPLACE FUNCTION public.transition_study_session(
  p_user uuid, p_action text, p_session uuid DEFAULT NULL, p_resource uuid DEFAULT NULL,
  p_plan integer DEFAULT NULL, p_request uuid DEFAULT NULL, p_feeling text DEFAULT NULL,
  p_reported integer DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  s public.study_sessions%ROWTYPE;
  v_now timestamptz := clock_timestamp();
  v_delta integer := 0;
  v_elapsed integer;
  v_count integer;
  v_minutes integer;
  v_result jsonb;
BEGIN
  IF p_user IS NULL OR p_action IS NULL OR p_action NOT IN ('start','heartbeat','pause','resume','complete','abandon') THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE='Invalid session operation.';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text, 114));
  v_now := clock_timestamp();
  IF p_action='start' THEN
    IF p_request IS NULL OR p_resource IS NULL OR p_plan IS NULL OR p_plan NOT BETWEEN 1 AND 1440 THEN
      RAISE SQLSTATE 'PT400' USING MESSAGE='A request key, resource, and valid plan are required.';
    END IF;
    SELECT * INTO s FROM public.study_sessions WHERE user_id=p_user AND request_id=p_request;
    IF FOUND THEN
      IF s.resource_id<>p_resource OR s.planned_minutes<>p_plan THEN
        RAISE SQLSTATE 'PT409' USING MESSAGE='This request key belongs to a different session request.';
      END IF;
      RETURN to_jsonb(s);
    END IF;
    IF EXISTS (SELECT 1 FROM public.study_sessions WHERE user_id=p_user AND status IN ('active','paused')) THEN
      RAISE SQLSTATE 'PT409' USING MESSAGE='Resume or end your existing session before starting another.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.resources WHERE id=p_resource AND status='approved') THEN
      RAISE SQLSTATE 'PT400' USING MESSAGE='This resource is not available in the library.';
    END IF;
    INSERT INTO public.user_resources(user_id,resource_id,last_accessed)
      VALUES(p_user,p_resource,v_now)
      ON CONFLICT(user_id,resource_id) DO UPDATE SET last_accessed=excluded.last_accessed;
    INSERT INTO public.study_sessions(user_id,resource_id,planned_minutes,request_id,status,created_at,last_heartbeat_at,time_source)
      VALUES(p_user,p_resource,p_plan,p_request,'active',v_now,v_now,'server_tracked_v1') RETURNING * INTO s;
    RETURN to_jsonb(s);
  END IF;

  SELECT * INTO s FROM public.study_sessions WHERE id=p_session AND user_id=p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Session not found.'; END IF;
  IF p_resource IS NOT NULL AND s.resource_id<>p_resource THEN
    RAISE SQLSTATE 'PT409' USING MESSAGE='Session and resource do not match.';
  END IF;
  IF s.status IN ('completed','abandoned') THEN
    IF p_action IN ('complete','abandon') AND s.completion_result IS NOT NULL THEN RETURN s.completion_result; END IF;
    RAISE SQLSTATE 'PT409' USING MESSAGE='This session has already ended; its historical record is unchanged.';
  END IF;
  IF s.status NOT IN ('active','paused') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='This session cannot be changed.'; END IF;

  v_elapsed := least(2147483647, greatest(0, floor(extract(epoch FROM v_now-s.created_at))))::integer;
  IF s.status='active' AND s.last_heartbeat_at IS NOT NULL
     AND v_now-s.last_heartbeat_at <= interval '90 seconds' THEN
    v_delta := least(60, greatest(0, floor(extract(epoch FROM v_now-s.last_heartbeat_at))))::integer;
  END IF;
  IF p_action='resume' THEN
    IF EXISTS (SELECT 1 FROM public.study_sessions other WHERE other.user_id=p_user AND other.id<>s.id
      AND other.status='active' AND other.last_heartbeat_at>=v_now-interval '90 seconds') THEN
      RAISE SQLSTATE 'PT409' USING MESSAGE='Pause your other active session before resuming this one.';
    END IF;
    IF s.status='paused' OR s.last_heartbeat_at IS NULL OR v_now-s.last_heartbeat_at>interval '90 seconds' THEN
      s.status := 'active'; s.last_heartbeat_at := v_now;
    END IF;
  ELSE
    s.active_seconds := least(v_elapsed, 86400, s.active_seconds+v_delta);
    IF p_action='pause' OR (p_action='heartbeat' AND
       (s.last_heartbeat_at IS NULL OR v_now-s.last_heartbeat_at>interval '90 seconds')) THEN s.status:='paused'; END IF;
    s.last_heartbeat_at := v_now;
  END IF;

  IF p_action IN ('complete','abandon') THEN
    IF p_action='complete' AND (p_feeling IS NULL OR p_feeling NOT IN ('great','neutral','stuck')) THEN
      RAISE SQLSTATE 'PT400' USING MESSAGE='Choose a valid session reflection.';
    END IF;
    IF p_reported IS NOT NULL AND (p_reported<0 OR p_reported>1440 OR p_reported>v_elapsed/60) THEN
      RAISE SQLSTATE 'PT400' USING MESSAGE='Reported active minutes cannot exceed elapsed session time.';
    END IF;
    s.status := CASE WHEN p_action='complete' THEN 'completed' ELSE 'abandoned' END;
    s.ended_at := v_now; s.elapsed_seconds := v_elapsed; s.reported_minutes := p_reported;
    s.actual_minutes := CASE WHEN p_action='complete' THEN s.active_seconds/60 ELSE 0 END;
    s.feeling := CASE WHEN p_action='complete' THEN p_feeling ELSE NULL END;
    IF p_action='complete' THEN
      INSERT INTO public.user_resources(user_id,resource_id,total_sessions,total_minutes_spent,last_accessed)
        VALUES(p_user,s.resource_id,1,s.actual_minutes,v_now)
        ON CONFLICT(user_id,resource_id) DO UPDATE SET
          total_sessions=coalesce(public.user_resources.total_sessions,0)+1,
          total_minutes_spent=coalesce(public.user_resources.total_minutes_spent,0)+excluded.total_minutes_spent,
          last_accessed=excluded.last_accessed
        RETURNING total_sessions,total_minutes_spent INTO v_count,v_minutes;
      IF s.feeling='stuck' THEN
        INSERT INTO public.learner_knowledge_state(user_id,topic,status,source,last_struggled_at,struggle_count,updated_at)
          SELECT p_user,topic,'weak','struggle',v_now,1,v_now FROM (
            SELECT DISTINCT lower(btrim(t)) AS topic FROM public.resources r,
              unnest(coalesce(r.tags,ARRAY[]::text[]) || coalesce(r.domains,ARRAY[]::text[])) t
            WHERE r.id=s.resource_id AND btrim(t)<>''
          ) topics ORDER BY topic
          ON CONFLICT(user_id,topic) DO UPDATE SET status='weak',source='struggle',last_struggled_at=excluded.last_struggled_at,
            struggle_count=coalesce(public.learner_knowledge_state.struggle_count,0)+1,updated_at=excluded.updated_at;
      END IF;
    ELSE
      SELECT total_sessions,total_minutes_spent INTO v_count,v_minutes FROM public.user_resources WHERE user_id=p_user AND resource_id=s.resource_id;
    END IF;
    v_result := jsonb_build_object('sessionId',s.id,'resourceId',s.resource_id,'status',s.status,
      'actualMinutes',s.actual_minutes,'elapsedMinutes',v_elapsed/60,'reportedMinutes',s.reported_minutes,
      'timeSource',s.time_source,'totalSessions',coalesce(v_count,0),'totalMinutes',coalesce(v_minutes,0),
      'isMilestone',p_action='complete' AND coalesce(v_count,0)>0 AND v_count%5=0,'needsAITutor',p_action='complete' AND s.feeling='stuck');
    s.completion_result := v_result;
  END IF;

  UPDATE public.study_sessions SET status=s.status,active_seconds=s.active_seconds,last_heartbeat_at=s.last_heartbeat_at,
    ended_at=s.ended_at,elapsed_seconds=s.elapsed_seconds,reported_minutes=s.reported_minutes,
    actual_minutes=s.actual_minutes,feeling=s.feeling,completion_result=s.completion_result WHERE id=s.id;
  RETURN coalesce(v_result,to_jsonb(s));
END $$;

REVOKE ALL ON FUNCTION public.transition_study_session(uuid,text,uuid,uuid,integer,uuid,text,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transition_study_session(uuid,text,uuid,uuid,integer,uuid,text,integer) TO service_role;
NOTIFY pgrst, 'reload schema';

CREATE TABLE public.assessment_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  request_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('mcq','reflection')),
  variant text,
  resource_id uuid REFERENCES public.resources(id),
  content_version text NOT NULL,
  rubric_version text NOT NULL,
  questions jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','evaluating','completed','expired')),
  submitted_answers jsonb,
  completed_at timestamptz,
  result jsonb,
  evaluation_token uuid,
  lease_until timestamptz,
  UNIQUE(user_id,request_id)
);
CREATE TABLE public.assessment_secrets (
  attempt_id uuid PRIMARY KEY REFERENCES public.assessment_attempts(id) ON DELETE CASCADE,
  secret jsonb NOT NULL
);
CREATE INDEX assessment_attempts_owner_status ON public.assessment_attempts(user_id,kind,status);
ALTER TABLE public.assessment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_secrets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.assessment_attempts,public.assessment_secrets FROM PUBLIC,anon,authenticated;
GRANT SELECT(id,user_id,request_id,kind,variant,resource_id,content_version,rubric_version,questions,created_at,expires_at,status,submitted_answers,completed_at,result) ON public.assessment_attempts TO authenticated;
GRANT ALL ON public.assessment_attempts,public.assessment_secrets TO service_role;
CREATE POLICY assessment_attempt_owner_read ON public.assessment_attempts FOR SELECT TO authenticated USING(auth.uid()=user_id);

ALTER TABLE public.assessment_results ADD COLUMN IF NOT EXISTS attempt_id uuid REFERENCES public.assessment_attempts(id);
ALTER TABLE public.assessment_results ADD COLUMN IF NOT EXISTS evidence_type text NOT NULL DEFAULT 'legacy_unverified';
CREATE UNIQUE INDEX IF NOT EXISTS assessment_result_attempt ON public.assessment_results(attempt_id) WHERE attempt_id IS NOT NULL;
ALTER TABLE public.user_progress ADD COLUMN IF NOT EXISTS evidence_type text NOT NULL DEFAULT 'legacy_unverified';
ALTER TABLE public.user_progress ADD COLUMN IF NOT EXISTS evidence_id uuid;
ALTER TABLE public.learner_knowledge_state ADD COLUMN IF NOT EXISTS evidence_type text NOT NULL DEFAULT 'legacy_unverified';
ALTER TABLE public.learner_knowledge_state ADD COLUMN IF NOT EXISTS evidence_id uuid;

REVOKE ALL ON public.aptitude_questions,public.mock_test_questions FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.aptitude_questions,public.mock_test_questions TO service_role;
REVOKE ALL ON public.assessment_results,public.user_progress,public.learner_knowledge_state FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.assessment_results,public.user_progress,public.learner_knowledge_state TO authenticated;
GRANT ALL ON public.assessment_results,public.user_progress,public.learner_knowledge_state TO service_role;
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT tablename,policyname FROM pg_policies WHERE schemaname='public'
    AND tablename IN ('assessment_results','user_progress','learner_knowledge_state','aptitude_questions','mock_test_questions')
  LOOP EXECUTE format('DROP POLICY %I ON public.%I',p.policyname,p.tablename); END LOOP;
END $$;
CREATE POLICY assessment_results_owner_read ON public.assessment_results FOR SELECT TO authenticated USING(auth.uid()=user_id);
CREATE POLICY progress_owner_read ON public.user_progress FOR SELECT TO authenticated USING(auth.uid()=user_id);
CREATE POLICY knowledge_owner_read ON public.learner_knowledge_state FOR SELECT TO authenticated USING(auth.uid()=user_id);

CREATE FUNCTION public.begin_assessment(p_user uuid,p_request uuid,p_kind text,p_variant text,p_resource uuid,p_version text,p_questions jsonb,p_secret jsonb,p_duration integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.assessment_attempts%ROWTYPE; v_now timestamptz:=clock_timestamp(); BEGIN
  IF p_user IS NULL OR p_request IS NULL OR p_kind IS NULL OR p_kind NOT IN ('mcq','reflection') OR p_duration NOT BETWEEN 1 AND 86400
    OR p_questions IS NULL OR jsonb_typeof(p_questions)<>'array' OR jsonb_array_length(p_questions) NOT BETWEEN 1 AND 1000 THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE='Invalid assessment definition.';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text,115));
  IF p_kind='reflection' THEN
    UPDATE public.assessment_attempts SET status='expired',completed_at=clock_timestamp(),
      result=jsonb_build_object('attemptId',id,'passed',false,'verifiedBy','fallback','evidenceType','ungraded_expired','feedback','This reflection expired without a review.')
      WHERE user_id=p_user AND kind='reflection' AND resource_id=p_resource AND status IN ('open','evaluating') AND expires_at<clock_timestamp();
  END IF;
  SELECT * INTO a FROM public.assessment_attempts WHERE user_id=p_user AND request_id=p_request;
  IF FOUND AND (a.kind<>p_kind OR a.variant IS DISTINCT FROM p_variant OR a.resource_id IS DISTINCT FROM p_resource) THEN
    RAISE SQLSTATE 'PT409' USING MESSAGE='This request key belongs to another assessment.';
  END IF;
  IF NOT FOUND THEN
    SELECT * INTO a FROM public.assessment_attempts WHERE user_id=p_user AND kind=p_kind
      AND variant IS NOT DISTINCT FROM p_variant AND resource_id IS NOT DISTINCT FROM p_resource
      AND status IN ('open','evaluating') ORDER BY created_at LIMIT 1;
  END IF;
  IF a.id IS NULL THEN
    INSERT INTO public.assessment_attempts(user_id,request_id,kind,variant,resource_id,content_version,rubric_version,questions,expires_at)
      VALUES(p_user,p_request,p_kind,p_variant,p_resource,p_version,
        CASE WHEN p_kind='mcq' THEN 'single-choice-v1-grace15' ELSE 'ai-reflection-v1' END,p_questions,v_now+make_interval(secs=>p_duration)) RETURNING * INTO a;
    INSERT INTO public.assessment_secrets(attempt_id,secret) VALUES(a.id,p_secret);
  END IF;
  RETURN jsonb_build_object('attemptId',a.id,'ownerId',a.user_id,'kind',a.kind,'variant',a.variant,'resourceId',a.resource_id,
    'contentVersion',a.content_version,'rubricVersion',a.rubric_version,'questions',a.questions,'expiresAt',a.expires_at,
    'remainingSeconds',greatest(0,ceil(extract(epoch FROM a.expires_at-clock_timestamp())))::integer,'result',a.result,
    'submittedResponse',CASE WHEN a.kind='reflection' THEN a.submitted_answers->>'response' ELSE NULL END);
END $$;

CREATE FUNCTION public.submit_objective_attempt(p_user uuid,p_attempt uuid,p_answers jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.assessment_attempts%ROWTYPE; k jsonb; q jsonb; answer jsonb; correct_index integer; selected integer;
  total integer; correct integer:=0; seconds integer; graded jsonb:='[]'; sections jsonb; outcome jsonb; expired boolean; v_now timestamptz:=clock_timestamp(); BEGIN
  SELECT * INTO a FROM public.assessment_attempts WHERE id=p_attempt AND user_id=p_user AND kind='mcq' FOR UPDATE;
  IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Assessment attempt not found.'; END IF;
  IF a.result IS NOT NULL THEN RETURN a.result; END IF;
  IF a.status<>'open' THEN RAISE SQLSTATE 'PT409' USING MESSAGE='This attempt is not open for submission.'; END IF;
  total:=jsonb_array_length(a.questions);
  IF p_answers IS NULL OR jsonb_typeof(p_answers)<>'array' OR jsonb_array_length(p_answers)<>total
     OR (SELECT count(DISTINCT x->>'questionId') FROM jsonb_array_elements(p_answers) x)<>total THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE='Submit each question exactly once.';
  END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_answers) x WHERE
    NOT EXISTS(SELECT 1 FROM jsonb_array_elements(a.questions) t WHERE t->>'id'=x->>'questionId') OR
    (x->'selectedOptionIndex' IS DISTINCT FROM 'null'::jsonb AND
      (coalesce(x->>'selectedOptionIndex','') !~ '^(-1|[0-9]+)$'))) THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE='Answers contain an unknown question or invalid option.';
  END IF;
  SELECT secret INTO k FROM public.assessment_secrets WHERE attempt_id=a.id;
  IF k IS NULL THEN RAISE EXCEPTION 'ASSESSMENT_KEY_UNAVAILABLE'; END IF;
  expired:=v_now>a.expires_at+interval '15 seconds';
  seconds:=least(extract(epoch FROM a.expires_at-a.created_at),greatest(0,floor(extract(epoch FROM v_now-a.created_at))))::integer;
  FOR q IN SELECT value FROM jsonb_array_elements(a.questions) LOOP
    SELECT x INTO answer FROM jsonb_array_elements(p_answers) x WHERE x->>'questionId'=q->>'id';
    selected:=coalesce((answer->>'selectedOptionIndex')::integer,-1);
    IF selected>=jsonb_array_length(q->'options') THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Selected option is outside the question options.'; END IF;
    correct_index:=(k->(q->>'id')->>'correctAnswerIndex')::integer;
    IF correct_index IS NULL OR correct_index<0 OR correct_index>=jsonb_array_length(q->'options') THEN RAISE EXCEPTION 'ASSESSMENT_KEY_INVALID'; END IF;
    IF expired THEN selected:=-1; END IF;
    IF selected=correct_index THEN correct:=correct+1; END IF;
    graded:=graded||jsonb_build_array(jsonb_build_object('questionId',q->>'id','questionText',q->>'question_text','options',q->'options',
      'selectedOptionIndex',selected,'correctAnswerIndex',correct_index,'isCorrect',selected=correct_index,
      'explanation',k->(q->>'id')->>'explanation','section',q->>'section'));
  END LOOP;
  SELECT jsonb_agg(jsonb_build_object('section',section,'total',n,'correct',c,'score',round(c*100.0/n)) ORDER BY section)
    INTO sections FROM (SELECT x->>'section' section,count(*) n,count(*) FILTER(WHERE (x->>'isCorrect')::boolean) c FROM jsonb_array_elements(graded) x GROUP BY x->>'section') t;
  outcome:=jsonb_build_object('attemptId',a.id,'contentVersion',a.content_version,'rubricVersion',a.rubric_version,'evaluator','postgres/single-choice-v1',
    'evidenceType',CASE WHEN expired THEN 'ungraded_expired' ELSE 'server_graded' END,
    'totalQuestions',total,'totalCorrect',correct,'percentageScore',round(correct*100.0/total),'timeTakenSeconds',seconds,'sectionBreakdowns',sections,'gradedAnswers',graded);
  INSERT INTO public.assessment_results(user_id,company_simulated,score,total_questions,time_taken_seconds,section_breakdown,attempt_id,evidence_type)
    VALUES(p_user,a.variant,correct,total,seconds,sections,a.id,CASE WHEN expired THEN 'ungraded_expired' ELSE 'server_graded' END);
  IF NOT expired THEN
    INSERT INTO public.learner_knowledge_state(user_id,topic,status,source,confidence,last_tested_at,updated_at,evidence_type,evidence_id)
      SELECT p_user,lower(x->>'section'),CASE WHEN (x->>'score')::numeric>=60 THEN 'practiced' ELSE 'weak' END,
        'assessment',(x->>'score')::numeric,v_now,v_now,'server_graded',a.id FROM jsonb_array_elements(sections) x
      ON CONFLICT(user_id,topic) DO UPDATE SET status=excluded.status,source=excluded.source,confidence=excluded.confidence,
        last_tested_at=excluded.last_tested_at,updated_at=excluded.updated_at,evidence_type=excluded.evidence_type,evidence_id=excluded.evidence_id;
  END IF;
  UPDATE public.assessment_attempts SET status=CASE WHEN expired THEN 'expired' ELSE 'completed' END,submitted_answers=p_answers,completed_at=v_now,result=outcome WHERE id=a.id;
  RETURN outcome;
END $$;

CREATE FUNCTION public.claim_reflection(p_user uuid,p_attempt uuid,p_response text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.assessment_attempts%ROWTYPE; private jsonb; token uuid; BEGIN
  SELECT * INTO a FROM public.assessment_attempts WHERE id=p_attempt AND user_id=p_user AND kind='reflection' FOR UPDATE;
  IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Reflection attempt not found.'; END IF;
  IF a.result IS NOT NULL THEN RETURN jsonb_build_object('result',a.result); END IF;
  IF p_response IS NULL OR length(btrim(p_response)) NOT BETWEEN 1 AND 2000 THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Provide a response of at most 2000 characters.'; END IF;
  IF a.submitted_answers IS NOT NULL AND a.submitted_answers->>'response'<>p_response THEN RAISE SQLSTATE 'PT409' USING MESSAGE='This submitted response cannot be replaced; start a new reflection.'; END IF;
  IF a.status='evaluating' AND a.lease_until>clock_timestamp() THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Feedback is already being prepared. Retry shortly.'; END IF;
  IF clock_timestamp()>a.expires_at THEN RAISE SQLSTATE 'PT409' USING MESSAGE='This reflection has expired; discard it before starting again.'; END IF;
  SELECT secret INTO private FROM public.assessment_secrets WHERE attempt_id=a.id;
  token:=gen_random_uuid();
  UPDATE public.assessment_attempts SET status='evaluating',submitted_answers=jsonb_build_object('response',p_response),evaluation_token=token,lease_until=clock_timestamp()+interval '2 minutes' WHERE id=a.id;
  RETURN jsonb_build_object('token',token,'context',private->'context','challenge',a.questions->0->>'question_text','response',p_response);
END $$;

CREATE FUNCTION public.finish_reflection(p_user uuid,p_attempt uuid,p_token uuid,p_evaluation jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.assessment_attempts%ROWTYPE; outcome jsonb; assessed boolean; passed boolean; v_now timestamptz:=clock_timestamp(); BEGIN
  SELECT * INTO a FROM public.assessment_attempts WHERE id=p_attempt AND user_id=p_user AND kind='reflection' FOR UPDATE;
  IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Reflection attempt not found.'; END IF;
  IF a.result IS NOT NULL THEN RETURN a.result; END IF;
  IF a.status<>'evaluating' OR a.evaluation_token IS DISTINCT FROM p_token THEN RAISE SQLSTATE 'PT409' USING MESSAGE='This review claim is no longer current.'; END IF;
  assessed:=p_evaluation->>'verifiedBy'='ai';
  passed:=assessed AND coalesce((p_evaluation->>'passed')::boolean,false);
  outcome:=jsonb_build_object('attemptId',a.id,'passed',coalesce(passed,false),'feedback',p_evaluation->>'feedback',
    'verifiedBy',CASE WHEN assessed THEN 'ai' ELSE 'fallback' END,'evidenceType',CASE WHEN assessed THEN 'ai_reviewed' ELSE 'ungraded_fallback' END,
    'misconception',p_evaluation->'misconception','rubricVersion',a.rubric_version,'evaluator',p_evaluation->>'evaluator');
  IF passed THEN
    INSERT INTO public.user_progress(user_id,resource_id,completed_at,challenge_completed,feynman_response,verified_by,evidence_type,evidence_id)
      VALUES(p_user,a.resource_id,v_now,true,a.submitted_answers->>'response','ai','ai_reviewed',a.id)
      ON CONFLICT(user_id,resource_id) DO UPDATE SET completed_at=excluded.completed_at,challenge_completed=true,
        feynman_response=excluded.feynman_response,verified_by='ai',evidence_type='ai_reviewed',evidence_id=a.id;
  END IF;
  IF assessed THEN
    INSERT INTO public.learner_knowledge_state(user_id,topic,status,source,last_tested_at,updated_at,evidence_type,evidence_id)
      SELECT p_user,topic,CASE WHEN passed THEN 'ai_reviewed' ELSE 'weak' END,'feynman',v_now,v_now,'ai_reviewed',a.id FROM (
        SELECT DISTINCT lower(btrim(t)) topic FROM public.resources r,unnest(coalesce(r.tags,ARRAY[]::text[])||coalesce(r.domains,ARRAY[]::text[])) t
        WHERE r.id=a.resource_id AND btrim(t)<>''
      ) topics ORDER BY topic
      ON CONFLICT(user_id,topic) DO UPDATE SET status=excluded.status,source=excluded.source,last_tested_at=excluded.last_tested_at,
        updated_at=excluded.updated_at,evidence_type=excluded.evidence_type,evidence_id=a.id
      WHERE public.learner_knowledge_state.evidence_type<>'server_graded';
  END IF;
  UPDATE public.assessment_attempts SET status='completed',result=outcome,completed_at=v_now,lease_until=NULL WHERE id=a.id;
  RETURN outcome;
END $$;

CREATE FUNCTION public.set_resource_completion(p_user uuid,p_resource uuid,p_complete boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
  IF p_complete THEN
    IF NOT EXISTS(SELECT 1 FROM public.resources WHERE id=p_resource AND status='approved') THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Resource not available.'; END IF;
    INSERT INTO public.user_progress(user_id,resource_id,completed_at,challenge_completed,evidence_type)
      VALUES(p_user,p_resource,clock_timestamp(),false,'self_reported') ON CONFLICT(user_id,resource_id) DO NOTHING;
  ELSE DELETE FROM public.user_progress WHERE user_id=p_user AND resource_id=p_resource;
  END IF;
END $$;

REVOKE ALL ON FUNCTION public.begin_assessment(uuid,uuid,text,text,uuid,text,jsonb,jsonb,integer),public.submit_objective_attempt(uuid,uuid,jsonb),
  public.claim_reflection(uuid,uuid,text),public.finish_reflection(uuid,uuid,uuid,jsonb),public.set_resource_completion(uuid,uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.begin_assessment(uuid,uuid,text,text,uuid,text,jsonb,jsonb,integer),public.submit_objective_attempt(uuid,uuid,jsonb),
  public.claim_reflection(uuid,uuid,text),public.finish_reflection(uuid,uuid,uuid,jsonb),public.set_resource_completion(uuid,uuid,boolean) TO service_role;
NOTIFY pgrst,'reload schema';

CREATE OR REPLACE FUNCTION public.transition_study_session(
  p_user uuid, p_action text, p_session uuid DEFAULT NULL, p_resource uuid DEFAULT NULL,
  p_plan integer DEFAULT NULL, p_request uuid DEFAULT NULL, p_feeling text DEFAULT NULL,
  p_reported integer DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  s public.study_sessions%ROWTYPE;
  v_now timestamptz := clock_timestamp();
  v_delta integer := 0;
  v_elapsed integer;
  v_count integer;
  v_minutes integer;
  v_result jsonb;
BEGIN
  IF p_user IS NULL OR p_action IS NULL OR p_action NOT IN ('start','heartbeat','pause','resume','complete','abandon') THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE='Invalid session operation.';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text, 114));
  v_now := clock_timestamp();
  IF p_action='start' THEN
    IF p_request IS NULL OR p_resource IS NULL OR p_plan IS NULL OR p_plan NOT BETWEEN 1 AND 1440 THEN
      RAISE SQLSTATE 'PT400' USING MESSAGE='A request key, resource, and valid plan are required.';
    END IF;
    SELECT * INTO s FROM public.study_sessions WHERE user_id=p_user AND request_id=p_request;
    IF FOUND THEN
      IF s.resource_id<>p_resource OR s.planned_minutes<>p_plan THEN
        RAISE SQLSTATE 'PT409' USING MESSAGE='This request key belongs to a different session request.';
      END IF;
      RETURN to_jsonb(s);
    END IF;
    IF EXISTS (SELECT 1 FROM public.study_sessions WHERE user_id=p_user AND status IN ('active','paused')) THEN
      RAISE SQLSTATE 'PT409' USING MESSAGE='Resume or end your existing session before starting another.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.resources WHERE id=p_resource AND status='approved') THEN
      RAISE SQLSTATE 'PT400' USING MESSAGE='This resource is not available in the library.';
    END IF;
    INSERT INTO public.user_resources(user_id,resource_id,last_accessed)
      VALUES(p_user,p_resource,v_now)
      ON CONFLICT(user_id,resource_id) DO UPDATE SET last_accessed=excluded.last_accessed;
    INSERT INTO public.study_sessions(user_id,resource_id,planned_minutes,request_id,status,created_at,last_heartbeat_at,time_source)
      VALUES(p_user,p_resource,p_plan,p_request,'active',v_now,v_now,'server_tracked_v1') RETURNING * INTO s;
    RETURN to_jsonb(s);
  END IF;

  SELECT * INTO s FROM public.study_sessions WHERE id=p_session AND user_id=p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Session not found.'; END IF;
  IF p_resource IS NOT NULL AND s.resource_id<>p_resource THEN
    RAISE SQLSTATE 'PT409' USING MESSAGE='Session and resource do not match.';
  END IF;
  IF s.status IN ('completed','abandoned') THEN
    IF p_action IN ('complete','abandon') AND s.completion_result IS NOT NULL THEN RETURN s.completion_result; END IF;
    RAISE SQLSTATE 'PT409' USING MESSAGE='This session has already ended; its historical record is unchanged.';
  END IF;
  IF s.status NOT IN ('active','paused') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='This session cannot be changed.'; END IF;

  v_elapsed := least(2147483647, greatest(0, floor(extract(epoch FROM v_now-s.created_at))))::integer;
  IF s.status='active' AND s.last_heartbeat_at IS NOT NULL
     AND v_now-s.last_heartbeat_at <= interval '90 seconds' THEN
    v_delta := least(60, greatest(0, floor(extract(epoch FROM v_now-s.last_heartbeat_at))))::integer;
  END IF;
  IF p_action='resume' THEN
    IF EXISTS (SELECT 1 FROM public.study_sessions other WHERE other.user_id=p_user AND other.id<>s.id
      AND other.status='active' AND other.last_heartbeat_at>=v_now-interval '90 seconds') THEN
      RAISE SQLSTATE 'PT409' USING MESSAGE='Pause your other active session before resuming this one.';
    END IF;
    IF s.status='paused' OR s.last_heartbeat_at IS NULL OR v_now-s.last_heartbeat_at>interval '90 seconds' THEN
      s.status := 'active'; s.last_heartbeat_at := v_now;
    END IF;
  ELSE
    s.active_seconds := least(v_elapsed, 86400, s.active_seconds+v_delta);
    IF p_action='pause' OR (p_action='heartbeat' AND
       (s.last_heartbeat_at IS NULL OR v_now-s.last_heartbeat_at>interval '90 seconds')) THEN s.status:='paused'; END IF;
    s.last_heartbeat_at := v_now;
  END IF;

  IF p_action IN ('complete','abandon') THEN
    IF p_action='complete' AND (p_feeling IS NULL OR p_feeling NOT IN ('great','neutral','stuck')) THEN
      RAISE SQLSTATE 'PT400' USING MESSAGE='Choose a valid session reflection.';
    END IF;
    IF p_reported IS NOT NULL AND (p_reported<0 OR p_reported>1440 OR p_reported>v_elapsed/60) THEN
      RAISE SQLSTATE 'PT400' USING MESSAGE='Reported active minutes cannot exceed elapsed session time.';
    END IF;
    s.status := CASE WHEN p_action='complete' THEN 'completed' ELSE 'abandoned' END;
    s.ended_at := v_now; s.elapsed_seconds := v_elapsed; s.reported_minutes := p_reported;
    s.actual_minutes := CASE WHEN p_action='complete' THEN s.active_seconds/60 ELSE 0 END;
    s.feeling := CASE WHEN p_action='complete' THEN p_feeling ELSE NULL END;
    IF p_action='complete' THEN
      INSERT INTO public.user_resources(user_id,resource_id,total_sessions,total_minutes_spent,last_accessed)
        VALUES(p_user,s.resource_id,1,s.actual_minutes,v_now)
        ON CONFLICT(user_id,resource_id) DO UPDATE SET
          total_sessions=coalesce(public.user_resources.total_sessions,0)+1,
          total_minutes_spent=coalesce(public.user_resources.total_minutes_spent,0)+excluded.total_minutes_spent,
          last_accessed=excluded.last_accessed
        RETURNING total_sessions,total_minutes_spent INTO v_count,v_minutes;
      IF s.feeling='stuck' THEN
        INSERT INTO public.learner_knowledge_state(user_id,topic,status,source,last_struggled_at,struggle_count,updated_at,evidence_type,evidence_id)
          SELECT p_user,topic,'weak','struggle',v_now,1,v_now,'self_reported',s.id FROM (
            SELECT DISTINCT lower(btrim(t)) AS topic FROM public.resources r,
              unnest(coalesce(r.tags,ARRAY[]::text[]) || coalesce(r.domains,ARRAY[]::text[])) t
            WHERE r.id=s.resource_id AND btrim(t)<>''
          ) topics ORDER BY topic
          ON CONFLICT(user_id,topic) DO UPDATE SET status='weak',source='struggle',last_struggled_at=excluded.last_struggled_at,
            struggle_count=coalesce(public.learner_knowledge_state.struggle_count,0)+1,updated_at=excluded.updated_at,evidence_type=excluded.evidence_type,evidence_id=excluded.evidence_id;
      END IF;
    ELSE
      SELECT total_sessions,total_minutes_spent INTO v_count,v_minutes FROM public.user_resources WHERE user_id=p_user AND resource_id=s.resource_id;
    END IF;
    v_result := jsonb_build_object('sessionId',s.id,'resourceId',s.resource_id,'status',s.status,
      'actualMinutes',s.actual_minutes,'elapsedMinutes',v_elapsed/60,'reportedMinutes',s.reported_minutes,
      'timeSource',s.time_source,'totalSessions',coalesce(v_count,0),'totalMinutes',coalesce(v_minutes,0),
      'isMilestone',p_action='complete' AND coalesce(v_count,0)>0 AND v_count%5=0,'needsAITutor',p_action='complete' AND s.feeling='stuck');
    s.completion_result := v_result;
  END IF;

  UPDATE public.study_sessions SET status=s.status,active_seconds=s.active_seconds,last_heartbeat_at=s.last_heartbeat_at,
    ended_at=s.ended_at,elapsed_seconds=s.elapsed_seconds,reported_minutes=s.reported_minutes,
    actual_minutes=s.actual_minutes,feeling=s.feeling,completion_result=s.completion_result WHERE id=s.id;
  RETURN coalesce(v_result,to_jsonb(s));
END $$;

ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS legacy_type text;
ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS legacy_depth text;
ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS curation jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(curation)='object' AND octet_length(curation::text)<=16384);
WITH reviewed_map(old_value,new_value) AS (VALUES
('course','course'),
('doc','doc'),
('video','video'),
('practice','practice'),
('project','project'),
('roadmap','roadmap'),
('interview','interview'),
('opensource','opensource'),
('documentation','doc'),
('docs','doc'),
('open-source','opensource'),
('open source','opensource'),
('road map','roadmap')
)
UPDATE public.resources r SET legacy_type=coalesce(r.legacy_type,r.type), type=m.new_value
FROM reviewed_map m WHERE lower(btrim(r.type))=m.old_value AND r.type IS DISTINCT FROM m.new_value;
UPDATE public.resources SET legacy_depth=coalesce(legacy_depth,depth), depth=lower(btrim(depth))
WHERE lower(btrim(depth)) IN ('surface','guided','deep','foundational') AND depth IS DISTINCT FROM lower(btrim(depth));
GRANT SELECT (legacy_type,legacy_depth,curation) ON public.resources TO anon,authenticated;
CREATE TABLE public.resource_link_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id uuid NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  request_id uuid NOT NULL,
  reason text NOT NULL CHECK (reason IN ('unavailable','wrong_destination','outdated','other')),
  details text NOT NULL DEFAULT '' CHECK (length(details)<=1000),
  status text NOT NULL DEFAULT 'received' CHECK (status IN ('received','resolved','dismissed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (reporter_id,request_id)
);
ALTER TABLE public.resource_link_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.resource_link_reports FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.resource_link_reports TO authenticated;
GRANT ALL ON public.resource_link_reports TO service_role;
CREATE POLICY resource_reports_owner_read ON public.resource_link_reports FOR SELECT TO authenticated USING (reporter_id=auth.uid());
CREATE INDEX resource_reports_review_queue ON public.resource_link_reports(status,created_at);

CREATE TABLE public.schema_migrations (
  version text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.schema_migrations FROM PUBLIC, anon, authenticated;
INSERT INTO public.schema_migrations(version) VALUES
  ('003_user_progress_verified_by.sql'),
  ('004_learner_knowledge_state.sql'),
  ('005_knowledge_state_struggle.sql'),
  ('006_knowledge_state_misconception.sql'),
  ('007_rls_policies.sql'),
  ('008_portfolio_theme.sql'),
  ('009_publication_privacy.sql'),
  ('010_request_contract_support.sql'),
  ('011_atomic_study_sessions.sql'),
  ('012_assessment_evidence.sql'),
  ('013_resource_discovery_curation.sql');

-- Account learning workspace and path safety.
-- API-owned learning records. Learners can read their own evidence and request
-- its erasure through the authenticated API, but
-- cannot manufacture outcomes, assistance history, checkpoints or attempts.
CREATE TABLE public.learning_workspaces (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0),
  state jsonb NOT NULL CHECK (jsonb_typeof(state) = 'object' AND octet_length(state::text) <= 2097152),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.learning_workspaces ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learning_workspaces FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.learning_workspaces TO authenticated;
GRANT ALL ON public.learning_workspaces TO service_role;
CREATE POLICY learning_owner_read ON public.learning_workspaces FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Compare-and-swap protects evidence from concurrent API instances and tabs.
-- A deleted record is retained as an empty, higher-revision tombstone by the API
-- so in-flight writes cannot silently recreate the deleted learning evidence.
CREATE FUNCTION public.save_learning_workspace(p_user_id uuid, p_revision bigint, p_state jsonb)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE next_revision bigint;
BEGIN
  INSERT INTO public.learning_workspaces(user_id, revision, state)
    VALUES (p_user_id, 0, '{}'::jsonb) ON CONFLICT (user_id) DO NOTHING;
  UPDATE public.learning_workspaces SET state=p_state, revision=revision+1, updated_at=now()
    WHERE user_id=p_user_id AND revision=p_revision RETURNING revision INTO next_revision;
  IF next_revision IS NULL THEN
    RAISE EXCEPTION USING ERRCODE='PT409', MESSAGE='Learning record changed. Refresh saved state before retrying.';
  END IF;
  RETURN next_revision;
END;
$$;
REVOKE ALL ON FUNCTION public.save_learning_workspace(uuid,bigint,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_learning_workspace(uuid,bigint,jsonb) TO service_role;

-- Apply through the migration runner after 014; never from a learner request.
ALTER TABLE public.user_paths ADD COLUMN revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0);
CREATE FUNCTION public.bump_path_revision() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$ BEGIN
  NEW.revision := OLD.revision + 1;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.bump_path_revision() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER user_paths_revision BEFORE UPDATE ON public.user_paths
FOR EACH ROW EXECUTE FUNCTION public.bump_path_revision();

CREATE OR REPLACE FUNCTION public.set_resource_completion(p_user uuid,p_resource uuid,p_complete boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
  IF p_user IS NULL OR p_resource IS NULL OR p_complete IS NULL THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE='A learner, resource and completion choice are required.';
  END IF;
  IF p_complete THEN
    IF NOT EXISTS(SELECT 1 FROM public.resources WHERE id=p_resource AND status='approved') THEN
      RAISE SQLSTATE 'PT400' USING MESSAGE='Resource not available.';
    END IF;
    INSERT INTO public.user_progress(user_id,resource_id,completed_at,challenge_completed,evidence_type)
      VALUES(p_user,p_resource,clock_timestamp(),false,'self_reported') ON CONFLICT(user_id,resource_id) DO NOTHING;
  ELSE
    -- A self-report undo must never erase AI, evaluated or legacy evidence.
    PERFORM 1 FROM public.user_progress WHERE user_id=p_user AND resource_id=p_resource FOR UPDATE;
    IF EXISTS(SELECT 1 FROM public.user_progress WHERE user_id=p_user AND resource_id=p_resource AND evidence_type IS DISTINCT FROM 'self_reported') THEN
      RAISE SQLSTATE 'PT409' USING MESSAGE='Only self-reported completion can be undone here. Reviewed evidence is preserved.';
    END IF;
    DELETE FROM public.user_progress WHERE user_id=p_user AND resource_id=p_resource AND evidence_type='self_reported';
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.set_resource_completion(uuid,uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.set_resource_completion(uuid,uuid,boolean) TO service_role;
ALTER TABLE public.schema_migrations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.schema_migrations FROM PUBLIC,anon,authenticated;
NOTIFY pgrst,'reload schema';

INSERT INTO public.schema_migrations(version) VALUES ('014_learning_workspace.sql'),('015_learning_path_safety.sql');
