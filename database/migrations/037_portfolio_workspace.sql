-- Private draft state and retry receipts. Legacy public reads remain in place
-- until the snapshot read path and publishing UI are ready for cutover.
CREATE TABLE public.portfolio_workspaces (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  draft jsonb NOT NULL CHECK (jsonb_typeof(draft) = 'object')
);

CREATE TABLE public.portfolio_write_receipts (
  user_id uuid NOT NULL REFERENCES public.portfolio_workspaces(user_id) ON DELETE CASCADE,
  request_id uuid NOT NULL,
  command jsonb NOT NULL,
  PRIMARY KEY (user_id, request_id)
);

CREATE TABLE public.portfolio_photo_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  request_id uuid NOT NULL,
  input_digest text NOT NULL CHECK (input_digest ~ '^[a-f0-9]{64}$'),
  width integer NOT NULL CHECK (width BETWEEN 1 AND 768),
  height integer NOT NULL CHECK (height BETWEEN 1 AND 768),
  ready boolean NOT NULL DEFAULT false,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id,request_id)
);

ALTER TABLE public.portfolio_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_write_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_photo_assets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.portfolio_workspaces, public.portfolio_write_receipts, public.portfolio_photo_assets FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.portfolio_workspaces, public.portfolio_write_receipts, public.portfolio_photo_assets TO service_role;

-- For Supabase, explicitly prevent browser roles from reaching this bucket
-- through any broader storage policies already present in the project.
DO $$ BEGIN
  IF to_regclass('storage.objects') IS NOT NULL THEN
    EXECUTE 'CREATE POLICY portfolio_photos_server_only ON storage.objects AS RESTRICTIVE
      FOR ALL TO anon, authenticated USING (bucket_id <> ''portfolio-photos'')
      WITH CHECK (bucket_id <> ''portfolio-photos'')';
  END IF;
END $$;

-- This function is shared by reads and the first write so a user's draft
-- remains virtual until they actually make a change.
CREATE FUNCTION public.portfolio_initial_draft(p_user uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = pg_catalog, public
AS $$
  SELECT jsonb_build_object(
    'handle', p.username,
    'theme', CASE WHEN p.portfolio_theme IN ('minimal','terminal') THEN p.portfolio_theme ELSE 'editorial' END,
    'identity', jsonb_build_object(
      'name',p.name,'headline',NULL,'bio',p.bio,'location',p.location,
      'github_url',p.github_url,'linkedin_url',p.linkedin_url,'twitter_url',p.x_url,
      'reddit_url',p.reddit_url,'website_url',p.personal_website,
      'leetcode_username',p.leetcode_username,'hackerrank_username',p.hackerrank_username
    ),
    'projects', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('projectId',j.id,'featured',false) ORDER BY j.created_at DESC,j.id)
      FROM public.hailmary_projects j WHERE j.user_id=p_user AND j.sync_to_portfolio
    ),'[]'::jsonb),
    'evidenceKeys', COALESCE((
      SELECT jsonb_agg(s.claim_key ORDER BY s.claim_key)
      FROM public.learning_showcase_selections s WHERE s.user_id=p_user AND s.target='portfolio'
    ),'[]'::jsonb),
    'photoAssetId',NULL
  )
  FROM (SELECT p_user AS user_id) u LEFT JOIN public.user_profiles p USING (user_id)
$$;

CREATE FUNCTION public.portfolio_read_workspace(p_user uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = pg_catalog, public
AS $$
  SELECT jsonb_build_object(
    'revision', COALESCE(w.revision,0),
    'draft', COALESCE(w.draft,public.portfolio_initial_draft(p_user)),
    'sourceDraft', public.portfolio_initial_draft(p_user),
    'legacyLive', CASE WHEN p.portfolio_published AND p.username IS NOT NULL
      THEN jsonb_build_object('handle',p.username) ELSE NULL END,
    'projectOptions', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id',j.id,'title',j.title,'status',COALESCE(j.status,'Not Started'),
        'public_summary',j.public_summary,'metrics',j.metrics,'tech_stack',COALESCE(to_jsonb(j.tech_stack),'[]'::jsonb),
        'github_url',j.github_url,'live_url',j.live_url,'created_at',j.created_at,
        'shareAllowed',COALESCE(j.sync_to_portfolio,false)
      ) ORDER BY j.created_at DESC,j.id)
      FROM public.hailmary_projects j WHERE j.user_id=p_user
    ),'[]'::jsonb)
  )
  FROM (SELECT p_user AS user_id) u
  LEFT JOIN public.portfolio_workspaces w USING (user_id)
  LEFT JOIN public.user_profiles p USING (user_id)
$$;

CREATE FUNCTION public.portfolio_save_draft(
  p_user uuid, p_request uuid, p_expected integer, p_draft jsonb
) RETURNS void
LANGUAGE plpgsql SET search_path = pg_catalog, public
AS $$
DECLARE
  v_revision integer;
  v_previous jsonb;
  v_command jsonb := jsonb_build_object('expectedRevision',p_expected,'draft',p_draft);
BEGIN
  INSERT INTO public.portfolio_workspaces(user_id,draft)
    VALUES (p_user,public.portfolio_initial_draft(p_user)) ON CONFLICT (user_id) DO NOTHING;
  SELECT w.revision INTO STRICT v_revision FROM public.portfolio_workspaces w
    WHERE w.user_id=p_user FOR UPDATE;

  SELECT r.command INTO v_previous FROM public.portfolio_write_receipts r
    WHERE r.user_id=p_user AND r.request_id=p_request;
  IF FOUND THEN
    IF v_previous IS DISTINCT FROM v_command THEN
      RAISE EXCEPTION USING ERRCODE='PT409', MESSAGE='PORTFOLIO_CONFLICT';
    END IF;
    RETURN;
  END IF;
  IF p_expected IS DISTINCT FROM v_revision THEN
    RAISE EXCEPTION USING ERRCODE='PT409', MESSAGE='PORTFOLIO_CONFLICT';
  END IF;
  IF jsonb_typeof(p_draft) IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_draft->'projects') IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_draft->'evidenceKeys') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION USING ERRCODE='PT400', MESSAGE='PORTFOLIO_INVALID_DRAFT';
  END IF;
  IF p_draft->>'photoAssetId' IS NOT NULL AND NOT EXISTS (
    SELECT FROM public.portfolio_photo_assets p WHERE p.user_id=p_user AND p.ready AND p.id::text=p_draft->>'photoAssetId'
  ) THEN
    RAISE EXCEPTION USING ERRCODE='PT400', MESSAGE='PORTFOLIO_INVALID_DRAFT';
  END IF;
  IF EXISTS (
    SELECT FROM jsonb_array_elements(p_draft->'projects') choice
    WHERE NOT EXISTS (
      SELECT FROM public.hailmary_projects j WHERE j.user_id=p_user AND j.id::text=choice->>'projectId'
    )
  ) THEN
    RAISE EXCEPTION USING ERRCODE='PT400', MESSAGE='PORTFOLIO_INVALID_DRAFT';
  END IF;

  UPDATE public.portfolio_workspaces SET draft=p_draft,revision=v_revision+1 WHERE user_id=p_user;
  INSERT INTO public.portfolio_write_receipts(user_id,request_id,command) VALUES (p_user,p_request,v_command);
END;
$$;

REVOKE ALL ON FUNCTION public.portfolio_initial_draft(uuid), public.portfolio_read_workspace(uuid),
  public.portfolio_save_draft(uuid,uuid,integer,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portfolio_initial_draft(uuid), public.portfolio_read_workspace(uuid),
  public.portfolio_save_draft(uuid,uuid,integer,jsonb) TO service_role;

NOTIFY pgrst, 'reload schema';
