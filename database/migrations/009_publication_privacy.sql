ALTER TABLE public.resources ALTER COLUMN status SET DEFAULT 'pending';
ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS submitted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS portfolio_published boolean NOT NULL DEFAULT false;
ALTER TABLE public.hailmary_projects ADD COLUMN IF NOT EXISTS public_summary text;

REVOKE ALL ON public.resources FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, title, description, understanding, depth, type, source, link, icon, color,
              tags, domains, difficulty, format, badge, video_id, playlist_id, channel_name,
              thumbnail_url, status, created_at) ON public.resources TO anon, authenticated;
GRANT ALL ON public.resources TO service_role;

DO $$
DECLARE policy_row record;
BEGIN
  FOR policy_row IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'resources'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.resources', policy_row.policyname);
  END LOOP;
END $$;

ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;
CREATE POLICY resources_public_approved ON public.resources FOR SELECT TO anon, authenticated USING (status = 'approved');

REVOKE ALL ON public.user_profiles, public.hailmary_projects FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_profiles, public.hailmary_projects TO authenticated;
GRANT ALL ON public.user_profiles, public.hailmary_projects TO service_role;

DO $$
DECLARE policy_row record;
BEGIN
  FOR policy_row IN
    SELECT tablename, policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename IN ('user_profiles', 'hailmary_projects')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', policy_row.policyname, policy_row.tablename);
  END LOOP;
END $$;

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hailmary_projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_owner ON public.user_profiles FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY projects_owner ON public.hailmary_projects FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE VIEW public.public_profiles WITH (security_barrier = true, security_invoker = false) AS
SELECT username, name, location, bio, github_url, linkedin_url, x_url, reddit_url,
       personal_website, leetcode_username, hackerrank_username, portfolio_theme
FROM public.user_profiles
WHERE portfolio_published = true AND username IS NOT NULL;

CREATE OR REPLACE VIEW public.public_projects WITH (security_barrier = true, security_invoker = false) AS
SELECT p.username, j.id, j.title, j.status, j.public_summary, j.metrics, j.tech_stack,
       j.github_url, j.live_url, j.created_at
FROM public.hailmary_projects j
JOIN public.user_profiles p ON p.user_id = j.user_id
WHERE p.portfolio_published = true AND p.username IS NOT NULL AND j.sync_to_portfolio = true;

ALTER VIEW public.public_profiles OWNER TO postgres;
ALTER VIEW public.public_projects OWNER TO postgres;
REVOKE ALL ON public.public_profiles, public.public_projects FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_profiles, public.public_projects TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
