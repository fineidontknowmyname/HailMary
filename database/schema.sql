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
