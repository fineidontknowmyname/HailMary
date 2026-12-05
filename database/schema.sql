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

-- Connected version-pinned learning, adopted SQL history and owner-scoped evidence.
-- Versioned programme snapshots are immutable. Keys/rubrics stay server-side.
CREATE TABLE public.learning_programme_versions (
 programme_id text NOT NULL, version text NOT NULL, manifest jsonb NOT NULL CHECK(jsonb_typeof(manifest)='object'),
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(programme_id,version)
);
CREATE FUNCTION public.protect_programme_snapshot() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 RAISE EXCEPTION 'Programme versions are immutable. Publish a new version and offer an explicit enrollment choice.';
END $$;
CREATE TRIGGER programme_snapshot_immutable BEFORE UPDATE ON public.learning_programme_versions FOR EACH ROW EXECUTE FUNCTION public.protect_programme_snapshot();
CREATE TABLE public.learning_enrollments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 programme_id text NOT NULL, version text NOT NULL, revision bigint NOT NULL DEFAULT 0 CHECK(revision>=0),
 state jsonb NOT NULL CHECK(jsonb_typeof(state)='object' AND octet_length(state::text)<=2097152),
 archived_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(programme_id,version) REFERENCES public.learning_programme_versions(programme_id,version),
 UNIQUE(user_id,programme_id,version), UNIQUE(id,user_id)
);
CREATE TABLE public.learning_attempt_records (
 id uuid PRIMARY KEY, sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, enrollment_id uuid NOT NULL,
 task_id text NOT NULL, task_version text NOT NULL, body jsonb NOT NULL,
 FOREIGN KEY(enrollment_id,user_id) REFERENCES public.learning_enrollments(id,user_id) ON DELETE CASCADE
);
CREATE INDEX learning_attempt_page ON public.learning_attempt_records(user_id,enrollment_id,sequence DESC);
CREATE TABLE public.learning_activity_records (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, enrollment_id uuid NOT NULL,
 kind text NOT NULL, subject text NOT NULL, occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(), detail jsonb NOT NULL DEFAULT '{}',
 FOREIGN KEY(enrollment_id,user_id) REFERENCES public.learning_enrollments(id,user_id) ON DELETE CASCADE
);
CREATE TABLE public.learning_task_reports (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, enrollment_id uuid NOT NULL,
 task_id text NOT NULL, content_version text NOT NULL, reason text NOT NULL, notes text NOT NULL,
 shared_attempt_id uuid REFERENCES public.learning_attempt_records(id) ON DELETE SET NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(enrollment_id,user_id) REFERENCES public.learning_enrollments(id,user_id) ON DELETE CASCADE
);
CREATE TABLE public.learning_action_receipts (
 enrollment_id uuid NOT NULL, user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 request_id uuid NOT NULL, fingerprint text NOT NULL, response jsonb NOT NULL,
 FOREIGN KEY(enrollment_id,user_id) REFERENCES public.learning_enrollments(id,user_id) ON DELETE CASCADE,
 PRIMARY KEY(enrollment_id,request_id)
);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['learning_programme_versions','learning_enrollments','learning_attempt_records','learning_activity_records','learning_task_reports','learning_action_receipts'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',t);
  EXECUTE format('GRANT ALL ON public.%I TO service_role',t);
  IF t<>'learning_programme_versions' THEN
   EXECUTE format('GRANT SELECT ON public.%I TO authenticated',t);
   EXECUTE format('CREATE POLICY owner_read ON public.%I FOR SELECT TO authenticated USING(auth.uid()=user_id)',t);
  END IF;
 END LOOP;
END $$;
GRANT USAGE,SELECT ON SEQUENCE public.learning_attempt_records_sequence_seq,public.learning_activity_records_sequence_seq TO service_role;
REVOKE ALL ON FUNCTION public.protect_programme_snapshot() FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.enroll_learning_programme(p_user uuid,p_programme text,p_version text,p_state jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE result uuid; BEGIN
 INSERT INTO public.learning_enrollments(user_id,programme_id,version,state) VALUES(p_user,p_programme,p_version,p_state)
 ON CONFLICT(user_id,programme_id,version) DO NOTHING;
 SELECT id INTO result FROM public.learning_enrollments WHERE user_id=p_user AND programme_id=p_programme AND version=p_version;
 RETURN result;
END $$;

CREATE FUNCTION public.save_programme_action(p_user uuid,p_enrollment uuid,p_revision bigint,p_request uuid,p_fingerprint text,
 p_state jsonb,p_action text,p_subject text,p_result jsonb,p_attempt jsonb DEFAULT NULL,p_report jsonb DEFAULT NULL,p_archive boolean DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE e public.learning_enrollments; receipt public.learning_action_receipts; response jsonb;
BEGIN
 SELECT * INTO e FROM public.learning_enrollments WHERE id=p_enrollment AND user_id=p_user FOR UPDATE;
 IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Enrollment not found.'; END IF;
 SELECT * INTO receipt FROM public.learning_action_receipts WHERE enrollment_id=p_enrollment AND request_id=p_request;
 IF FOUND THEN
  IF receipt.fingerprint<>p_fingerprint THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Request identifier reused for different work.'; END IF;
  RETURN receipt.response;
 END IF;
 IF e.revision<>p_revision THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Saved work changed. Reload before retrying; keep your draft.'; END IF;
 IF e.archived_at IS NOT NULL AND p_action<>'restore' THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Restore this enrollment before making changes.'; END IF;
 UPDATE public.learning_enrollments SET state=p_state,revision=revision+1,updated_at=clock_timestamp(),
  archived_at=CASE WHEN p_archive THEN clock_timestamp() WHEN p_archive=false THEN NULL ELSE archived_at END WHERE id=p_enrollment;
 IF p_attempt IS NOT NULL THEN
  INSERT INTO public.learning_attempt_records(id,user_id,enrollment_id,task_id,task_version,body)
  VALUES((p_attempt->>'id')::uuid,p_user,p_enrollment,p_attempt->>'taskId',p_attempt->>'taskVersion',p_attempt);
 END IF;
 IF p_report IS NOT NULL THEN
  IF p_report->>'sharedAttemptId' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.learning_attempt_records
   WHERE id=(p_report->>'sharedAttemptId')::uuid AND user_id=p_user AND enrollment_id=p_enrollment) THEN
   RAISE SQLSTATE 'PT400' USING MESSAGE='Only your own attempt in this enrollment may be shared.';
  END IF;
  INSERT INTO public.learning_task_reports(id,user_id,enrollment_id,task_id,content_version,reason,notes,shared_attempt_id)
  VALUES((p_report->>'id')::uuid,p_user,p_enrollment,p_report->>'taskId',e.version,p_report->>'reason',p_report->>'notes',(p_report->>'sharedAttemptId')::uuid);
 END IF;
 IF p_action NOT IN ('draft','position') THEN
  INSERT INTO public.learning_activity_records(user_id,enrollment_id,kind,subject,detail)
  VALUES(p_user,p_enrollment,p_action,p_subject,jsonb_build_object('version',e.version));
 END IF;
 response=jsonb_build_object('revision',e.revision+1,'result',p_result);
 INSERT INTO public.learning_action_receipts VALUES(p_enrollment,p_user,p_request,p_fingerprint,response);
 RETURN response;
END $$;
REVOKE ALL ON FUNCTION public.enroll_learning_programme(uuid,text,text,jsonb),public.save_programme_action(uuid,uuid,bigint,uuid,text,jsonb,text,text,jsonb,jsonb,jsonb,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.enroll_learning_programme(uuid,text,text,jsonb),public.save_programme_action(uuid,uuid,bigint,uuid,text,jsonb,text,text,jsonb,jsonb,jsonb,boolean) TO service_role;

CREATE FUNCTION public.learning_timeline(p_user uuid,p_before timestamptz DEFAULT NULL,p_key text DEFAULT NULL,p_limit integer DEFAULT 51)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(to_jsonb(page)),'[]'::jsonb) FROM (
 SELECT * FROM (
  SELECT 'activity:'||a.id AS key,a.enrollment_id,a.kind,a.subject,a.occurred_at,a.detail FROM public.learning_activity_records a WHERE a.user_id=p_user AND a.kind<>'submit'
  UNION ALL SELECT 'attempt:'||a.id,a.enrollment_id,'attempt',a.task_id,(a.body->>'submittedAt')::timestamptz,
   jsonb_build_object('version',a.task_version,'result',a.body->'result','assistance',a.body->'assistance','mode',a.body->>'mode','attemptId',a.id,'evaluator',a.body->>'evaluator','explanationStatus',a.body->>'explanationStatus')
   FROM public.learning_attempt_records a WHERE a.user_id=p_user
  UNION ALL SELECT 'session:'||s.id,NULL::uuid,'study session',s.resource_id::text,coalesce(s.ended_at,s.created_at),
   jsonb_build_object('status',s.status,'minutes',s.actual_minutes,'evidence','activity only') FROM public.study_sessions s WHERE s.user_id=p_user
  UNION ALL SELECT 'completion:'||r.resource_id,NULL::uuid,'resource completion',r.resource_id::text,coalesce(r.completed_at,'epoch'::timestamptz),
   jsonb_build_object('evidence',r.evidence_type,'dateUnknown',r.completed_at IS NULL) FROM public.user_progress r WHERE r.user_id=p_user
  UNION ALL SELECT 'assessment:'||a.id,NULL::uuid,'assessment',coalesce(a.variant,a.kind),coalesce(a.completed_at,a.created_at),
   jsonb_build_object('status',a.status,'version',a.content_version,'result',a.result,'evidence',CASE WHEN a.kind='mcq' THEN 'objective task evaluation' ELSE 'advisory AI feedback' END)
   FROM public.assessment_attempts a WHERE a.user_id=p_user
 ) all_evidence WHERE p_before IS NULL OR (occurred_at,key)<(p_before,p_key)
 ORDER BY occurred_at DESC,key DESC LIMIT greatest(1,least(p_limit,101))
 ) page;
$$;
REVOKE ALL ON FUNCTION public.learning_timeline(uuid,timestamptz,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.learning_timeline(uuid,timestamptz,text,integer) TO service_role;

INSERT INTO public.learning_programme_versions(programme_id,version,manifest) VALUES ('independent-engineer','foundation-slice-1.0.0','{"id":"independent-engineer","version":"foundation-slice-1.0.0","title":"Independent Engineer — Day 0–7 foundation slice","summary":"Learn to express, trace and defend small algorithms independently.","coverage":"Day 0 plus the original Days 1–7 only. The remaining 83 lessons, 30 new mixed revision tasks and full programme projects are not delivered by this slice.","reviewStatus":"Authoring preview: automated checks completed; human editorial approval and learner pilot pending.","workload":"Planning estimate: 6–10 hours across several sessions; not measured learner completion time. Optional diagnostic adds up to 60 minutes.","tools":"A browser and text input. No programming-language installation is required. The optional baseline SQL probe is not a taught SQL course.","modules":[{"id":"ie.module.orientation","version":"foundation-slice-1.0.0","title":"Orientation","objectiveIds":["ie.orientation.day0.objective"]},{"id":"ie.module.p1.programming-foundations","version":"foundation-slice-1.0.0","title":"Programming foundations — first week","objectiveIds":["ie.lesson.001.objective","ie.lesson.002.objective","ie.lesson.003.objective","ie.lesson.004.objective","ie.lesson.005.objective","ie.lesson.006.objective","ie.lesson.007.objective"]}],"objectives":[{"id":"ie.orientation.day0.objective","version":"foundation-slice-1.0.0","text":"Read a contract, trace pseudocode and distinguish an attempt from evidence.","taskIds":["ie.orientation.task"],"required":true},{"id":"ie.lesson.001.objective","version":"foundation-slice-1.0.0","text":"Record what you can already explain without interpreting uncertainty as failure.","taskIds":["ie.task.original.001.01","ie.task.original.001.02","ie.task.original.001.03","ie.task.original.001.04"],"required":false},{"id":"ie.lesson.002.objective","version":"foundation-slice-1.0.0","text":"Translate numerical requirements into integer expressions and choose appropriate types.","taskIds":["ie.task.original.002.01","ie.task.original.002.02","ie.task.original.002.03"],"required":true},{"id":"ie.lesson.003.objective","version":"foundation-slice-1.0.0","text":"Validate inputs, choose branches and preserve a valid state.","taskIds":["ie.task.original.003.01","ie.task.original.003.02","ie.task.original.003.03"],"required":true},{"id":"ie.lesson.004.objective","version":"foundation-slice-1.0.0","text":"Use iteration, accumulators and termination conditions.","taskIds":["ie.task.original.004.01","ie.task.original.004.02","ie.task.original.004.03"],"required":true},{"id":"ie.lesson.005.objective","version":"foundation-slice-1.0.0","text":"Define pure functions, validate preconditions and compose small operations.","taskIds":["ie.task.original.005.01","ie.task.original.005.02","ie.task.original.005.03"],"required":true},{"id":"ie.lesson.006.objective","version":"foundation-slice-1.0.0","text":"Traverse ordered sequences, create copies and reason about indices.","taskIds":["ie.task.original.006.01","ie.task.original.006.02","ie.task.original.006.03"],"required":true},{"id":"ie.lesson.007.objective","version":"foundation-slice-1.0.0","text":"Combine contracts, conditions, iteration and sequence handling independently.","taskIds":["ie.task.original.007.01","ie.task.original.007.02","ie.task.original.007.03"],"required":true}],"lessons":[{"id":"ie.orientation.day0","version":"foundation-slice-1.0.0","title":"Day 0 — How to learn and show your work","objectiveIds":["ie.orientation.day0.objective"],"prerequisites":"No prior programming knowledge; read the conventions above.","minutes":20,"teach":["A problem contract tells you what information enters, what result must leave, and which inputs are allowed. Before choosing steps, rewrite that contract in your own words. A test case is one concrete input and expected output; it is not the entire definition of correctness.","Our pseudocode uses SET x TO value for assignment, IF / ELSE / END IF for a branch, FOR EACH item IN collection for traversal, WHILE condition for repetition, and RETURN for a function result. Indentation marks a block. Lists use zero-based indices. DIV means whole-number quotient, MOD means remainder. These are conventions for expressing reasoning, not a programming language you must install.","Learn first, trace a complete example, try guided practice and then attempt a different task. State your assumptions, write your steps, trace a normal and boundary case, and explain the cost or limitation. A saved answer means attempted. A matching executable output checks only the declared tests. Neither reading nor AI feedback demonstrates independent competency.","Use Assistance for concepts or prerequisite help whenever you are practising. Task-specific hints and references require an attempt. After viewing a reference, close it, reconstruct your answer and return to a changed problem later. Controlled checkpoints have platform assistance disabled; this is not proctoring. You can report a confusing task without losing your draft."],"example":{"problem":"A cinema has 6 seats and 4 guests. Return the number of empty seats; inputs are nonnegative and guests do not exceed seats.","answer":"FUNCTION emptySeats(seats, guests)\n  RETURN seats - guests\nEND FUNCTION","trace":["Inputs: seats=6, guests=4.","Subtract the used seats: 6-4=2.","Return 2; the original inputs remain unchanged."],"verify":"With 6 guests return 0; with no guests return 6. Invalid inputs are outside this example contract.","mistakes":"Do not treat assignment as mathematical equality, or a sample as proof for all inputs.","tradeoff":"Subtracting is constant work; adding input validation is needed if callers cannot guarantee the contract."},"guided":{"prompt":"A tray holds 8 cups and currently has 3 cups. Complete RETURN capacity ___ used and trace the result.","scaffold":"RETURN capacity ___ used","reference":"RETURN capacity - used; 8 - 3 = 5."},"taskIds":["ie.orientation.task"]},{"id":"ie.lesson.001","version":"foundation-slice-1.0.0","title":"Day 1 — Optional starting-point diagnostic","objectiveIds":["ie.lesson.001.objective"],"prerequisites":"Use Day 0 conventions. Diagnostic is optional.","minutes":60,"teach":["This diagnostic is optional. Choose it if you are unsure which prerequisites need help. Its four original tasks sample counting, strings, debugging and SQL; they do not certify readiness and are not required for this slice to finish. You may skip unfamiliar topics and record that you do not know where to start.","For an unfamiliar task, identify the input, expected output and a smallest example before choosing a method. A list preserves order and may repeat values. A mapping associates each distinct key with one value. A string is a sequence of characters. A database table is a collection of rows with named columns; SQL is the query language used to retrieve and aggregate them.","For the diagnostic, attempt first using only what you already know. A response such as “I can trace this example but cannot yet design a general method” is useful self-report. SQL grouping here is an optional baseline probe; this foundation slice does not claim to teach all of SQL. Normal lessons below provide the instruction before required practice."],"example":{"problem":"Record an attempt to identify whether a room has enough chairs for 3 visitors when it has 5 chairs.","answer":"Known: 5 chairs, 3 visitors.\nExpected: enough chairs.\nApproach: compare chairs >= visitors.\nUncertainty: what should happen for negative inputs?","trace":["State known inputs.","Compute 5 >= 3: true.","Record uncertainty separately from the result."],"verify":"Check equality: 3 chairs and 3 visitors is also enough.","mistakes":"Do not guess a confidence score from whether a sample looks familiar.","tradeoff":"A short baseline saves time; it cannot measure all practical engineering skills."},"guided":{"prompt":"For 2 chairs and 4 visitors, write the expected result and one assumption without searching for a solution.","scaffold":"Expected result: ___\nAssumption: ___","reference":"Not enough chairs; assume both counts are nonnegative."},"taskIds":["ie.task.original.001.01","ie.task.original.001.02","ie.task.original.001.03","ie.task.original.001.04"]},{"id":"ie.lesson.002","version":"foundation-slice-1.0.0","title":"Day 2 — Values, expressions and types","objectiveIds":["ie.lesson.002.objective"],"prerequisites":"Review the preceding required lesson if its terms are unfamiliar.","minutes":45,"teach":["A value is a piece of information, such as an integer count or a Boolean decision. A variable names a current value. An expression combines values and operators to compute another value. Units matter: do not subtract rupees from paise or confuse a monthly amount with a total target.","For nonnegative integers n and positive b, n DIV b counts complete groups, while n MOD b is the leftover. The identity n = b * (n DIV b) + (n MOD b) explains why the remainder is smaller than b. Ceiling division counts groups needed when a partial group still occupies a whole container.","If a target is zero, zero periods may be needed; a positive target with no positive surplus cannot be reached under the fixed assumptions. Read each task’s assumptions instead of inventing hidden cases. Represent money in integer smallest units when exact whole-unit arithmetic is required; decimal display and arithmetic representation are different choices."],"example":{"problem":"A bus holds 8 people. How many buses are needed for 19 people, assuming the number of people is nonnegative?","answer":"full = 19 DIV 8\nleft = 19 MOD 8\nneeded = full\nIF left > 0 THEN needed = needed + 1 END IF\nRETURN needed","trace":["19 DIV 8 = 2 complete buses.","19 MOD 8 = 3 people remain.","One more bus is needed, so return 3."],"verify":"For 0 people return 0; for 16 people return 2, not 3.","mistakes":"Rounding to the nearest integer can leave people behind; blindly adding one overcounts exact divisions.","tradeoff":"A compact ceiling expression is shorter; quotient plus remainder makes the units and edge cases clearer."},"guided":{"prompt":"A team has 23 badges and packets hold 6 badges. Fill in complete packets and leftover badges.","scaffold":"full = 23 DIV ___\nleft = 23 MOD ___","reference":"full=3, left=5; verify 23 = 6*3+5."},"taskIds":["ie.task.original.002.01","ie.task.original.002.02","ie.task.original.002.03"]},{"id":"ie.lesson.003","version":"foundation-slice-1.0.0","title":"Day 3 — Conditions and invariants","objectiveIds":["ie.lesson.003.objective"],"prerequisites":"Review the preceding required lesson if its terms are unfamiliar.","minutes":45,"teach":["A condition is an expression that evaluates to true or false. A branch selects which instructions to execute. AND requires both conditions; OR accepts either. NOT reverses a Boolean. Write parentheses when grouping makes a business rule easier to read.","An invariant is a property that must remain true, such as available seats never becoming negative. Validate a requested change before changing the state. Put invalid-input guards first so the ordinary path can assume its prerequisites. Boundary values, such as equality at a threshold, belong in the tests.","For ordered categories, test higher thresholds first or define disjoint intervals. Otherwise a broad earlier branch can swallow a later one. Keep output categories explicit: rejected is different from a legitimate numeric zero."],"example":{"problem":"A wallet starts with a nonnegative balance. A withdrawal must be positive and no greater than the balance. Return the new balance or REJECTED.","answer":"FUNCTION withdraw(balance, amount)\n  IF amount <= 0 OR amount > balance THEN RETURN REJECTED END IF\n  RETURN balance - amount\nEND FUNCTION","trace":["For balance=20 and amount=7, both rejection conditions are false.","Compute 20-7=13.","Invariant: the returned balance remains nonnegative."],"verify":"Test amount=20, amount=21 and amount=0. Only the first is a valid withdrawal.","mistakes":"Subtracting before checking can temporarily create invalid state; using > instead of >= in the wrong place rejects equality.","tradeoff":"Guard clauses reduce nesting; several small checks can give more specific feedback than one combined condition."},"guided":{"prompt":"A booking allows positive guests up to available seats. With available=7 and guests=9, fill the rejection condition and explain the unchanged state.","scaffold":"IF guests <= 0 OR ___ THEN RETURN REJECTED END IF","reference":"guests > available; reject 9 > 7 and retain 7 available seats."},"taskIds":["ie.task.original.003.01","ie.task.original.003.02","ie.task.original.003.03"]},{"id":"ie.lesson.004","version":"foundation-slice-1.0.0","title":"Day 4 — Loops and tracing","objectiveIds":["ie.lesson.004.objective"],"prerequisites":"Review the preceding required lesson if its terms are unfamiliar.","minutes":45,"teach":["A loop repeats a block. FOR EACH visits each element of a finite collection. WHILE rechecks a condition before each repetition. Every WHILE loop needs a change that makes the condition eventually false; a trace table exposes a missing update.","An accumulator carries a partial result from one iteration to the next. Initialize it before the loop. A sum begins at zero, a count begins at zero, and a collected sequence begins empty. State the invariant: after processing the first k inputs, the accumulator summarizes exactly those k inputs.","A traversal of n items takes work proportional to n when each step takes constant work. Empty collections execute zero iterations. Integer division by ten removes the final decimal digit of a positive integer, but zero needs a separate convention when counting digits."],"example":{"problem":"Compute the product of positive quantities [2,3,4] without a built-in product function.","answer":"product = 1\nFOR EACH value IN quantities\n  product = product * value\nEND FOR\nRETURN product","trace":["Before the loop: product=1.","After 2: product=2; after 3: product=6; after 4: product=24.","Each iteration includes exactly one additional quantity."],"verify":"One item [5] returns 5. For an empty list the declared empty-product convention returns 1.","mistakes":"Initializing a product at zero destroys every result. Resetting the accumulator inside the loop loses previous work.","tradeoff":"One traversal uses constant extra space; storing all intermediate products enables audit traces but uses more space."},"guided":{"prompt":"Track the total length of pieces [3,5,1]. Complete the initialization and update, and show all three partial totals.","scaffold":"total = ___\nFOR EACH length IN pieces\n  total = ___\nEND FOR","reference":"Initialize 0, then add length; partial totals are 3,8,9."},"taskIds":["ie.task.original.004.01","ie.task.original.004.02","ie.task.original.004.03"]},{"id":"ie.lesson.005","version":"foundation-slice-1.0.0","title":"Day 5 — Functions and contracts","objectiveIds":["ie.lesson.005.objective"],"prerequisites":"Review the preceding required lesson if its terms are unfamiliar.","minutes":45,"teach":["A function names an operation with inputs and a returned result. Its contract states valid inputs, output meaning and failure behavior. A pure function depends only on its arguments and has no observable state changes, making repeated tests straightforward.","A precondition is what a caller must establish before calling a function. A postcondition describes what a correct return guarantees. A function that assumes valid inputs may be composed with a separate validator. Keep the distinction between a function returning a value and printing it for display.","Composition passes the result of one operation into another. Validate first, compute second, and define a clear failure sentinel such as NONE. Separate responsibilities can improve reuse, but too many tiny functions without useful contracts can make an otherwise simple computation harder to follow."],"example":{"problem":"Write a pure function that returns the fare for a nonnegative number of rides at an integer price per ride, rejecting negative inputs.","answer":"FUNCTION valid(rides, price)\n  RETURN rides >= 0 AND price >= 0\nEND FUNCTION\nFUNCTION fare(rides, price)\n  IF NOT valid(rides, price) THEN RETURN NONE END IF\n  RETURN rides * price\nEND FUNCTION","trace":["fare(3,12) first checks both nonnegative inputs.","The validator returns true, so compute 36.","fare(-1,12) returns NONE without computing a valid fare."],"verify":"Test zero rides, zero price and a negative input. The caller receives a result, not merely a printed line.","mistakes":"Do not confuse a precondition with an input that the function itself promises to validate.","tradeoff":"Keeping validation separate supports reuse; a single guarded function is enough when the validator has no other role."},"guided":{"prompt":"Define validDays(days) for nonnegative integer days, then use it to return days*24 or NONE.","scaffold":"FUNCTION hours(days)\n  IF NOT validDays(days) THEN RETURN ___ END IF\n  RETURN ___\nEND FUNCTION","reference":"Return NONE for invalid days; otherwise return days*24."},"taskIds":["ie.task.original.005.01","ie.task.original.005.02","ie.task.original.005.03"]},{"id":"ie.lesson.006","version":"foundation-slice-1.0.0","title":"Day 6 — Lists and strings","objectiveIds":["ie.lesson.006.objective"],"prerequisites":"Review the preceding required lesson if its terms are unfamiliar.","minutes":45,"teach":["A list is an ordered sequence of values; a string is an ordered sequence of characters. For length n with zero-based indexing, valid indices run from 0 through n-1. The final index is not n. An empty sequence has no valid index, so handle emptiness before modulo or direct access.","To build a filtered sequence, start an empty output, visit inputs in order and append only matching values. This preserves relative order. Creating a new output avoids changing the caller’s input; changing the original may save memory but needs a different contract.","Rotation moves elements around a circular sequence. For a nonempty sequence, shifts that differ by its length have the same effect, so reduce k with MOD n. Explain which direction you mean and trace one complete example; words like “shift” alone are ambiguous."],"example":{"problem":"Return the even values from [5,2,8,3] in their original order, without modifying the input.","answer":"output = []\nFOR EACH value IN values\n  IF value MOD 2 = 0 THEN APPEND value TO output END IF\nEND FOR\nRETURN output","trace":["5 is odd, so output remains empty.","Append 2 and then 8.","Skip 3; return [2,8]."],"verify":"Empty input returns []; [2,2] keeps both copies and their order.","mistakes":"A set would lose duplicate counts and may not preserve the required sequence order.","tradeoff":"A new list uses space proportional to the matches; an in-place filter changes the caller’s data."},"guided":{"prompt":"Collect digits from the string “a1b2” in order. Write the output and the membership test you would use.","scaffold":"IF character IN \"0123456789\" THEN ___","reference":"Append the character; output is \"12\"."},"taskIds":["ie.task.original.006.01","ie.task.original.006.02","ie.task.original.006.03"]},{"id":"ie.lesson.007","version":"foundation-slice-1.0.0","title":"Day 7 — Week 1 comprehension checkpoint","objectiveIds":["ie.lesson.007.objective"],"prerequisites":"Review the preceding required lesson if its terms are unfamiliar.","minutes":45,"teach":["This checkpoint asks you to transfer ideas from Days 2–6. Before starting, revisit integer arithmetic, input guards, accumulators, function results and sequence order. Required tasks below are the three preserved checkpoint problems, not replacements with easier exercises.","For each task, explain the contract, give a general algorithm, trace at least one normal and one boundary case, and identify a limitation or alternative. Work without platform assistance during the checkpoint. Your answer is saved even when there is no executable evaluator; a submission alone does not establish correctness.","The following worked example and guided practice are preparation in a different setting. They are available before you begin independent checkpoint mode. Once a checkpoint task is open, return to the lesson to end controlled mode before requesting help; that exposure is then recorded and later practice must be interpreted accordingly."],"example":{"problem":"Starting with 5 parcels, record the remaining parcels after deliveries [2,1], assuming deliveries are nonnegative and never exceed the remaining count.","answer":"remaining = start\nrecord = []\nFOR EACH delivered IN deliveries\n  remaining = remaining - delivered\n  APPEND remaining TO record\nEND FOR\nRETURN record","trace":["Start with remaining=5 and record=[].","Deliver 2: remaining=3; record=[3].","Deliver 1: remaining=2; record=[3,2]."],"verify":"No deliveries gives an empty record. A final delivery of all remaining parcels appends zero.","mistakes":"The output is a sequence of intermediate states, not only the final state.","tradeoff":"Keeping every intermediate result supports traceability but requires space proportional to deliveries."},"guided":{"prompt":"Explain the difference between returning the final occupancy and recording occupancy after every arrival. Trace a room starting at 1 with arrivals [2,3].","scaffold":"Final: ___\nTrace: ___\nWhy they differ: ___","reference":"Final occupancy is 6; the trace is [3,6]. The trace preserves intermediate states."},"taskIds":["ie.task.original.007.01","ie.task.original.007.02","ie.task.original.007.03"]}],"tasks":[{"id":"ie.orientation.task","version":"foundation-slice-1.0.0","title":"Learning contract","problem":"Write pseudocode to return the number of unoccupied bicycle stands for capacity 9 and parked bicycles 4. State nonnegative inputs and parked<=capacity; explain a boundary case.","examples":"9,4 => 5; 9,9 => 0","format":"pseudocode","objectiveIds":["ie.orientation.day0.objective"],"rubricId":"ie.orientation.task.rubric","lessonId":"ie.orientation.day0","preparation":[],"requirement":"required","policy":"practice","reference":"RETURN capacity - parked","hints":["Subtract occupied from capacity."],"source":"new orientation task"},{"id":"ie.task.original.001.01","version":"foundation-slice-1.0.0","title":"Frequency counter (15 min)","problem":"Count occurrences of each integer in a list. Return a mapping; empty input returns an empty mapping.","examples":"[2,4,2,5] → {2:2,4:1,5:1}; [] → {}","format":"pseudocode","objectiveIds":["ie.lesson.001.objective"],"rubricId":"ie.task.original.001.01.rubric","lessonId":"ie.lesson.001","preparation":[],"requirement":"optional","policy":"controlled","reference":"counts = empty mapping\nFOR EACH value IN values\n  IF value NOT IN counts THEN SET counts[value] TO 0 END IF\n  SET counts[value] TO counts[value] + 1\nEND FOR\nRETURN counts","hints":["Track one count per distinct value."],"source":"original task identity and problem retained"},{"id":"ie.task.original.001.02","version":"foundation-slice-1.0.0","title":"Palindrome (15 min)","problem":"Determine whether a lowercase string reads identically backwards. Empty string is valid.","examples":"level → true; apple → false; empty → true","format":"pseudocode","objectiveIds":["ie.lesson.001.objective"],"rubricId":"ie.task.original.001.02.rubric","lessonId":"ie.lesson.001","preparation":[],"requirement":"optional","policy":"controlled","reference":"left = 0\nright = LENGTH(text) - 1\nWHILE left < right\n  IF text[left] != text[right] THEN RETURN false END IF\n  left = left + 1\n  right = right - 1\nEND WHILE\nRETURN true","hints":["Compare opposite ends."],"source":"original task identity and problem retained"},{"id":"ie.task.original.001.03","version":"foundation-slice-1.0.0","title":"Debugging (15 min)","problem":"A loop visits indices 0 through n−2 of a list of length n. Explain the missing element and correct the bound.","examples":"n=3: visits 0,1; should visit 0,1,2","format":"pseudocode","objectiveIds":["ie.lesson.001.objective"],"rubricId":"ie.task.original.001.03.rubric","lessonId":"ie.lesson.001","preparation":[],"requirement":"optional","policy":"controlled","reference":"The final valid index is n - 1. A loop visiting 0 through n - 2 misses that index. Use FOR index FROM 0 THROUGH n - 1. An exclusive upper-bound loop instead uses upper bound n.","hints":["The upper bound of range is excluded."],"source":"original task identity and problem retained"},{"id":"ie.task.original.001.04","version":"foundation-slice-1.0.0","title":"SQL grouping (15 min)","problem":"Given expenses(category, amount), return total amount per category.","examples":"food 10, travel 20, food 5 → food 15, travel 20","format":"sql","objectiveIds":["ie.lesson.001.objective"],"rubricId":"ie.task.original.001.04.rubric","lessonId":"ie.lesson.001","preparation":[],"requirement":"optional","policy":"controlled","reference":"SELECT category, SUM(amount) FROM expenses GROUP BY category;","hints":["Group rows by category."],"source":"original task identity and problem retained"},{"id":"ie.task.original.002.01","version":"foundation-slice-1.0.0","title":"Similar: savings timeline","problem":"Income 12000, expenses 7000, target 12001. Compute surplus and whole months required. Assume positive surplus.","examples":"5000; 3 months","format":"pseudocode","objectiveIds":["ie.lesson.002.objective"],"rubricId":"ie.task.original.002.01.rubric","lessonId":"ie.lesson.002","preparation":["ie.lesson.002"],"requirement":"required","policy":"practice","reference":"surplus = 12000 - 7000\nmonths = 12001 DIV surplus\nIF 12001 MOD surplus > 0 THEN months = months + 1 END IF\nRETURN surplus, months\nTrace: surplus=5000; 2 full periods plus a partial period => 3 months.","hints":["Round upward, not to nearest."],"source":"original task identity and problem retained"},{"id":"ie.task.original.002.02","version":"foundation-slice-1.0.0","title":"Variation: packing","problem":"Pack n items into boxes holding b items. n≥0, b>0. Return full boxes and leftover items.","examples":"17,5 → 3,2; 0,5 → 0,0","format":"pseudocode","objectiveIds":["ie.lesson.002.objective"],"rubricId":"ie.task.original.002.02.rubric","lessonId":"ie.lesson.002","preparation":["ie.lesson.002"],"requirement":"required","policy":"practice","reference":"full = n DIV b\nleft = n MOD b\nRETURN full, left\nThe contract guarantees n >= 0 and b > 0.","hints":["Use quotient and remainder."],"source":"original task identity and problem retained"},{"id":"ie.task.original.002.03","version":"foundation-slice-1.0.0","title":"Application: money conversion","problem":"Given nonnegative integer paise, produce rupees and remaining paise.","examples":"12345 → 123 rupees,45 paise; 99 → 0,99","format":"pseudocode","objectiveIds":["ie.lesson.002.objective"],"rubricId":"ie.task.original.002.03.rubric","lessonId":"ie.lesson.002","preparation":["ie.lesson.002"],"requirement":"required","policy":"practice","reference":"rupees = paise DIV 100\nremainder = paise MOD 100\nRETURN rupees, remainder","hints":["One rupee contains 100 paise."],"source":"original task identity and problem retained"},{"id":"ie.task.original.003.01","version":"foundation-slice-1.0.0","title":"Similar: stock reservation","problem":"Given stock and requested quantity, reject nonpositive quantity or quantity greater than stock; otherwise return remaining stock.","examples":"5,5 → 0; 5,6 → rejected; 5,0 → rejected","format":"pseudocode","objectiveIds":["ie.lesson.003.objective"],"rubricId":"ie.task.original.003.01.rubric","lessonId":"ie.lesson.003","preparation":["ie.lesson.003"],"requirement":"required","policy":"practice","reference":"IF quantity <= 0 OR quantity > stock THEN RETURN REJECTED END IF\nRETURN stock - quantity","hints":["Validate before subtracting."],"source":"original task identity and problem retained"},{"id":"ie.task.original.003.02","version":"foundation-slice-1.0.0","title":"Variation: grade bands","problem":"For integer marks 0–100 return A for ≥80, B for ≥60, C for ≥40, otherwise F. Reject invalid marks.","examples":"80→A; 59→C; 101→invalid","format":"pseudocode","objectiveIds":["ie.lesson.003.objective"],"rubricId":"ie.task.original.003.02.rubric","lessonId":"ie.lesson.003","preparation":["ie.lesson.003"],"requirement":"required","policy":"practice","reference":"IF marks < 0 OR marks > 100 THEN RETURN INVALID END IF\nIF marks >= 80 THEN RETURN A END IF\nIF marks >= 60 THEN RETURN B END IF\nIF marks >= 40 THEN RETURN C END IF\nRETURN F","hints":["Check higher thresholds first."],"source":"original task identity and problem retained"},{"id":"ie.task.original.003.03","version":"foundation-slice-1.0.0","title":"Application: shipping","problem":"Order total nonnegative; free shipping at ≥500, otherwise 50; members receive free shipping at ≥300. Return fee.","examples":"member,300→0; nonmember,300→50","format":"pseudocode","objectiveIds":["ie.lesson.003.objective"],"rubricId":"ie.task.original.003.03.rubric","lessonId":"ie.lesson.003","preparation":["ie.lesson.003"],"requirement":"required","policy":"practice","reference":"IF total >= 500 OR (member AND total >= 300) THEN RETURN 0 END IF\nRETURN 50","hints":["Combine two free-shipping conditions."],"source":"original task identity and problem retained"},{"id":"ie.task.original.004.01","version":"foundation-slice-1.0.0","title":"Similar: sum sales","problem":"Sum a list of nonnegative sales without sum().","examples":"[4,8,2]→14; []→0","format":"pseudocode","objectiveIds":["ie.lesson.004.objective"],"rubricId":"ie.task.original.004.01.rubric","lessonId":"ie.lesson.004","preparation":["ie.lesson.004"],"requirement":"required","policy":"practice","reference":"total = 0\nFOR EACH sale IN sales\n  total = total + sale\nEND FOR\nRETURN total","hints":["Initialize before iteration."],"source":"original task identity and problem retained"},{"id":"ie.task.original.004.02","version":"foundation-slice-1.0.0","title":"Variation: count expensive items","problem":"Count expenses strictly above 200 and compute their total.","examples":"[100,250,200,450]→2,700","format":"pseudocode","objectiveIds":["ie.lesson.004.objective"],"rubricId":"ie.task.original.004.02.rubric","lessonId":"ie.lesson.004","preparation":["ie.lesson.004"],"requirement":"required","policy":"practice","reference":"count = 0\ntotal = 0\nFOR EACH expense IN expenses\n  IF expense > 200 THEN\n    count = count + 1\n    total = total + expense\n  END IF\nEND FOR\nRETURN count, total","hints":["Maintain two accumulators."],"source":"original task identity and problem retained"},{"id":"ie.task.original.004.03","version":"foundation-slice-1.0.0","title":"Application: digit count","problem":"Count decimal digits of a nonnegative integer using repeated integer division; zero has one digit.","examples":"1200→4; 0→1","format":"pseudocode","objectiveIds":["ie.lesson.004.objective"],"rubricId":"ie.task.original.004.03.rubric","lessonId":"ie.lesson.004","preparation":["ie.lesson.004"],"requirement":"required","policy":"practice","reference":"IF n = 0 THEN RETURN 1 END IF\ncount = 0\nWHILE n > 0\n  count = count + 1\n  n = n DIV 10\nEND WHILE\nRETURN count","hints":["Divide by ten each iteration."],"source":"original task identity and problem retained"},{"id":"ie.task.original.005.01","version":"foundation-slice-1.0.0","title":"Similar: remaining stock","problem":"Write a pure function taking stock and sold quantity; valid inputs satisfy 0≤sold≤stock. Return remaining stock.","examples":"(9,4) → 5; (4,4) → 0","format":"pseudocode","objectiveIds":["ie.lesson.005.objective"],"rubricId":"ie.task.original.005.01.rubric","lessonId":"ie.lesson.005","preparation":["ie.lesson.005"],"requirement":"required","policy":"practice","reference":"FUNCTION remaining(stock, sold)\n  RETURN stock - sold\nEND FUNCTION","hints":["Return the difference."],"source":"original task identity and problem retained"},{"id":"ie.task.original.005.02","version":"foundation-slice-1.0.0","title":"Variation: validation","problem":"Write a separate function that returns whether a sale is valid; reject negative stock or quantity.","examples":"(5,6) → False; (5,0) → True","format":"pseudocode","objectiveIds":["ie.lesson.005.objective"],"rubricId":"ie.task.original.005.02.rubric","lessonId":"ie.lesson.005","preparation":["ie.lesson.005"],"requirement":"required","policy":"practice","reference":"FUNCTION valid(stock, sold)\n  RETURN stock >= 0 AND sold >= 0 AND sold <= stock\nEND FUNCTION","hints":["Combine comparisons."],"source":"original task identity and problem retained"},{"id":"ie.task.original.005.03","version":"foundation-slice-1.0.0","title":"Application: compose","problem":"Combine both functions into a sale function returning None for invalid inputs.","examples":"(5,6) → None; (5,2) → 3","format":"pseudocode","objectiveIds":["ie.lesson.005.objective"],"rubricId":"ie.task.original.005.03.rubric","lessonId":"ie.lesson.005","preparation":["ie.lesson.005"],"requirement":"required","policy":"practice","reference":"FUNCTION sale(stock, sold)\n  IF NOT valid(stock, sold) THEN RETURN NONE END IF\n  RETURN remaining(stock, sold)\nEND FUNCTION","hints":["Call validation first."],"source":"original task identity and problem retained"},{"id":"ie.task.original.006.01","version":"foundation-slice-1.0.0","title":"Similar: reverse","problem":"Return a reversed copy of a list without slicing or reverse.","examples":"[1,2,3] → [3,2,1]; [] → []","format":"pseudocode","objectiveIds":["ie.lesson.006.objective"],"rubricId":"ie.task.original.006.01.rubric","lessonId":"ie.lesson.006","preparation":["ie.lesson.006"],"requirement":"required","policy":"practice","reference":"output = []\ni = LENGTH(values) - 1\nWHILE i >= 0\n  APPEND values[i] TO output\n  i = i - 1\nEND WHILE\nRETURN output","hints":["Visit indices from len(a)-1 down to 0."],"source":"original task identity and problem retained"},{"id":"ie.task.original.006.02","version":"foundation-slice-1.0.0","title":"Variation: vowels","problem":"Count lowercase vowels in a string.","examples":"\"banana\" → 3; \"\" → 0","format":"pseudocode","objectiveIds":["ie.lesson.006.objective"],"rubricId":"ie.task.original.006.02.rubric","lessonId":"ie.lesson.006","preparation":["ie.lesson.006"],"requirement":"required","policy":"practice","reference":"count = 0\nFOR EACH character IN text\n  IF character IN \"aeiou\" THEN count = count + 1 END IF\nEND FOR\nRETURN count","hints":["Use membership in a string."],"source":"original task identity and problem retained"},{"id":"ie.task.original.006.03","version":"foundation-slice-1.0.0","title":"Application: rotation","problem":"Return a list rotated right by nonnegative k, handling empty lists.","examples":"[1,2,3],4 → [3,1,2]; [],2 → []","format":"pseudocode","objectiveIds":["ie.lesson.006.objective"],"rubricId":"ie.task.original.006.03.rubric","lessonId":"ie.lesson.006","preparation":["ie.lesson.006"],"requirement":"required","policy":"practice","reference":"IF LENGTH(values) = 0 THEN RETURN [] END IF\nn = LENGTH(values)\nk = k MOD n\noutput = []\nFOR i FROM 0 THROUGH n - 1\n  APPEND values[(i - k + n) MOD n] TO output\nEND FOR\nRETURN output","hints":["Reduce k modulo length."],"source":"original task identity and problem retained"},{"id":"ie.task.original.007.01","version":"foundation-slice-1.0.0","title":"Budget","problem":"Return remaining money or None if income or spending is negative or spending exceeds income.","examples":"(100,70)→30; (10,11)→None","format":"pseudocode","objectiveIds":["ie.lesson.007.objective"],"rubricId":"ie.task.original.007.01.rubric","lessonId":"ie.lesson.007","preparation":["ie.lesson.002","ie.lesson.003","ie.lesson.004","ie.lesson.005","ie.lesson.006","ie.lesson.007"],"requirement":"required","policy":"controlled","reference":"IF income < 0 OR spending < 0 OR spending > income THEN RETURN NONE END IF\nRETURN income - spending","hints":["Review validation after the test."],"source":"original task identity and problem retained"},{"id":"ie.task.original.007.02","version":"foundation-slice-1.0.0","title":"Running balance","problem":"Given starting balance and signed changes, return the balance after each change.","examples":"10,[2,-3,4]→[12,9,13]; 10,[]→[]","format":"pseudocode","objectiveIds":["ie.lesson.007.objective"],"rubricId":"ie.task.original.007.02.rubric","lessonId":"ie.lesson.007","preparation":["ie.lesson.002","ie.lesson.003","ie.lesson.004","ie.lesson.005","ie.lesson.006","ie.lesson.007"],"requirement":"required","policy":"controlled","reference":"balance = starting\noutput = []\nFOR EACH change IN changes\n  balance = balance + change\n  APPEND balance TO output\nEND FOR\nRETURN output","hints":["Maintain an accumulator."],"source":"original task identity and problem retained"},{"id":"ie.task.original.007.03","version":"foundation-slice-1.0.0","title":"String filter","problem":"Return lowercase vowels in their original order.","examples":"\"team\"→\"ea\"; \"xyz\"→\"\"","format":"pseudocode","objectiveIds":["ie.lesson.007.objective"],"rubricId":"ie.task.original.007.03.rubric","lessonId":"ie.lesson.007","preparation":["ie.lesson.002","ie.lesson.003","ie.lesson.004","ie.lesson.005","ie.lesson.006","ie.lesson.007"],"requirement":"required","policy":"controlled","reference":"output = empty string\nFOR EACH character IN text\n  IF character IN \"aeiou\" THEN APPEND character TO output END IF\nEND FOR\nRETURN output","hints":["Collect matching characters."],"source":"original task identity and problem retained"}],"rubrics":[{"id":"ie.orientation.day0.rubric","version":"foundation-slice-1.0.0","criteria":["States the task inputs, output and assumptions.","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.lesson.001.rubric","version":"foundation-slice-1.0.0","criteria":["States the task inputs, output and assumptions.","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.lesson.002.rubric","version":"foundation-slice-1.0.0","criteria":["States the task inputs, output and assumptions.","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.lesson.003.rubric","version":"foundation-slice-1.0.0","criteria":["States the task inputs, output and assumptions.","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.lesson.004.rubric","version":"foundation-slice-1.0.0","criteria":["States the task inputs, output and assumptions.","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.lesson.005.rubric","version":"foundation-slice-1.0.0","criteria":["States the task inputs, output and assumptions.","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.lesson.006.rubric","version":"foundation-slice-1.0.0","criteria":["States the task inputs, output and assumptions.","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.lesson.007.rubric","version":"foundation-slice-1.0.0","criteria":["States the task inputs, output and assumptions.","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.orientation.task.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Write pseudocode to return the number of unoccupied bicycle stands for capacity 9 and parked bicycles 4. State nonnegative inputs and parked<=capacity; explain a boundary case.","Explains the declared examples: 9,4 => 5; 9,9 => 0","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.001.01.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Count occurrences of each integer in a list. Return a mapping; empty input returns an empty mapping.","Explains the declared examples: [2,4,2,5] → {2:2,4:1,5:1}; [] → {}","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.001.02.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Determine whether a lowercase string reads identically backwards. Empty string is valid.","Explains the declared examples: level → true; apple → false; empty → true","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.001.03.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: A loop visits indices 0 through n−2 of a list of length n. Explain the missing element and correct the bound.","Explains the declared examples: n=3: visits 0,1; should visit 0,1,2","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.001.04.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Given expenses(category, amount), return total amount per category.","Explains the declared examples: food 10, travel 20, food 5 → food 15, travel 20","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.002.01.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Income 12000, expenses 7000, target 12001. Compute surplus and whole months required. Assume positive surplus.","Explains the declared examples: 5000; 3 months","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.002.02.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Pack n items into boxes holding b items. n≥0, b>0. Return full boxes and leftover items.","Explains the declared examples: 17,5 → 3,2; 0,5 → 0,0","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.002.03.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Given nonnegative integer paise, produce rupees and remaining paise.","Explains the declared examples: 12345 → 123 rupees,45 paise; 99 → 0,99","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.003.01.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Given stock and requested quantity, reject nonpositive quantity or quantity greater than stock; otherwise return remaining stock.","Explains the declared examples: 5,5 → 0; 5,6 → rejected; 5,0 → rejected","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.003.02.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: For integer marks 0–100 return A for ≥80, B for ≥60, C for ≥40, otherwise F. Reject invalid marks.","Explains the declared examples: 80→A; 59→C; 101→invalid","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.003.03.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Order total nonnegative; free shipping at ≥500, otherwise 50; members receive free shipping at ≥300. Return fee.","Explains the declared examples: member,300→0; nonmember,300→50","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.004.01.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Sum a list of nonnegative sales without sum().","Explains the declared examples: [4,8,2]→14; []→0","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.004.02.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Count expenses strictly above 200 and compute their total.","Explains the declared examples: [100,250,200,450]→2,700","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.004.03.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Count decimal digits of a nonnegative integer using repeated integer division; zero has one digit.","Explains the declared examples: 1200→4; 0→1","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.005.01.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Write a pure function taking stock and sold quantity; valid inputs satisfy 0≤sold≤stock. Return remaining stock.","Explains the declared examples: (9,4) → 5; (4,4) → 0","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.005.02.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Write a separate function that returns whether a sale is valid; reject negative stock or quantity.","Explains the declared examples: (5,6) → False; (5,0) → True","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.005.03.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Combine both functions into a sale function returning None for invalid inputs.","Explains the declared examples: (5,6) → None; (5,2) → 3","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.006.01.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Return a reversed copy of a list without slicing or reverse.","Explains the declared examples: [1,2,3] → [3,2,1]; [] → []","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.006.02.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Count lowercase vowels in a string.","Explains the declared examples: \"banana\" → 3; \"\" → 0","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.006.03.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Return a list rotated right by nonnegative k, handling empty lists.","Explains the declared examples: [1,2,3],4 → [3,1,2]; [],2 → []","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.007.01.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Return remaining money or None if income or spending is negative or spending exceeds income.","Explains the declared examples: (100,70)→30; (10,11)→None","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.007.02.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Given starting balance and signed changes, return the balance after each change.","Explains the declared examples: 10,[2,-3,4]→[12,9,13]; 10,[]→[]","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]},{"id":"ie.task.original.007.03.rubric","version":"foundation-slice-1.0.0","criteria":["Preserves this task contract: Return lowercase vowels in their original order.","Explains the declared examples: \"team\"→\"ea\"; \"xyz\"→\"\"","A general algorithm covers the stated cases and preserves the relevant invariant.","Traces a normal and boundary case against the expected result.","Explains why the method works and a relevant limitation or alternative."],"levels":["Unassessed: no authoritative evaluation is available.","Developing: a trace or general rule is incomplete or contradicts the task contract.","Meets task criteria: a reviewer verifies all declared cases, reasoning and constraints.","Transfer evidence: later solves a changed aligned task without platform help; separate review required."]}],"placements":[{"id":"ie.orientation.day0.placement","kind":"lesson","targetId":"ie.orientation.day0","requirement":"required","why":"Read a contract, trace pseudocode and distinguish an attempt from evidence. This supports your chosen goal by making the next independent task understandable.","objectiveIds":["ie.orientation.day0.objective"]},{"id":"ie.orientation.task.placement","kind":"practice","targetId":"ie.orientation.task","requirement":"required","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.orientation.day0.objective"]},{"id":"ie.lesson.001.placement","kind":"lesson","targetId":"ie.lesson.001","requirement":"optional","why":"Record what you can already explain without interpreting uncertainty as failure. This supports your chosen goal by making the next independent task understandable.","objectiveIds":["ie.lesson.001.objective"]},{"id":"ie.task.original.001.01.placement","kind":"practice","targetId":"ie.task.original.001.01","requirement":"optional","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.001.objective"]},{"id":"ie.task.original.001.02.placement","kind":"practice","targetId":"ie.task.original.001.02","requirement":"optional","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.001.objective"]},{"id":"ie.task.original.001.03.placement","kind":"practice","targetId":"ie.task.original.001.03","requirement":"optional","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.001.objective"]},{"id":"ie.task.original.001.04.placement","kind":"practice","targetId":"ie.task.original.001.04","requirement":"optional","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.001.objective"]},{"id":"ie.lesson.002.placement","kind":"lesson","targetId":"ie.lesson.002","requirement":"required","why":"Translate numerical requirements into integer expressions and choose appropriate types. This supports your chosen goal by making the next independent task understandable.","objectiveIds":["ie.lesson.002.objective"]},{"id":"ie.task.original.002.01.placement","kind":"practice","targetId":"ie.task.original.002.01","requirement":"required","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.002.objective"]},{"id":"ie.task.original.002.02.placement","kind":"practice","targetId":"ie.task.original.002.02","requirement":"required","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.002.objective"]},{"id":"ie.task.original.002.03.placement","kind":"practice","targetId":"ie.task.original.002.03","requirement":"required","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.002.objective"]},{"id":"ie.lesson.003.placement","kind":"lesson","targetId":"ie.lesson.003","requirement":"required","why":"Validate inputs, choose branches and preserve a valid state. This supports your chosen goal by making the next independent task understandable.","objectiveIds":["ie.lesson.003.objective"]},{"id":"ie.task.original.003.01.placement","kind":"practice","targetId":"ie.task.original.003.01","requirement":"required","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.003.objective"]},{"id":"ie.task.original.003.02.placement","kind":"practice","targetId":"ie.task.original.003.02","requirement":"required","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.003.objective"]},{"id":"ie.task.original.003.03.placement","kind":"practice","targetId":"ie.task.original.003.03","requirement":"required","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.003.objective"]},{"id":"ie.lesson.004.placement","kind":"lesson","targetId":"ie.lesson.004","requirement":"required","why":"Use iteration, accumulators and termination conditions. This supports your chosen goal by making the next independent task understandable.","objectiveIds":["ie.lesson.004.objective"]},{"id":"ie.task.original.004.01.placement","kind":"practice","targetId":"ie.task.original.004.01","requirement":"required","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.004.objective"]},{"id":"ie.task.original.004.02.placement","kind":"practice","targetId":"ie.task.original.004.02","requirement":"required","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.004.objective"]},{"id":"ie.task.original.004.03.placement","kind":"practice","targetId":"ie.task.original.004.03","requirement":"required","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.004.objective"]},{"id":"ie.lesson.005.placement","kind":"lesson","targetId":"ie.lesson.005","requirement":"required","why":"Define pure functions, validate preconditions and compose small operations. This supports your chosen goal by making the next independent task understandable.","objectiveIds":["ie.lesson.005.objective"]},{"id":"ie.task.original.005.01.placement","kind":"practice","targetId":"ie.task.original.005.01","requirement":"required","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.005.objective"]},{"id":"ie.task.original.005.02.placement","kind":"practice","targetId":"ie.task.original.005.02","requirement":"required","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.005.objective"]},{"id":"ie.task.original.005.03.placement","kind":"practice","targetId":"ie.task.original.005.03","requirement":"required","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.005.objective"]},{"id":"ie.lesson.006.placement","kind":"lesson","targetId":"ie.lesson.006","requirement":"required","why":"Traverse ordered sequences, create copies and reason about indices. This supports your chosen goal by making the next independent task understandable.","objectiveIds":["ie.lesson.006.objective"]},{"id":"ie.task.original.006.01.placement","kind":"practice","targetId":"ie.task.original.006.01","requirement":"required","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.006.objective"]},{"id":"ie.task.original.006.02.placement","kind":"practice","targetId":"ie.task.original.006.02","requirement":"required","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.006.objective"]},{"id":"ie.task.original.006.03.placement","kind":"practice","targetId":"ie.task.original.006.03","requirement":"required","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.006.objective"]},{"id":"ie.lesson.007.placement","kind":"lesson","targetId":"ie.lesson.007","requirement":"required","why":"Combine contracts, conditions, iteration and sequence handling independently. This supports your chosen goal by making the next independent task understandable.","objectiveIds":["ie.lesson.007.objective"]},{"id":"ie.task.original.007.01.placement","kind":"practice","targetId":"ie.task.original.007.01","requirement":"required","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.007.objective"]},{"id":"ie.task.original.007.02.placement","kind":"practice","targetId":"ie.task.original.007.02","requirement":"required","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.007.objective"]},{"id":"ie.task.original.007.03.placement","kind":"practice","targetId":"ie.task.original.007.03","requirement":"required","why":"Apply the lesson objective to a different input and explain the result; an attempt is not a pass.","objectiveIds":["ie.lesson.007.objective"]}]}'::jsonb);

INSERT INTO public.learning_programme_versions(programme_id,version,manifest) VALUES ('sql-foundation','sql-pilot-1.0.0','{"id":"sql-foundation","version":"sql-pilot-1.0.0","title":"SQL foundation — preserved pilot","summary":"Select, join and preserve unmatched rows using SQL.","coverage":"Three SQL lessons and the original mini-project. Not the full Independent Engineer programme.","reviewStatus":"Preserved pilot content; production evaluator and independent explanation review remain pending.","workload":"Planning estimate: 2–4 hours; actual effort varies.","tools":"Browser. Automatic SQL execution remains restricted to the local development checker.","fixtures":[{"customers":[[1,"Asha","Bengaluru"],[2,"Kabir","Mysuru"],[3,"Meera","Bengaluru"],[4,"Dev","Hubballi"]],"orders":[[101,1,800],[102,1,1200],[103,2,300]]},{"customers":[[11,"Nila","Mysuru"],[12,"Nila","Bengaluru"],[13,"Om","Bengaluru"],[14,"Zoya","Mysuru"]],"orders":[[201,12,0],[202,14,400],[203,12,1500]]},{"customers":[[21,"Ira","Bengaluru"],[22,"Ravi","Mysuru"]],"orders":[]}],"modules":[{"id":"sql.module","version":"sql-pilot-1.0.0","title":"SQL foundation","objectiveIds":["select.objective","inner.objective","left.objective"]}],"objectives":[{"id":"select.objective","version":"sql-pilot-1.0.0","text":"Retrieve and filter named columns from one table.","taskIds":["filter"],"required":true},{"id":"inner.objective","version":"sql-pilot-1.0.0","text":"Join related rows on identifiers without losing one-to-many matches.","taskIds":["match"],"required":true},{"id":"left.objective","version":"sql-pilot-1.0.0","text":"Preserve unmatched customers and identify missing relationships using NULL.","taskIds":["missing"],"required":true}],"lessons":[{"id":"select","version":"sql-pilot-1.0.0","title":"1. Read a table and select the right rows","objectiveIds":["select.objective"],"prerequisites":"No SQL experience required. A table contains rows (records) and named columns (fields). Each customer has a unique id.","minutes":40,"teach":["SELECT names the columns you want to return. FROM names the table. WHERE keeps rows for which a condition is true. Text values use single quotes. A semicolon may end one statement.","For example, SELECT name FROM customers WHERE city = ''Mysuru''; returns customer names from Mysuru. Column names are not quoted as text. SQL keywords are case-insensitive.","An id identifies one record. Two customers may have the same name. Select exactly the requested columns in the requested order. Row order is unspecified unless ORDER BY is used; our checks compare rows without requiring an order.","This pilot runs the common SELECT/JOIN subset in SQLite. Microsoft references teach T-SQL; TOP, dialect-specific functions and SQL Server tooling are outside this pilot."],"example":{"problem":"List the id and name of customers living in Hubballi in the displayed sample.","sql":"SELECT id, name FROM customers WHERE city = ''Hubballi'';","trace":["Start with all four customer rows.","Check the city of each row: only Dev matches.","Return only id and name: [4, Dev]."],"verify":"Check the matching row and confirm two output columns. If no city matches, zero rows is correct.","mistakes":"SELECT city returns the wrong column. Omitting WHERE includes other cities. Never assume one customer per city.","tradeoff":"Selecting explicit columns keeps the result contract clear; SELECT * changes when the table schema changes.","answer":"SELECT id, name FROM customers WHERE city = ''Hubballi'';"},"guided":{"prompt":"Return names of customers from Mysuru. Complete the pattern: SELECT <column> FROM customers WHERE <column> = <text value>.","scaffold":"SELECT ___ FROM customers WHERE ___ = ''Mysuru'';","reference":"SELECT name FROM customers WHERE city = ''Mysuru'';"},"taskIds":["filter"]},{"id":"inner","version":"sql-pilot-1.0.0","title":"2. Connect customers and orders","objectiveIds":["inner.objective"],"prerequisites":"SELECT, FROM and WHERE from lesson 1. orders.customer_id points to customers.id. A customer may have zero, one or many orders.","minutes":40,"teach":["INNER JOIN combines pairs of rows satisfying ON. It keeps matching pairs only. One customer with two orders produces two result rows; that is expected, not an accidental duplicate.","Use table aliases such as c for customers and o for orders. c.id identifies a customer; o.id identifies an order. The relationship is c.id = o.customer_id, not c.id = o.id.","Select columns from either table using alias.column. An inner join excludes a customer with no matching order. Output can contain repeated customer names because names are not unique identifiers."],"example":{"problem":"Return customer id and order amount for orders greater than 900 in the sample.","sql":"SELECT c.id, o.amount FROM customers AS c INNER JOIN orders AS o ON c.id = o.customer_id WHERE o.amount > 900;","trace":["Customer 1 matches orders 101 and 102.","Customer 2 matches order 103; customers 3 and 4 match none.","Apply amount > 900: only order 102 remains.","Return [1, 1200]."],"verify":"Match on customer_id first; verify that each surviving order meets the amount filter.","mistakes":"Joining c.id to o.id compares unrelated IDs. DISTINCT can conceal a wrong result or remove legitimate rows.","tradeoff":"INNER JOIN is appropriate when only existing matches are needed; it cannot report customers who have no orders.","answer":"SELECT c.id, o.amount FROM customers AS c INNER JOIN orders AS o ON c.id = o.customer_id WHERE o.amount > 900;"},"guided":{"prompt":"Return customer names and order amounts for all matching customer/order pairs. Fill the relationship between the two tables.","scaffold":"SELECT c.name, o.amount FROM customers AS c INNER JOIN orders AS o ON ___ = ___;","reference":"SELECT c.name, o.amount FROM customers AS c INNER JOIN orders AS o ON c.id = o.customer_id;"},"taskIds":["match"]},{"id":"left","version":"sql-pilot-1.0.0","title":"3. Find the customers missing from the order list","objectiveIds":["left.objective"],"prerequisites":"Inner joins and qualified columns from lesson 2. NULL means a missing/unknown value; it is not zero or an empty string.","minutes":40,"teach":["LEFT JOIN keeps every row from the left table. If the ON relationship finds no right-hand row, the right-hand columns are NULL. Matched customers still produce one row per matching order.","To find customers without orders, preserve customers on the left, join on the relationship, then filter for a missing right-side identifier: WHERE o.id IS NULL. Use IS NULL, not = NULL.","Test a right-hand column known to be non-null when a match exists, such as the order primary key. amount = 0 is a legitimate order; a zero amount does not mean no order. WHERE conditions on right-side values can remove unmatched rows and unintentionally undo the purpose of LEFT JOIN.","AND requires both conditions to be true. The ON relationship may include a condition such as c.id = o.customer_id AND o.amount > 900. Then only sufficiently large orders match, while all left-hand customers are still preserved. In our sample, customer 1 matches order 102; the other customers have NULL order columns for this qualified relationship. You can then use a WHERE missingness check to find customers without any qualifying match."],"example":{"problem":"Show customer id and order id for all customers, including those without orders.","sql":"SELECT c.id, o.id FROM customers AS c LEFT JOIN orders AS o ON c.id = o.customer_id;","trace":["Customer 1 produces [1,101] and [1,102].","Customer 2 produces [2,103].","Customers 3 and 4 have no matches: [3,NULL] and [4,NULL]."],"verify":"Every customer appears at least once; matching order rows remain intact.","mistakes":"INNER JOIN removes unmatched customers. = NULL does not test missingness. A customer with zero-value order is still matched.","tradeoff":"LEFT JOIN makes missing relationships visible, but produces more rows than the customer count when customers have multiple orders.","answer":"SELECT c.id, o.id FROM customers AS c LEFT JOIN orders AS o ON c.id = o.customer_id;"},"guided":{"prompt":"Return names of customers without orders. The join is supplied; complete the missingness check.","scaffold":"SELECT c.name FROM customers AS c LEFT JOIN orders AS o ON c.id = o.customer_id WHERE ___ IS NULL;","reference":"SELECT c.name FROM customers AS c LEFT JOIN orders AS o ON c.id = o.customer_id WHERE o.id IS NULL;"},"taskIds":["missing"]}],"tasks":[{"id":"filter","title":"Independent query: Bengaluru customers","problem":"Return id and name, in that column order, for every customer whose city is ''Bengaluru''. Do not hardcode customer IDs or names. It must work on different customer data.","reference":"SELECT id, name FROM customers WHERE city = ''Bengaluru'';","hints":["Identify the table and the two output columns before writing the condition.","Filter the city column by the required text, not by customer IDs."],"rubric":["Returns exactly id and name.","Filters by the city requirement and works on changed records.","Explains how the WHERE condition selects rows and an empty-result case."],"version":"sql-pilot-1.0.0","examples":"Use the displayed dataset and check edge cases described in the problem.","format":"sql","objectiveIds":["select.objective"],"rubricId":"select.rubric","lessonId":"select","preparation":["select"],"requirement":"required","policy":"practice"},{"id":"match","title":"Independent query: who placed each order?","problem":"Return customer name and order id, in that column order, for every matching customer/order pair. Include every order even when the same customer has several. Do not hardcode rows.","reference":"SELECT c.name, o.id FROM customers AS c INNER JOIN orders AS o ON c.id = o.customer_id;","hints":["The output needs one column from each table. Start by identifying the relationship.","customers.id matches orders.customer_id. Each matching order should produce one row."],"rubric":["Returns name and order id in the requested order.","Preserves multiple orders per customer; works with repeated names and no orders.","Explains the join key and why customers without orders are absent."],"version":"sql-pilot-1.0.0","examples":"Use the displayed dataset and check edge cases described in the problem.","format":"sql","objectiveIds":["inner.objective"],"rubricId":"inner.rubric","lessonId":"inner","preparation":["inner"],"requirement":"required","policy":"practice"},{"id":"missing","title":"Independent query: customers without orders","problem":"Return customer id and customer name, in that order, for customers with no orders. A zero-value order counts as an order. Your query must work when nobody or everybody has an order.","reference":"SELECT c.id, c.name FROM customers AS c LEFT JOIN orders AS o ON c.id = o.customer_id WHERE o.id IS NULL;","hints":["You must preserve customers even when the other table has no match.","After joining, inspect the order identifier for missingness. A zero amount is not missingness."],"rubric":["Returns customer id and name for unmatched customers only.","Uses the relationship correctly and handles zero-value orders and empty orders.","Explains preservation of customers and why IS NULL is appropriate."],"version":"sql-pilot-1.0.0","examples":"Use the displayed dataset and check edge cases described in the problem.","format":"sql","objectiveIds":["left.objective"],"rubricId":"left.rubric","lessonId":"left","preparation":["left"],"requirement":"required","policy":"practice"},{"id":"project","title":"Independent mini-project: find gaps in customer activity","problem":"Choose the appropriate approach to return id and name of customers who have no orders with amount >= 1000. A customer with only smaller orders should be included. A customer with at least one qualifying order should be excluded, even if they also have a smaller order. Explain where you apply the amount condition, give one counterexample to a tempting wrong query, and describe verification. All necessary SELECT, JOIN, ON, WHERE and NULL concepts are taught above; this is a new application of their combination.","reference":"SELECT c.id, c.name FROM customers AS c LEFT JOIN orders AS o ON c.id = o.customer_id AND o.amount >= 1000 WHERE o.id IS NULL;","hints":["Think of the relationship as a qualifying order, rather than any order.","The ON condition can include both the identifier relationship and the minimum amount."],"rubric":["Returns the correct population across multiple datasets.","Explains why the qualifying amount belongs in the matching rule for this approach.","Provides a counterexample and a test; explanation requires human review."],"version":"sql-pilot-1.0.0","examples":"Use customer and order relationships; verify unmatched and zero-value orders.","format":"sql","objectiveIds":["select.objective","inner.objective","left.objective"],"rubricId":"sql.project.rubric","lessonId":"left","preparation":["select","inner","left"],"requirement":"required","policy":"practice"}],"rubrics":[{"id":"select.rubric","version":"sql-pilot-1.0.0","criteria":["Returns exactly id and name.","Filters by the city requirement and works on changed records.","Explains how the WHERE condition selects rows and an empty-result case."],"levels":["Not attempted","Attempted or unassessed","Fixture checks passed; explanation pending","Independent demonstration requires later review"]},{"id":"inner.rubric","version":"sql-pilot-1.0.0","criteria":["Returns name and order id in the requested order.","Preserves multiple orders per customer; works with repeated names and no orders.","Explains the join key and why customers without orders are absent."],"levels":["Not attempted","Attempted or unassessed","Fixture checks passed; explanation pending","Independent demonstration requires later review"]},{"id":"left.rubric","version":"sql-pilot-1.0.0","criteria":["Returns customer id and name for unmatched customers only.","Uses the relationship correctly and handles zero-value orders and empty orders.","Explains preservation of customers and why IS NULL is appropriate."],"levels":["Not attempted","Attempted or unassessed","Fixture checks passed; explanation pending","Independent demonstration requires later review"]},{"id":"sql.project.rubric","version":"sql-pilot-1.0.0","criteria":["Returns the correct population across multiple datasets.","Explains why the qualifying amount belongs in the matching rule for this approach.","Provides a counterexample and a test; explanation requires human review."],"levels":["Not attempted","Unassessed","Output checks passed; explanation pending"]}],"placements":[{"id":"select.placement","kind":"lesson","targetId":"select","requirement":"required","why":"Retrieve and filter named columns from one table.","objectiveIds":["select.objective"]},{"id":"inner.placement","kind":"lesson","targetId":"inner","requirement":"required","why":"Join related rows on identifiers without losing one-to-many matches.","objectiveIds":["inner.objective"]},{"id":"left.placement","kind":"lesson","targetId":"left","requirement":"required","why":"Preserve unmatched customers and identify missing relationships using NULL.","objectiveIds":["left.objective"]},{"id":"sql.project.placement","kind":"project","targetId":"project","requirement":"required","why":"Combine retrieval and relationship reasoning in one independently explained query.","objectiveIds":["select.objective","inner.objective","left.objective"]}]}'::jsonb);

-- Adopt existing SQL work without erasing the original workspace or resetting versions.
INSERT INTO public.learning_enrollments(user_id,programme_id,version,state)
SELECT w.user_id,'sql-foundation',w.state->>'version',jsonb_build_object(
 'consent',true,'goal','Continue preserved SQL learning','experience',coalesce(w.state#>>'{profile,route}','beginner'),
 'studied',coalesce(w.state->'studied','[]'::jsonb),'drafts',coalesce((SELECT jsonb_object_agg(k,jsonb_build_object('answer',v->>'query','reasoning',v->>'reasoning','savedAt',v->>'savedAt')) FROM jsonb_each(coalesce(w.state->'drafts','{}'::jsonb)) d(k,v)),'{}'::jsonb),
 'exposure',coalesce(w.state->'exposure','{}'::jsonb),'resume',CASE WHEN w.state->'active' IS NOT NULL AND w.state->'active'<>'null'::jsonb THEN jsonb_build_object('lessonId',coalesce((SELECT l->>'id' FROM public.learning_programme_versions p,jsonb_array_elements(p.manifest->'lessons') l WHERE p.programme_id='sql-foundation' AND p.version=w.state->>'version' AND l->'taskIds' ? (w.state#>>'{active,taskId}') LIMIT 1),'left'),'taskId',w.state#>>'{active,taskId}','stage','attempt') ELSE NULL END,
 'reviews',coalesce(w.state->'revision','[]'::jsonb),'taskEvidence','{}'::jsonb,'legacyImported',true)
FROM public.learning_workspaces w JOIN public.learning_programme_versions p ON p.programme_id='sql-foundation' AND p.version=w.state->>'version'
WHERE w.state->>'consent'='true';
INSERT INTO public.learning_attempt_records(id,user_id,enrollment_id,task_id,task_version,body)
SELECT (a->>'id')::uuid,e.user_id,e.id,a->>'taskId',coalesce(a->>'version',e.version),
 a||jsonb_build_object('answer',a->>'query','taskVersion',coalesce(a->>'version',e.version))
FROM public.learning_workspaces w JOIN public.learning_enrollments e ON e.user_id=w.user_id AND e.programme_id='sql-foundation' AND e.version=w.state->>'version',
jsonb_array_elements(coalesce(w.state->'attempts','[]'::jsonb)) a;
UPDATE public.learning_enrollments e SET state=jsonb_set(state,'{taskEvidence}',coalesce((SELECT jsonb_object_agg(task_id,summary) FROM (
 SELECT task_id,jsonb_build_object('attempts',count(*),'evaluated',bool_or(coalesce((body#>>'{result,ok}')::boolean,false)),
 'passed',bool_or(coalesce((body#>>'{result,passed}')::boolean,false)),'referenceViewed',bool_or(coalesce((body->>'referencePreviouslyViewed')::boolean,false))) summary
 FROM public.learning_attempt_records a WHERE a.enrollment_id=e.id GROUP BY task_id) counts),'{}'::jsonb)) WHERE programme_id='sql-foundation';
INSERT INTO public.learning_activity_records(user_id,enrollment_id,kind,subject,occurred_at,detail)
SELECT e.user_id,e.id,v->>'action',coalesce(v->>'detail',''),(v->>'time')::timestamptz,jsonb_build_object('version',e.version,'source','preserved SQL workspace')
FROM public.learning_workspaces w JOIN public.learning_enrollments e ON e.user_id=w.user_id AND e.programme_id='sql-foundation' AND e.version=w.state->>'version',
jsonb_array_elements(coalesce(w.state->'events','[]'::jsonb)) v WHERE v->>'action'<>'submit';
NOTIFY pgrst,'reload schema';

INSERT INTO public.schema_migrations(version) VALUES ('016_connected_learning.sql');

-- Reviewed module composition and responsible publication.
CREATE TABLE public.learning_review_staff (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE, can_author boolean NOT NULL DEFAULT false,
 can_review boolean NOT NULL DEFAULT false, active boolean NOT NULL DEFAULT true
);
CREATE TABLE public.learning_course_assets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), kind text NOT NULL CHECK(kind IN ('module','section','programme')),
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','in_review','changes_requested','approved','published','outdated')),
 revision integer NOT NULL DEFAULT 0, payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object' AND octet_length(payload::text)<=524288),
 created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL, reviewer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 reviewed_at timestamptz, review_note text NOT NULL DEFAULT '', parent_id uuid REFERENCES public.learning_course_assets(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.learning_asset_health (
 asset_id uuid PRIMARY KEY REFERENCES public.learning_course_assets(id) ON DELETE CASCADE,
 status text NOT NULL CHECK(status IN ('reachable','unavailable','needs-review')), checked_at timestamptz NOT NULL DEFAULT now(), detail text NOT NULL
);
CREATE TABLE public.learning_review_audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 asset_id uuid REFERENCES public.learning_course_assets(id), action text NOT NULL, note text NOT NULL, occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.learning_course_plans (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, revision integer NOT NULL DEFAULT 0,
 config jsonb NOT NULL, preview jsonb NOT NULL, enrollment_id uuid REFERENCES public.learning_enrollments(id), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,user_id)
);
CREATE TABLE public.learning_course_proposals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 request_id uuid NOT NULL, fingerprint text NOT NULL, plan_id uuid NOT NULL, base_revision integer NOT NULL,
 config jsonb NOT NULL, preview jsonb NOT NULL, manifest jsonb NOT NULL, applied boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,request_id)
);
ALTER TABLE public.learning_task_reports ADD COLUMN triage_status text NOT NULL DEFAULT 'received' CHECK(triage_status IN ('received','investigating','resolved','deferred'));
ALTER TABLE public.learning_task_reports ADD COLUMN reviewer_note text NOT NULL DEFAULT '';
ALTER TABLE public.learning_task_reports ADD COLUMN triaged_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.learning_task_reports ADD COLUMN triaged_at timestamptz;
ALTER TABLE public.resource_link_reports ADD COLUMN reviewer_note text NOT NULL DEFAULT '';
ALTER TABLE public.resource_link_reports ADD COLUMN triaged_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.resource_link_reports ADD COLUMN triaged_at timestamptz;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['learning_review_staff','learning_course_assets','learning_asset_health','learning_review_audit','learning_course_plans','learning_course_proposals'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',t);
  EXECUTE format('GRANT ALL ON public.%I TO service_role',t);
 END LOOP;
 FOREACH t IN ARRAY ARRAY['learning_course_plans','learning_course_proposals'] LOOP
  EXECUTE format('GRANT SELECT ON public.%I TO authenticated',t);
  EXECUTE format('CREATE POLICY owner_read ON public.%I FOR SELECT TO authenticated USING(auth.uid()=user_id)',t);
 END LOOP;
END $$;
-- Owner-readable proposal metadata must never expose unreleased task references.
REVOKE SELECT ON public.learning_course_proposals FROM authenticated;
GRANT SELECT(id,user_id,request_id,fingerprint,plan_id,base_revision,config,preview,applied,created_at) ON public.learning_course_proposals TO authenticated;
GRANT USAGE,SELECT ON SEQUENCE public.learning_review_audit_id_seq TO service_role;

CREATE FUNCTION public.transition_course_asset(p_actor uuid,p_id uuid,p_revision integer,p_action text,p_payload jsonb,p_note text,p_attested boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.learning_course_assets; staff public.learning_review_staff; next_status text;
BEGIN
 SELECT * INTO staff FROM public.learning_review_staff WHERE user_id=p_actor AND active;
 IF NOT FOUND THEN RAISE SQLSTATE 'PT403' USING MESSAGE='Author/reviewer access is required.'; END IF;
 SELECT * INTO a FROM public.learning_course_assets WHERE id=p_id FOR UPDATE;
 IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Asset not found.'; END IF;
 IF p_revision IS NULL OR a.revision<>p_revision THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Asset changed. Reload before reviewing.'; END IF;
 IF p_action IN ('edit','submit') AND NOT staff.can_author THEN RAISE SQLSTATE 'PT403' USING MESSAGE='Author access is required.'; END IF;
 IF p_action IN ('approve','publish','request-changes','outdated') AND NOT staff.can_review THEN RAISE SQLSTATE 'PT403' USING MESSAGE='Reviewer access is required.'; END IF;
 CASE p_action
 WHEN 'edit' THEN
  IF a.status NOT IN ('draft','changes_requested') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Published/reviewed content is immutable. Create a replacement draft.'; END IF;
  UPDATE public.learning_course_assets SET payload=p_payload,status='draft',revision=revision+1,reviewer_id=NULL,reviewed_at=NULL WHERE id=p_id;
 WHEN 'submit' THEN
  IF a.status NOT IN ('draft','changes_requested') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Submit a draft for review.'; END IF;
  UPDATE public.learning_course_assets SET status='in_review',revision=revision+1 WHERE id=p_id;
 WHEN 'approve' THEN
  IF a.status<>'in_review' OR p_attested IS DISTINCT FROM true OR length(trim(p_note))<12 THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Review the actual content, alignment, prerequisites, costs and reuse rights; record an explicit human attestation and review note.'; END IF;
  UPDATE public.learning_course_assets SET status='approved',revision=revision+1,reviewer_id=p_actor,reviewed_at=clock_timestamp(),review_note=p_note WHERE id=p_id;
 WHEN 'publish' THEN
  IF a.status<>'approved' OR a.reviewer_id IS NULL THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Human approval is required before publication.'; END IF;
  IF a.kind='section' THEN
   IF NOT EXISTS(SELECT 1 FROM public.resources WHERE id=(a.payload->>'resourceId')::uuid AND status='approved' AND link=a.payload->>'url') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Approve the linked Library resource separately first.'; END IF;
   IF NOT EXISTS(SELECT 1 FROM public.learning_asset_health WHERE asset_id=p_id AND status='reachable' AND checked_at>now()-interval '30 days') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='A recent successful link check is required; it does not replace coverage review.'; END IF;
  END IF;
  UPDATE public.learning_course_assets SET status='published',revision=revision+1 WHERE id=p_id;
 WHEN 'request-changes' THEN
  IF a.status NOT IN ('in_review','approved') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='This asset is not awaiting review.'; END IF;
  UPDATE public.learning_course_assets SET status='changes_requested',revision=revision+1,review_note=p_note WHERE id=p_id;
 WHEN 'outdated' THEN
  UPDATE public.learning_course_assets SET status='outdated',revision=revision+1,review_note=p_note WHERE id=p_id;
 ELSE RAISE SQLSTATE 'PT400' USING MESSAGE='Unknown review action.';
 END CASE;
 INSERT INTO public.learning_review_audit(actor_id,asset_id,action,note) VALUES(p_actor,p_id,p_action,p_note);
 RETURN (SELECT to_jsonb(r) FROM public.learning_course_assets r WHERE id=p_id);
END $$;

CREATE FUNCTION public.apply_course_proposal(p_user uuid,p_proposal uuid,p_consent boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE proposal public.learning_course_proposals; plan public.learning_course_plans; asset jsonb; a public.learning_course_assets;
 new_enrollment uuid; same_content boolean; new_version text; initial jsonb;
BEGIN
 IF p_consent IS DISTINCT FROM true THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Review and consent to the proposed route before applying.'; END IF;
 SELECT * INTO proposal FROM public.learning_course_proposals WHERE id=p_proposal AND user_id=p_user FOR UPDATE;
 IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Proposal not found.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(proposal.plan_id::text,317));
 SELECT * INTO plan FROM public.learning_course_plans WHERE id=proposal.plan_id AND user_id=p_user FOR UPDATE;
 IF plan.id IS NULL AND EXISTS(SELECT 1 FROM public.learning_course_plans WHERE id=proposal.plan_id) THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Plan not found.'; END IF;
 IF proposal.applied THEN RETURN to_jsonb(plan); END IF;
 IF (plan.id IS NULL AND proposal.base_revision<>-1) OR (plan.id IS NOT NULL AND plan.revision<>proposal.base_revision) THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Plan changed. Preview again; existing work is retained.'; END IF;
 IF jsonb_array_length(proposal.preview->'blockers')>0 THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Resolve the preview blockers before enrolling.'; END IF;
 FOR asset IN SELECT * FROM jsonb_array_elements(proposal.preview->'assetVersions') LOOP
  SELECT * INTO a FROM public.learning_course_assets WHERE id=(asset->>'id')::uuid FOR SHARE;
  IF FOUND AND a.kind='section' AND (asset->>'required')::boolean=false THEN CONTINUE; END IF;
  IF NOT FOUND OR a.status<>'published' OR a.reviewer_id IS NULL OR a.reviewed_at IS NULL OR a.revision<>(asset->>'revision')::integer OR a.reviewed_at<now()-interval '90 days' THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Reviewed content changed or needs review. Preview again.'; END IF;
  IF a.kind='section' AND (asset->>'required')::boolean THEN
   IF NOT EXISTS(SELECT 1 FROM public.learning_asset_health WHERE asset_id=a.id AND status='reachable' AND checked_at>now()-interval '30 days') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Required provider section is unavailable or needs review. Choose a reviewed alternative or pause.'; END IF;
   IF NOT EXISTS(SELECT 1 FROM public.resources WHERE id=(a.payload->>'resourceId')::uuid AND status='approved' AND link=a.payload->>'url') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Required Library resource is no longer available.'; END IF;
  END IF;
 END LOOP;
 same_content=plan.id IS NOT NULL AND plan.config->'moduleIds'=proposal.config->'moduleIds' AND plan.config->'sectionIds'=proposal.config->'sectionIds';
 IF same_content THEN
  new_enrollment=plan.enrollment_id;
  UPDATE public.learning_enrollments SET state=jsonb_set(state,'{goal}',proposal.config->'goal'),revision=revision+1,updated_at=clock_timestamp() WHERE id=new_enrollment AND user_id=p_user;
 ELSE
  new_version='route-'||(proposal.base_revision+2)::text;
  INSERT INTO public.learning_programme_versions(programme_id,version,manifest) VALUES('custom-'||proposal.plan_id::text,new_version,proposal.manifest||jsonb_build_object('id','custom-'||proposal.plan_id::text,'version',new_version));
  initial=jsonb_build_object('consent',true,'goal',proposal.config->>'goal','experience',CASE WHEN proposal.config->>'experience'='upgrader' THEN 'upgrader' ELSE 'beginner' END,'studied','[]'::jsonb,'drafts','{}'::jsonb,'exposure','{}'::jsonb,'resume',NULL,'taskEvidence','{}'::jsonb,'reviews','[]'::jsonb);
  INSERT INTO public.learning_enrollments(user_id,programme_id,version,state) VALUES(p_user,'custom-'||proposal.plan_id::text,new_version,initial) RETURNING id INTO new_enrollment;
 END IF;
 INSERT INTO public.learning_course_plans(id,user_id,revision,config,preview,enrollment_id) VALUES(proposal.plan_id,p_user,proposal.base_revision+1,proposal.config,proposal.preview,new_enrollment)
 ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,config=excluded.config,preview=excluded.preview,enrollment_id=excluded.enrollment_id,updated_at=clock_timestamp();
 UPDATE public.learning_course_proposals SET applied=true WHERE id=p_proposal;
 INSERT INTO public.learning_activity_records(user_id,enrollment_id,kind,subject,detail) VALUES(p_user,new_enrollment,'course plan applied',proposal.plan_id::text,jsonb_build_object('paused',proposal.config->'paused','weeklyHours',proposal.config->'hoursPerWeek','evidence','planning activity only'));
 RETURN (SELECT to_jsonb(r) FROM public.learning_course_plans r WHERE id=proposal.plan_id);
END $$;
REVOKE ALL ON FUNCTION public.transition_course_asset(uuid,uuid,integer,text,jsonb,text,boolean),public.apply_course_proposal(uuid,uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.transition_course_asset(uuid,uuid,integer,text,jsonb,text,boolean),public.apply_course_proposal(uuid,uuid,boolean) TO service_role;
NOTIFY pgrst,'reload schema';

INSERT INTO public.resources(id,title,link,type,depth,status,curation) VALUES ('78334d8d-ba35-5bb3-93e5-a0a36076df2e','Use inner joins — Microsoft Learn','https://learn.microsoft.com/en-us/training/modules/query-multiple-tables-with-joins/3a-inner-joins','course','guided','pending','{"researchProposal":true,"humanReviewRequired":true}'::jsonb) ON CONFLICT(id) DO NOTHING;

INSERT INTO public.resources(id,title,link,type,depth,status,curation) VALUES ('9cbc5efb-f8ac-59ea-a0af-bd146fe942fc','Use outer joins — Microsoft Learn','https://learn.microsoft.com/en-us/training/modules/query-multiple-tables-with-joins/3b-outer-joins','course','guided','pending','{"researchProposal":true,"humanReviewRequired":true}'::jsonb) ON CONFLICT(id) DO NOTHING;

INSERT INTO public.resources(id,title,link,type,depth,status,curation) VALUES ('a191ce95-4cb4-526c-803e-81961c7268ea','IBM SkillsBuild AI learning — discovery candidate','https://skillsbuild.org/learning-catalog','course','guided','pending','{"researchProposal":true,"humanReviewRequired":true}'::jsonb) ON CONFLICT(id) DO NOTHING;

INSERT INTO public.resources(id,title,link,type,depth,status,curation) VALUES ('15dac982-91c1-5ae5-ab10-6140956380f2','AWS Cloud Essentials Learning Plan — discovery candidate','https://aws.amazon.com/training/learn-about/cloud-practitioner/','course','guided','pending','{"researchProposal":true,"humanReviewRequired":true}'::jsonb) ON CONFLICT(id) DO NOTHING;

INSERT INTO public.resources(id,title,link,type,depth,status,curation) VALUES ('cf62af6f-a10d-5bba-ba3e-f7d384c8a9af','Introduction to Generative AI — discovery candidate','https://www.skills.google/course_templates/536','course','guided','pending','{"researchProposal":true,"humanReviewRequired":true}'::jsonb) ON CONFLICT(id) DO NOTHING;
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('0c57e2a1-9fbf-5180-8fd8-3b67ec1c8805','section','{"provider":"Microsoft","title":"Use inner joins — Microsoft Learn","url":"https://learn.microsoft.com/en-us/training/modules/query-multiple-tables-with-joins/3a-inner-joins","resourceId":"78334d8d-ba35-5bb3-93e5-a0a36076df2e","section":"Use inner joins","sourceProgrammeId":"sql-foundation","sourceVersion":"sql-pilot-1.0.0","objectiveIds":["inner.objective"],"taskIds":["match"],"prerequisites":["SELECT and filtering before joins"],"coverage":"Candidate reading for matching rows using a relationship. HailMary aliases, exercise dataset and explanation still need a reviewed application bridge.","gaps":"Proposed mapping only. A human must verify this exact section against the task, preparation and rubric; use a reviewed bridge for any gap.","provenance":"Assistant research proposal from official public pages; not human approval. No provider content was copied into HailMary lessons or AI context.","access":"Provider-hosted reading; account and lab conditions may differ.","restrictions":"Confirm regional, age, language, account and time conditions with the provider. No endorsement or credential equivalence is implied.","costs":{"learning":{"status":"free","detail":"Microsoft Learn FAQ states training is free. This does not make a certification exam free."},"credential":{"status":"unknown","detail":"A badge/achievement claim is not evidence of a free professional certification; confirm current terms."},"exam":{"status":"unknown","detail":"No certification exam price or inclusion verified."},"lab":{"status":"unknown","detail":"Do not assume provider labs or cloud accounts are free."}},"license":"link-only","researchedAt":"2026-12-05","evidenceUrls":["https://learn.microsoft.com/en-us/training/modules/query-multiple-tables-with-joins/3a-inner-joins","https://learn.microsoft.com/en-us/training/support/faq"],"studyHours":[0.1,0.25]}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('6d7e5b99-a989-5240-8e45-d9eb79201800','section','{"provider":"Microsoft","title":"Use outer joins — Microsoft Learn","url":"https://learn.microsoft.com/en-us/training/modules/query-multiple-tables-with-joins/3b-outer-joins","resourceId":"9cbc5efb-f8ac-59ea-a0af-bd146fe942fc","section":"Use outer joins","sourceProgrammeId":"sql-foundation","sourceVersion":"sql-pilot-1.0.0","objectiveIds":["left.objective"],"taskIds":["missing"],"prerequisites":["SELECT and filtering before joins"],"coverage":"Candidate reading for retaining unmatched rows. The NULL-identifier anti-join task needs explicit human coverage verification.","gaps":"Proposed mapping only. A human must verify this exact section against the task, preparation and rubric; use a reviewed bridge for any gap.","provenance":"Assistant research proposal from official public pages; not human approval. No provider content was copied into HailMary lessons or AI context.","access":"Provider-hosted reading; account and lab conditions may differ.","restrictions":"Confirm regional, age, language, account and time conditions with the provider. No endorsement or credential equivalence is implied.","costs":{"learning":{"status":"free","detail":"Microsoft Learn FAQ states training is free. This does not make a certification exam free."},"credential":{"status":"unknown","detail":"A badge/achievement claim is not evidence of a free professional certification; confirm current terms."},"exam":{"status":"unknown","detail":"No certification exam price or inclusion verified."},"lab":{"status":"unknown","detail":"Do not assume provider labs or cloud accounts are free."}},"license":"link-only","researchedAt":"2026-12-05","evidenceUrls":["https://learn.microsoft.com/en-us/training/modules/query-multiple-tables-with-joins/3b-outer-joins","https://learn.microsoft.com/en-us/training/support/faq"],"studyHours":[0.1,0.25]}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('7637cedb-11ec-5335-8a00-389c1ae7ceb4','section','{"provider":"IBM","title":"IBM SkillsBuild AI learning — discovery candidate","url":"https://skillsbuild.org/learning-catalog","resourceId":"a191ce95-4cb4-526c-803e-81961c7268ea","section":"AI catalogue; exact course section still requires review","sourceProgrammeId":"","sourceVersion":"","objectiveIds":[],"taskIds":[],"prerequisites":[],"coverage":"The older AI route redirected to a general catalogue. Do not claim an exact current course section or assessment mapping.","gaps":"Proposed mapping only. A human must verify this exact section against the task, preparation and rubric; use a reviewed bridge for any gap.","provenance":"Assistant research proposal from official public pages; not human approval. No provider content was copied into HailMary lessons or AI context.","access":"Provider-hosted reading; account and lab conditions may differ.","restrictions":"Confirm regional, age, language, account and time conditions with the provider. No endorsement or credential equivalence is implied.","costs":{"learning":{"status":"unknown","detail":"Specific offering access/cost not confirmed from the inspected public page."},"credential":{"status":"unknown","detail":"A badge/achievement claim is not evidence of a free professional certification; confirm current terms."},"exam":{"status":"unknown","detail":"No certification exam price or inclusion verified."},"lab":{"status":"unknown","detail":"Do not assume provider labs or cloud accounts are free."}},"license":"link-only","researchedAt":"2026-12-05","evidenceUrls":["https://skillsbuild.org/learning-catalog"],"studyHours":null}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('79d2ac9b-28a6-5aba-839e-f0e87b9a737a','section','{"provider":"Amazon / AWS","title":"AWS Cloud Essentials Learning Plan — discovery candidate","url":"https://aws.amazon.com/training/learn-about/cloud-practitioner/","resourceId":"15dac982-91c1-5ae5-ab10-6140956380f2","section":"Cloud practitioner learning-plan overview","sourceProgrammeId":"","sourceVersion":"","objectiveIds":[],"taskIds":[],"prerequisites":[],"coverage":"Current official page links a cloud-essentials plan; authenticated sections and specific credential/lab terms have not been inspected.","gaps":"Proposed mapping only. A human must verify this exact section against the task, preparation and rubric; use a reviewed bridge for any gap.","provenance":"Assistant research proposal from official public pages; not human approval. No provider content was copied into HailMary lessons or AI context.","access":"Provider-hosted reading; account and lab conditions may differ.","restrictions":"Confirm regional, age, language, account and time conditions with the provider. No endorsement or credential equivalence is implied.","costs":{"learning":{"status":"unknown","detail":"Specific offering access/cost not confirmed from the inspected public page."},"credential":{"status":"unknown","detail":"A badge/achievement claim is not evidence of a free professional certification; confirm current terms."},"exam":{"status":"unknown","detail":"No certification exam price or inclusion verified."},"lab":{"status":"unknown","detail":"Do not assume provider labs or cloud accounts are free."}},"license":"link-only","researchedAt":"2026-12-05","evidenceUrls":["https://aws.amazon.com/training/learn-about/cloud-practitioner/"],"studyHours":null}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('020d5a69-64ce-5f79-b38d-c24a7d3b710a','section','{"provider":"Google","title":"Introduction to Generative AI — discovery candidate","url":"https://www.skills.google/course_templates/536","resourceId":"cf62af6f-a10d-5bba-ba3e-f7d384c8a9af","section":"Course overview; authenticated activities unverified","sourceProgrammeId":"","sourceVersion":"","objectiveIds":[],"taskIds":[],"prerequisites":[],"coverage":"Public course overview describes generative-AI concepts. No claim of SQL/practical engineering coverage, a free exam or free lab is made.","gaps":"Proposed mapping only. A human must verify this exact section against the task, preparation and rubric; use a reviewed bridge for any gap.","provenance":"Assistant research proposal from official public pages; not human approval. No provider content was copied into HailMary lessons or AI context.","access":"Provider-hosted reading; account and lab conditions may differ.","restrictions":"Confirm regional, age, language, account and time conditions with the provider. No endorsement or credential equivalence is implied.","costs":{"learning":{"status":"unknown","detail":"Specific offering access/cost not confirmed from the inspected public page."},"credential":{"status":"unknown","detail":"A badge/achievement claim is not evidence of a free professional certification; confirm current terms."},"exam":{"status":"unknown","detail":"No certification exam price or inclusion verified."},"lab":{"status":"unknown","detail":"Do not assume provider labs or cloud accounts are free."}},"license":"link-only","researchedAt":"2026-12-05","evidenceUrls":["https://www.skills.google/course_templates/536"],"studyHours":null}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('db64de4b-5799-549d-9303-7b1f2d98a313','module','{"title":"Day 0 orientation bridge","sourceProgrammeId":"independent-engineer","sourceVersion":"foundation-slice-1.0.0","lessonIds":["ie.orientation.day0"],"taskIds":["ie.orientation.task"],"objectiveIds":["ie.orientation.day0.objective"],"prerequisiteModules":[],"requiredSections":[],"tools":["browser"],"goals":["general-engineering","data-analysis","backend-development"],"bridge":true,"deliverable":"An independently explained solution, normal/boundary traces and rubric self-review; correctness and transfer may remain unassessed.","effort":{"setup":[0.25,0.5],"instruction":[0.5,1.0],"practice":[0.5,1.5],"retries":[0.25,0.75],"assessment":[0.25,0.75],"project":[0,0.5],"revision":[0.5,1.0]}}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('e97a0724-bf9d-5622-a749-c38e6b62bc51','module','{"title":"First-week engineering foundation","sourceProgrammeId":"independent-engineer","sourceVersion":"foundation-slice-1.0.0","lessonIds":["ie.lesson.001","ie.lesson.002","ie.lesson.003","ie.lesson.004","ie.lesson.005","ie.lesson.006","ie.lesson.007"],"taskIds":["ie.task.original.001.01","ie.task.original.001.02","ie.task.original.001.03","ie.task.original.001.04","ie.task.original.002.01","ie.task.original.002.02","ie.task.original.002.03","ie.task.original.003.01","ie.task.original.003.02","ie.task.original.003.03","ie.task.original.004.01","ie.task.original.004.02","ie.task.original.004.03","ie.task.original.005.01","ie.task.original.005.02","ie.task.original.005.03","ie.task.original.006.01","ie.task.original.006.02","ie.task.original.006.03","ie.task.original.007.01","ie.task.original.007.02","ie.task.original.007.03"],"objectiveIds":["ie.lesson.001.objective","ie.lesson.002.objective","ie.lesson.003.objective","ie.lesson.004.objective","ie.lesson.005.objective","ie.lesson.006.objective","ie.lesson.007.objective"],"prerequisiteModules":["db64de4b-5799-549d-9303-7b1f2d98a313"],"requiredSections":[],"tools":["browser"],"goals":["general-engineering","data-analysis","backend-development"],"bridge":false,"deliverable":"An independently explained solution, normal/boundary traces and rubric self-review; correctness and transfer may remain unassessed.","effort":{"setup":[0.25,0.5],"instruction":[0.5,1.0],"practice":[0.5,1.5],"retries":[0.25,0.75],"assessment":[0.25,0.75],"project":[0,0.5],"revision":[0.5,1.0]}}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('ea3b8a96-5435-57ea-84d3-21cd6f168702','module','{"title":"SQL selection and filtering","sourceProgrammeId":"sql-foundation","sourceVersion":"sql-pilot-1.0.0","lessonIds":["select"],"taskIds":["filter"],"objectiveIds":["select.objective"],"prerequisiteModules":[],"requiredSections":[],"tools":["browser"],"goals":["general-engineering","data-analysis","backend-development"],"bridge":false,"deliverable":"An independently explained solution, normal/boundary traces and rubric self-review; correctness and transfer may remain unassessed.","effort":{"setup":[0.25,0.5],"instruction":[0.5,1.0],"practice":[0.5,1.5],"retries":[0.25,0.75],"assessment":[0.25,0.75],"project":[0,0.5],"revision":[0.5,1.0]}}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('457e135b-1456-530d-abc3-e174f4451cf4','module','{"title":"SQL inner-join application bridge","sourceProgrammeId":"sql-foundation","sourceVersion":"sql-pilot-1.0.0","lessonIds":["inner"],"taskIds":["match"],"objectiveIds":["inner.objective"],"prerequisiteModules":["ea3b8a96-5435-57ea-84d3-21cd6f168702"],"requiredSections":[],"tools":["browser"],"goals":["general-engineering","data-analysis","backend-development"],"bridge":true,"deliverable":"An independently explained solution, normal/boundary traces and rubric self-review; correctness and transfer may remain unassessed.","effort":{"setup":[0.25,0.5],"instruction":[0.5,1.0],"practice":[0.5,1.5],"retries":[0.25,0.75],"assessment":[0.25,0.75],"project":[0,0.5],"revision":[0.5,1.0]}}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('8103d6b3-c163-5de3-9310-2ae86bda2ad8','module','{"title":"SQL outer-join application bridge","sourceProgrammeId":"sql-foundation","sourceVersion":"sql-pilot-1.0.0","lessonIds":["left"],"taskIds":["missing"],"objectiveIds":["left.objective"],"prerequisiteModules":["ea3b8a96-5435-57ea-84d3-21cd6f168702"],"requiredSections":[],"tools":["browser"],"goals":["general-engineering","data-analysis","backend-development"],"bridge":true,"deliverable":"An independently explained solution, normal/boundary traces and rubric self-review; correctness and transfer may remain unassessed.","effort":{"setup":[0.25,0.5],"instruction":[0.5,1.0],"practice":[0.5,1.5],"retries":[0.25,0.75],"assessment":[0.25,0.75],"project":[0,0.5],"revision":[0.5,1.0]}}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('0eb94432-706a-58f7-a319-675a236d939a','module','{"title":"SQL practical project","sourceProgrammeId":"sql-foundation","sourceVersion":"sql-pilot-1.0.0","lessonIds":["select","inner","left"],"taskIds":["filter","match","missing","project"],"objectiveIds":["select.objective","inner.objective","left.objective"],"prerequisiteModules":[],"requiredSections":[],"tools":["browser"],"goals":["general-engineering","data-analysis","backend-development"],"bridge":false,"deliverable":"An independently explained solution, normal/boundary traces and rubric self-review; correctness and transfer may remain unassessed.","effort":{"setup":[0.25,0.5],"instruction":[0.5,1.0],"practice":[0.5,1.5],"retries":[0.25,0.75],"assessment":[0.25,0.75],"project":[0,0.5],"revision":[0.5,1.0]}}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('39e6c56d-d6e7-5994-92f4-4aeb46f84cde','programme','{"title":"Independent Engineer — Day 0–7 foundation slice","sourceProgrammeId":"independent-engineer","sourceVersion":"foundation-slice-1.0.0"}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('b1159822-2536-5986-9c44-3349daeb4f02','programme','{"title":"SQL foundation — preserved pilot","sourceProgrammeId":"sql-foundation","sourceVersion":"sql-pilot-1.0.0"}'::jsonb);

INSERT INTO public.schema_migrations(version) VALUES ('017_reviewed_course_builder.sql');

CREATE TABLE public.learning_review_requests (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 enrollment_id uuid NOT NULL REFERENCES public.learning_enrollments(id) ON DELETE CASCADE,
 attempt_id uuid NOT NULL REFERENCES public.learning_attempt_records(id) ON DELETE CASCADE,
 note text NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','reviewed','disputed')),
 revision integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(attempt_id)
);
CREATE TABLE public.learning_review_decisions (
 id uuid PRIMARY KEY, request_id uuid NOT NULL REFERENCES public.learning_review_requests(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, reviewer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 body jsonb NOT NULL, rubric_version text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE FUNCTION public.protect_learning_review_decision() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 RAISE EXCEPTION 'Review decisions are immutable. Append a correction; preserve the original decision.';
END $$;
CREATE TRIGGER learning_review_decision_immutable BEFORE UPDATE ON public.learning_review_decisions FOR EACH ROW EXECUTE FUNCTION public.protect_learning_review_decision();
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['learning_review_requests','learning_review_decisions'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',t);
  EXECUTE format('GRANT ALL ON public.%I TO service_role',t);
  EXECUTE format('GRANT SELECT ON public.%I TO authenticated',t);
  EXECUTE format('CREATE POLICY owner_read ON public.%I FOR SELECT TO authenticated USING(auth.uid()=user_id)',t);
 END LOOP;
END $$;

CREATE FUNCTION public.learning_attempt_review(p_actor uuid,p_request uuid,p_action text,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.learning_review_requests; e public.learning_enrollments; a public.learning_attempt_records;
 manifest jsonb; task jsonb; rubric jsonb; prior public.learning_review_decisions; decision uuid; outcome jsonb;
BEGIN
 IF p_action='request' THEN
  SELECT * INTO e FROM public.learning_enrollments WHERE id=(p_payload->>'enrollmentId')::uuid AND user_id=p_actor FOR UPDATE;
  IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Enrollment not found.'; END IF;
  SELECT * INTO a FROM public.learning_attempt_records WHERE id=(p_payload->>'attemptId')::uuid AND enrollment_id=e.id AND user_id=p_actor;
  IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Attempt not found.'; END IF;
  SELECT * INTO r FROM public.learning_review_requests WHERE id=p_request;
  IF FOUND THEN
   IF r.user_id<>p_actor OR r.attempt_id<>a.id OR r.note<>p_payload->>'note' THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Request identity reused for different work.'; END IF;
   RETURN to_jsonb(r);
  END IF;
  INSERT INTO public.learning_review_requests(id,user_id,enrollment_id,attempt_id,note) VALUES(p_request,p_actor,e.id,a.id,p_payload->>'note') RETURNING * INTO r;
  INSERT INTO public.learning_activity_records(user_id,enrollment_id,kind,subject,detail) VALUES(p_actor,e.id,'human review requested',a.task_id,jsonb_build_object('requestId',r.id,'attemptId',a.id));
  RETURN to_jsonb(r);
 END IF;
 SELECT * INTO r FROM public.learning_review_requests WHERE id=p_request FOR UPDATE;
 IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Review request not found.'; END IF;
 IF p_action='decide' THEN
  IF NOT EXISTS(SELECT 1 FROM public.learning_review_staff WHERE user_id=p_actor AND active AND can_review) THEN RAISE SQLSTATE 'PT403' USING MESSAGE='Provisioned reviewer access required.'; END IF;
  IF p_actor=r.user_id THEN RAISE SQLSTATE 'PT403' USING MESSAGE='A reviewer cannot grade their own attempt.'; END IF;
  decision=(p_payload->>'decisionId')::uuid;
  SELECT * INTO prior FROM public.learning_review_decisions WHERE id=decision;
  IF FOUND THEN
   IF prior.request_id<>r.id OR prior.reviewer_id<>p_actor OR prior.body<>p_payload THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Decision identity reused for different feedback.'; END IF;
   RETURN to_jsonb(prior);
  END IF;
 ELSIF p_action='dispute' THEN
  IF r.user_id<>p_actor THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Review request not found.'; END IF;
  IF r.status<>'reviewed' THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Only a completed review can be disputed.'; END IF;
 ELSE RAISE SQLSTATE 'PT400' USING MESSAGE='Unknown review operation.';
 END IF;
 IF r.revision IS DISTINCT FROM (p_payload->>'revision')::integer THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Review changed. Reload before acting.'; END IF;
 SELECT * INTO e FROM public.learning_enrollments WHERE id=r.enrollment_id AND user_id=r.user_id FOR UPDATE;
 SELECT * INTO a FROM public.learning_attempt_records WHERE id=r.attempt_id AND enrollment_id=e.id AND user_id=r.user_id;
 IF a.id IS NULL THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Attempt no longer available.'; END IF;
 IF p_action='dispute' THEN
  UPDATE public.learning_review_requests SET status='disputed',revision=revision+1 WHERE id=r.id;
  IF e.state#>ARRAY['humanReviews',a.id::text] IS NOT NULL THEN
   UPDATE public.learning_enrollments SET state=jsonb_set(state,ARRAY['humanReviews',a.id::text,'disputed'],'true'::jsonb),revision=revision+1,updated_at=clock_timestamp() WHERE id=e.id;
  END IF;
  INSERT INTO public.learning_activity_records(user_id,enrollment_id,kind,subject,detail) VALUES(r.user_id,e.id,'review disputed',a.task_id,jsonb_build_object('requestId',r.id,'note',p_payload->>'note'));
  RETURN jsonb_build_object('saved',true);
 END IF;
 SELECT v.manifest INTO manifest FROM public.learning_programme_versions v WHERE programme_id=e.programme_id AND version=e.version;
 SELECT t INTO task FROM jsonb_array_elements(manifest->'tasks') t WHERE t->>'id'=a.task_id AND t->>'version'=a.task_version;
 SELECT v INTO rubric FROM jsonb_array_elements(manifest->'rubrics') v WHERE v->>'id'=task->>'rubricId';
 IF task IS NULL OR rubric IS NULL THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Pinned task/rubric is unavailable; review cannot award credit.'; END IF;
 IF p_payload->>'verdict' NOT IN ('supported','revise') OR p_payload->>'verdict' IS NULL OR p_payload->'attested' IS DISTINCT FROM 'true'::jsonb
  OR length(trim(coalesce(p_payload->>'note','')))<12 OR length(p_payload->>'note')>4000
  OR jsonb_typeof(p_payload->'criteria') IS DISTINCT FROM 'array' THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Provide explicit attestation, rubric decisions and a substantive review note.'; END IF;
 IF jsonb_array_length(p_payload->'criteria')<>jsonb_array_length(rubric->'criteria') OR EXISTS(
  SELECT 1 FROM jsonb_array_elements(p_payload->'criteria') WITH ORDINALITY c(value,n)
  WHERE c.value->>'criterion' IS DISTINCT FROM rubric->'criteria'->>(c.n::integer-1) OR jsonb_typeof(c.value->'met') IS DISTINCT FROM 'boolean'
 ) THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Review each criterion from the actual pinned rubric in order.'; END IF;
 IF p_payload->>'verdict'='supported' AND (p_payload->'explanation' IS DISTINCT FROM 'true'::jsonb OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_payload->'criteria') c WHERE c->'met'<>'true'::jsonb)) THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Support requires explanation review and every rubric criterion met.'; END IF;
 INSERT INTO public.learning_review_decisions(id,request_id,user_id,reviewer_id,body,rubric_version) VALUES(decision,r.id,r.user_id,p_actor,p_payload,rubric->>'version');
 outcome=jsonb_build_object('taskId',a.task_id,'taskVersion',a.task_version,'verdict',p_payload->>'verdict','explanation',p_payload->'explanation',
  'kind',coalesce(a.body->>'kind','practice'),'transferFor',task->>'transferFor',
  'independent',coalesce(a.body->'assistance','{}'::jsonb)='{}'::jsonb AND coalesce((a.body->>'priorReferenceExposure')::boolean,false)=false,
  'submittedAt',a.body->>'submittedAt','reviewedAt',clock_timestamp(),'decisionId',decision,'reviewerId',p_actor,'note',p_payload->>'note','disputed',false);
 UPDATE public.learning_enrollments SET state=jsonb_set(jsonb_set(state,'{humanReviews}',coalesce(state->'humanReviews','{}'::jsonb)),ARRAY['humanReviews',a.id::text],outcome),revision=revision+1,updated_at=clock_timestamp() WHERE id=e.id;
 UPDATE public.learning_review_requests SET status='reviewed',revision=revision+1 WHERE id=r.id;
 INSERT INTO public.learning_activity_records(user_id,enrollment_id,kind,subject,detail) VALUES(r.user_id,e.id,'human rubric review',a.task_id,jsonb_build_object('decisionId',decision,'verdict',p_payload->>'verdict'));
 RETURN jsonb_build_object('decisionId',decision,'review',outcome);
END $$;
REVOKE ALL ON FUNCTION public.learning_attempt_review(uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.learning_attempt_review(uuid,uuid,text,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';

-- New authored transfer content remains a draft; old pins and evidence are unchanged.
INSERT INTO public.learning_programme_versions(programme_id,version,manifest) VALUES ('sql-foundation','sql-practice-1.1.0','{"id":"sql-foundation","version":"sql-practice-1.1.0","title":"SQL foundation: explanation and fresh transfer","summary":"Select, join and preserve unmatched rows using SQL.","coverage":"Three SQL lessons, four preserved practice tasks and four new near-transfer tasks. Human review and delayed transfer are separate gates; no whole-role competency claim.","reviewStatus":"Author draft; human review of new tasks, workload and mappings is required.","workload":"Reviewer proposal: 6\u201313 total hours including setup, teaching, practice, retries, review and project work; delayed follow-up occurs at least one day later.","tools":"Browser. Automatic SQL execution remains restricted to the local development checker.","fixtures":[{"customers":[[1,"Asha","Bengaluru"],[2,"Kabir","Mysuru"],[3,"Meera","Bengaluru"],[4,"Dev","Hubballi"]],"orders":[[101,1,800],[102,1,1200],[103,2,300]]},{"customers":[[11,"Nila","Mysuru"],[12,"Nila","Bengaluru"],[13,"Om","Bengaluru"],[14,"Zoya","Mysuru"]],"orders":[[201,12,0],[202,14,400],[203,12,1500]]},{"customers":[[21,"Ira","Bengaluru"],[22,"Ravi","Mysuru"]],"orders":[]},{"customers":[[91,"Repeated","Mysuru"],[92,"Repeated","Mysuru"],[93,"Boundary","Delhi"],[94,"None","Chennai"]],"orders":[[901,91,0],[902,91,750],[903,92,500],[904,93,501],[905,999,900]]}],"modules":[{"id":"sql.module","version":"sql-pilot-1.0.0","title":"SQL foundation","objectiveIds":["select.objective","inner.objective","left.objective"]}],"objectives":[{"id":"select.objective","version":"sql-practice-1.1.0","text":"Retrieve and filter named columns from one table.","taskIds":["filter","filter-transfer","project-transfer"],"required":true},{"id":"inner.objective","version":"sql-practice-1.1.0","text":"Join related rows on identifiers without losing one-to-many matches.","taskIds":["match","match-transfer","project-transfer"],"required":true},{"id":"left.objective","version":"sql-practice-1.1.0","text":"Preserve unmatched customers and identify missing relationships using NULL.","taskIds":["missing","missing-transfer","project-transfer"],"required":true}],"lessons":[{"id":"select","version":"sql-practice-1.1.0","title":"1. Read a table and select the right rows","objectiveIds":["select.objective"],"prerequisites":"No SQL experience required. A table contains rows (records) and named columns (fields). Each customer has a unique id.","minutes":40,"teach":["SELECT names the columns you want to return. FROM names the table. WHERE keeps rows for which a condition is true. Text values use single quotes. A semicolon may end one statement.","For example, SELECT name FROM customers WHERE city = ''Mysuru''; returns customer names from Mysuru. Column names are not quoted as text. SQL keywords are case-insensitive.","An id identifies one record. Two customers may have the same name. Select exactly the requested columns in the requested order. Row order is unspecified unless ORDER BY is used; our checks compare rows without requiring an order.","This pilot runs the common SELECT/JOIN subset in SQLite. Microsoft references teach T-SQL; TOP, dialect-specific functions and SQL Server tooling are outside this pilot."],"example":{"problem":"List the id and name of customers living in Hubballi in the displayed sample.","sql":"SELECT id, name FROM customers WHERE city = ''Hubballi'';","trace":["Start with all four customer rows.","Check the city of each row: only Dev matches.","Return only id and name: [4, Dev]."],"verify":"Check the matching row and confirm two output columns. If no city matches, zero rows is correct.","mistakes":"SELECT city returns the wrong column. Omitting WHERE includes other cities. Never assume one customer per city.","tradeoff":"Selecting explicit columns keeps the result contract clear; SELECT * changes when the table schema changes.","answer":"SELECT id, name FROM customers WHERE city = ''Hubballi'';"},"guided":{"prompt":"Return names of customers from Mysuru. Complete the pattern: SELECT <column> FROM customers WHERE <column> = <text value>.","scaffold":"SELECT ___ FROM customers WHERE ___ = ''Mysuru'';","reference":"SELECT name FROM customers WHERE city = ''Mysuru'';"},"taskIds":["filter","filter-transfer"]},{"id":"inner","version":"sql-practice-1.1.0","title":"2. Connect customers and orders","objectiveIds":["inner.objective"],"prerequisites":"SELECT, FROM and WHERE from lesson 1. orders.customer_id points to customers.id. A customer may have zero, one or many orders.","minutes":40,"teach":["INNER JOIN combines pairs of rows satisfying ON. It keeps matching pairs only. One customer with two orders produces two result rows; that is expected, not an accidental duplicate.","Use table aliases such as c for customers and o for orders. c.id identifies a customer; o.id identifies an order. The relationship is c.id = o.customer_id, not c.id = o.id.","Select columns from either table using alias.column. An inner join excludes a customer with no matching order. Output can contain repeated customer names because names are not unique identifiers."],"example":{"problem":"Return customer id and order amount for orders greater than 900 in the sample.","sql":"SELECT c.id, o.amount FROM customers AS c INNER JOIN orders AS o ON c.id = o.customer_id WHERE o.amount > 900;","trace":["Customer 1 matches orders 101 and 102.","Customer 2 matches order 103; customers 3 and 4 match none.","Apply amount > 900: only order 102 remains.","Return [1, 1200]."],"verify":"Match on customer_id first; verify that each surviving order meets the amount filter.","mistakes":"Joining c.id to o.id compares unrelated IDs. DISTINCT can conceal a wrong result or remove legitimate rows.","tradeoff":"INNER JOIN is appropriate when only existing matches are needed; it cannot report customers who have no orders.","answer":"SELECT c.id, o.amount FROM customers AS c INNER JOIN orders AS o ON c.id = o.customer_id WHERE o.amount > 900;"},"guided":{"prompt":"Return customer names and order amounts for all matching customer/order pairs. Fill the relationship between the two tables.","scaffold":"SELECT c.name, o.amount FROM customers AS c INNER JOIN orders AS o ON ___ = ___;","reference":"SELECT c.name, o.amount FROM customers AS c INNER JOIN orders AS o ON c.id = o.customer_id;"},"taskIds":["match","match-transfer"]},{"id":"left","version":"sql-practice-1.1.0","title":"3. Find the customers missing from the order list","objectiveIds":["left.objective"],"prerequisites":"Inner joins and qualified columns from lesson 2. NULL means a missing/unknown value; it is not zero or an empty string.","minutes":40,"teach":["LEFT JOIN keeps every row from the left table. If the ON relationship finds no right-hand row, the right-hand columns are NULL. Matched customers still produce one row per matching order.","To find customers without orders, preserve customers on the left, join on the relationship, then filter for a missing right-side identifier: WHERE o.id IS NULL. Use IS NULL, not = NULL.","Test a right-hand column known to be non-null when a match exists, such as the order primary key. amount = 0 is a legitimate order; a zero amount does not mean no order. WHERE conditions on right-side values can remove unmatched rows and unintentionally undo the purpose of LEFT JOIN.","AND requires both conditions to be true. The ON relationship may include a condition such as c.id = o.customer_id AND o.amount > 900. Then only sufficiently large orders match, while all left-hand customers are still preserved. In our sample, customer 1 matches order 102; the other customers have NULL order columns for this qualified relationship. You can then use a WHERE missingness check to find customers without any qualifying match."],"example":{"problem":"Show customer id and order id for all customers, including those without orders.","sql":"SELECT c.id, o.id FROM customers AS c LEFT JOIN orders AS o ON c.id = o.customer_id;","trace":["Customer 1 produces [1,101] and [1,102].","Customer 2 produces [2,103].","Customers 3 and 4 have no matches: [3,NULL] and [4,NULL]."],"verify":"Every customer appears at least once; matching order rows remain intact.","mistakes":"INNER JOIN removes unmatched customers. = NULL does not test missingness. A customer with zero-value order is still matched.","tradeoff":"LEFT JOIN makes missing relationships visible, but produces more rows than the customer count when customers have multiple orders.","answer":"SELECT c.id, o.id FROM customers AS c LEFT JOIN orders AS o ON c.id = o.customer_id;"},"guided":{"prompt":"Return names of customers without orders. The join is supplied; complete the missingness check.","scaffold":"SELECT c.name FROM customers AS c LEFT JOIN orders AS o ON c.id = o.customer_id WHERE ___ IS NULL;","reference":"SELECT c.name FROM customers AS c LEFT JOIN orders AS o ON c.id = o.customer_id WHERE o.id IS NULL;"},"taskIds":["missing","missing-transfer","project-transfer"]}],"tasks":[{"id":"filter","title":"Independent query: Bengaluru customers","problem":"Return id and name, in that column order, for every customer whose city is ''Bengaluru''. Do not hardcode customer IDs or names. It must work on different customer data.","reference":"SELECT id, name FROM customers WHERE city = ''Bengaluru'';","hints":["Identify the table and the two output columns before writing the condition.","Filter the city column by the required text, not by customer IDs."],"rubric":["Returns exactly id and name.","Filters by the city requirement and works on changed records.","Explains how the WHERE condition selects rows and an empty-result case."],"version":"sql-practice-1.1.0","examples":"Use the displayed dataset and check edge cases described in the problem.","format":"sql","objectiveIds":["select.objective"],"rubricId":"select.rubric","lessonId":"select","preparation":["select"],"requirement":"required","policy":"practice","attemptRequirements":{"explanation":true,"verification":true,"guidance":"Explain your selection or join rule. Give a normal and boundary example, including empty or unmatched data where relevant. This records an attempt, not correctness."}},{"id":"match","title":"Independent query: who placed each order?","problem":"Return customer name and order id, in that column order, for every matching customer/order pair. Include every order even when the same customer has several. Do not hardcode rows.","reference":"SELECT c.name, o.id FROM customers AS c INNER JOIN orders AS o ON c.id = o.customer_id;","hints":["The output needs one column from each table. Start by identifying the relationship.","customers.id matches orders.customer_id. Each matching order should produce one row."],"rubric":["Returns name and order id in the requested order.","Preserves multiple orders per customer; works with repeated names and no orders.","Explains the join key and why customers without orders are absent."],"version":"sql-practice-1.1.0","examples":"Use the displayed dataset and check edge cases described in the problem.","format":"sql","objectiveIds":["inner.objective"],"rubricId":"inner.rubric","lessonId":"inner","preparation":["inner"],"requirement":"required","policy":"practice","attemptRequirements":{"explanation":true,"verification":true,"guidance":"Explain your selection or join rule. Give a normal and boundary example, including empty or unmatched data where relevant. This records an attempt, not correctness."}},{"id":"missing","title":"Independent query: customers without orders","problem":"Return customer id and customer name, in that order, for customers with no orders. A zero-value order counts as an order. Your query must work when nobody or everybody has an order.","reference":"SELECT c.id, c.name FROM customers AS c LEFT JOIN orders AS o ON c.id = o.customer_id WHERE o.id IS NULL;","hints":["You must preserve customers even when the other table has no match.","After joining, inspect the order identifier for missingness. A zero amount is not missingness."],"rubric":["Returns customer id and name for unmatched customers only.","Uses the relationship correctly and handles zero-value orders and empty orders.","Explains preservation of customers and why IS NULL is appropriate."],"version":"sql-practice-1.1.0","examples":"Use the displayed dataset and check edge cases described in the problem.","format":"sql","objectiveIds":["left.objective"],"rubricId":"left.rubric","lessonId":"left","preparation":["left"],"requirement":"required","policy":"practice","attemptRequirements":{"explanation":true,"verification":true,"guidance":"Explain your selection or join rule. Give a normal and boundary example, including empty or unmatched data where relevant. This records an attempt, not correctness."}},{"id":"project","title":"Independent mini-project: find gaps in customer activity","problem":"Choose the appropriate approach to return id and name of customers who have no orders with amount >= 1000. A customer with only smaller orders should be included. A customer with at least one qualifying order should be excluded, even if they also have a smaller order. Explain where you apply the amount condition, give one counterexample to a tempting wrong query, and describe verification. All necessary SELECT, JOIN, ON, WHERE and NULL concepts are taught above; this is a new application of their combination.","reference":"SELECT c.id, c.name FROM customers AS c LEFT JOIN orders AS o ON c.id = o.customer_id AND o.amount >= 1000 WHERE o.id IS NULL;","hints":["Think of the relationship as a qualifying order, rather than any order.","The ON condition can include both the identifier relationship and the minimum amount."],"rubric":["Returns the correct population across multiple datasets.","Explains why the qualifying amount belongs in the matching rule for this approach.","Provides a counterexample and a test; explanation requires human review."],"version":"sql-practice-1.1.0","examples":"Use customer and order relationships; verify unmatched and zero-value orders.","format":"sql","objectiveIds":["select.objective","inner.objective","left.objective"],"rubricId":"sql.project.rubric","lessonId":"left","preparation":["select","inner","left"],"requirement":"required","policy":"practice","attemptRequirements":{"explanation":true,"verification":true,"guidance":"Explain your selection or join rule. Give a normal and boundary example, including empty or unmatched data where relevant. This records an attempt, not correctness."}},{"id":"filter-transfer","version":"sql-practice-1.1.0","title":"Fresh selection: city report","problem":"Return name and city, in that order, for customers in Mysuru. Select by city, never by hardcoded names or IDs. Describe the result when there are no such customers.","reference":"SELECT name, city FROM customers WHERE city = ''Mysuru'';","hints":[],"examples":"Use the displayed schema; reason about normal, empty, duplicate and boundary data without assuming fixed rows.","format":"sql","objectiveIds":["select.objective"],"rubricId":"filter-transfer.rubric","lessonId":"select","preparation":["select"],"requirement":"optional","policy":"controlled","transferFor":"filter","attemptRequirements":{"explanation":true,"verification":true,"guidance":"Work unaided. Explain the relationship or selection rule and supply a normal/boundary verification example. Human review is required."}},{"id":"match-transfer","version":"sql-practice-1.1.0","title":"Fresh relationship: qualifying orders","problem":"Return order id, customer name and order amount, in that order, for every matching order with amount >= 500. Preserve multiple qualifying orders for one customer. Explain an order whose customer identifier has no matching customer.","reference":"SELECT o.id, c.name, o.amount FROM customers AS c INNER JOIN orders AS o ON c.id = o.customer_id WHERE o.amount >= 500;","hints":[],"examples":"Use the displayed schema; reason about normal, empty, duplicate and boundary data without assuming fixed rows.","format":"sql","objectiveIds":["inner.objective"],"rubricId":"match-transfer.rubric","lessonId":"inner","preparation":["select","inner"],"requirement":"optional","policy":"controlled","transferFor":"match","attemptRequirements":{"explanation":true,"verification":true,"guidance":"Work unaided. Explain the relationship or selection rule and supply a normal/boundary verification example. Human review is required."}},{"id":"missing-transfer","version":"sql-practice-1.1.0","title":"Fresh missing relationship: small-order gaps","problem":"Return only customer id for customers with no orders whose amount is > 500. Customers with only small or zero-value orders belong in the result. Explain why one qualifying order excludes a customer even if they also have a small order.","reference":"SELECT c.id FROM customers AS c LEFT JOIN orders AS o ON c.id = o.customer_id AND o.amount > 500 WHERE o.id IS NULL;","hints":[],"examples":"Use the displayed schema; reason about normal, empty, duplicate and boundary data without assuming fixed rows.","format":"sql","objectiveIds":["left.objective"],"rubricId":"missing-transfer.rubric","lessonId":"left","preparation":["select","inner","left"],"requirement":"optional","policy":"controlled","transferFor":"missing","attemptRequirements":{"explanation":true,"verification":true,"guidance":"Work unaided. Explain the relationship or selection rule and supply a normal/boundary verification example. Human review is required."}},{"id":"project-transfer","version":"sql-practice-1.1.0","title":"Fresh project: outreach by city","problem":"Return customer id and city, in that order, for customers with no orders amount >= 750. Do not hardcode rows. Give a customer with one below-threshold and one qualifying order as a counterexample to filtering joined orders only in WHERE. Explain a verification plan on changed data.","reference":"SELECT c.id, c.city FROM customers AS c LEFT JOIN orders AS o ON c.id = o.customer_id AND o.amount >= 750 WHERE o.id IS NULL;","hints":[],"examples":"Use the displayed schema; reason about normal, empty, duplicate and boundary data without assuming fixed rows.","format":"sql","objectiveIds":["select.objective","inner.objective","left.objective"],"rubricId":"project-transfer.rubric","lessonId":"left","preparation":["select","inner","left"],"requirement":"optional","policy":"controlled","transferFor":"project","attemptRequirements":{"explanation":true,"verification":true,"guidance":"Work unaided. Explain the relationship or selection rule and supply a normal/boundary verification example. Human review is required."}}],"rubrics":[{"id":"select.rubric","version":"sql-pilot-1.0.0","criteria":["Returns exactly id and name.","Filters by the city requirement and works on changed records.","Explains how the WHERE condition selects rows and an empty-result case."],"levels":["Not attempted","Attempted or unassessed","Fixture checks passed; explanation pending","Independent demonstration requires later review"]},{"id":"inner.rubric","version":"sql-pilot-1.0.0","criteria":["Returns name and order id in the requested order.","Preserves multiple orders per customer; works with repeated names and no orders.","Explains the join key and why customers without orders are absent."],"levels":["Not attempted","Attempted or unassessed","Fixture checks passed; explanation pending","Independent demonstration requires later review"]},{"id":"left.rubric","version":"sql-pilot-1.0.0","criteria":["Returns customer id and name for unmatched customers only.","Uses the relationship correctly and handles zero-value orders and empty orders.","Explains preservation of customers and why IS NULL is appropriate."],"levels":["Not attempted","Attempted or unassessed","Fixture checks passed; explanation pending","Independent demonstration requires later review"]},{"id":"sql.project.rubric","version":"sql-pilot-1.0.0","criteria":["Returns the correct population across multiple datasets.","Explains why the qualifying amount belongs in the matching rule for this approach.","Provides a counterexample and a test; explanation requires human review."],"levels":["Not attempted","Unassessed","Output checks passed; explanation pending"]},{"id":"filter-transfer.rubric","version":"sql-practice-1.1.0","criteria":["Returns name and city in the requested order.","Selects the requested city by its column value on changed data.","Explains a matching example and a no-match or empty-table case."],"levels":["Submitted; unassessed","Fixture result only","Human rubric/explanation supported","Delayed unaided aligned transfer supported within this version"]},{"id":"match-transfer.rubric","version":"sql-practice-1.1.0","criteria":["Returns exactly the three requested columns for qualifying matches.","Preserves one-to-many orders and excludes sub-threshold and unmatched orders.","Explains the join key, filtering and an empty-match boundary case."],"levels":["Submitted; unassessed","Fixture result only","Human rubric/explanation supported","Delayed unaided aligned transfer supported within this version"]},{"id":"missing-transfer.rubric","version":"sql-practice-1.1.0","criteria":["Returns customer id only for the required missing qualifying relationship.","Handles no orders, mixed small/large orders, zero and threshold equality.","Explains ON versus WHERE placement and gives a counterexample to a wrong query."],"levels":["Submitted; unassessed","Fixture result only","Human rubric/explanation supported","Delayed unaided aligned transfer supported within this version"]},{"id":"project-transfer.rubric","version":"sql-practice-1.1.0","criteria":["Returns the requested columns for customers without a qualifying order.","Handles mixed orders, threshold equality and customers without any orders.","Explains the matching condition with the requested counterexample and changed-data verification."],"levels":["Submitted; unassessed","Fixture result only","Human rubric/explanation supported","Delayed unaided aligned transfer supported within this version"]}],"placements":[{"id":"select.placement","kind":"lesson","targetId":"select","requirement":"required","why":"Retrieve and filter named columns from one table.","objectiveIds":["select.objective"]},{"id":"inner.placement","kind":"lesson","targetId":"inner","requirement":"required","why":"Join related rows on identifiers without losing one-to-many matches.","objectiveIds":["inner.objective"]},{"id":"left.placement","kind":"lesson","targetId":"left","requirement":"required","why":"Preserve unmatched customers and identify missing relationships using NULL.","objectiveIds":["left.objective"]},{"id":"sql.project.placement","kind":"project","targetId":"project","requirement":"required","why":"Combine retrieval and relationship reasoning in one independently explained query.","objectiveIds":["select.objective","inner.objective","left.objective"]}],"supersedes":"sql-pilot-1.0.0","change":"substantial"}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('6f316209-b36d-4bcf-b4b4-d1e2f8d06814','module','{"title":"SQL explanation and fresh transfer practice","sourceProgrammeId":"sql-foundation","sourceVersion":"sql-practice-1.1.0","lessonIds":["select","inner","left"],"taskIds":["filter","match","missing","project","filter-transfer","match-transfer","missing-transfer","project-transfer"],"objectiveIds":["select.objective","inner.objective","left.objective"],"prerequisiteModules":[],"requiredSections":[],"tools":["browser"],"goals":["general-engineering","data-analysis","backend-development"],"bridge":false,"deliverable":"Four explained SQL solutions, boundary verification and optional reviewed near-transfer tasks; delayed work remains separate.","effort":{"setup":[0.25,0.5],"instruction":[1,2],"practice":[1,2],"retries":[0.5,1.5],"assessment":[1,2],"project":[1,2],"revision":[1,3]}}'::jsonb);
INSERT INTO public.learning_course_assets(id,kind,payload) VALUES ('244d61c3-60d0-4915-a562-60d038a4f4eb','programme','{"title":"SQL foundation: explanation and fresh transfer","sourceProgrammeId":"sql-foundation","sourceVersion":"sql-practice-1.1.0"}'::jsonb);

INSERT INTO public.schema_migrations(version) VALUES ('018_learning_attempt_review.sql');
