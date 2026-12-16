CREATE TABLE public.portfolio_handles (
  handle_key text PRIMARY KEY CHECK (handle_key = lower(handle_key)),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  retired boolean NOT NULL DEFAULT false
);

CREATE TABLE public.portfolio_publications (
  user_id uuid PRIMARY KEY REFERENCES public.portfolio_workspaces(user_id) ON DELETE CASCADE,
  handle text NOT NULL,
  page jsonb,
  published_draft jsonb,
  published_at timestamptz,
  CHECK (page IS NULL OR (published_at IS NOT NULL AND jsonb_typeof(page) = 'object'))
);

ALTER TABLE public.portfolio_handles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.portfolio_handles, public.portfolio_publications FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.portfolio_handles, public.portfolio_publications TO service_role;

ALTER FUNCTION public.portfolio_read_workspace(uuid) RENAME TO portfolio_read_draft;
CREATE FUNCTION public.portfolio_read_workspace(p_user uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = pg_catalog, public
AS $$
  WITH base AS (SELECT public.portfolio_read_draft(p_user) AS value)
  SELECT base.value || jsonb_build_object(
    'managed', p.user_id IS NOT NULL,
    'reservedHandle', p.handle,
    'snapshotLive', CASE WHEN p.page IS NOT NULL THEN jsonb_build_object('handle',p.handle,'publishedAt',p.published_at) END,
    'publishedDraft', p.published_draft,
    'publishedPage', p.page,
    'photoAsset', (SELECT jsonb_build_object('id',a.id,'width',a.width,'height',a.height)
      FROM public.portfolio_photo_assets a WHERE a.user_id=p_user AND a.ready AND a.id::text=base.value->'draft'->>'photoAssetId'),
    'sourceStamp', jsonb_build_object(
      'draft', base.value->'draft',
      'projects', COALESCE((
        SELECT jsonb_agg(option.value ORDER BY option.value->>'id')
        FROM jsonb_array_elements(base.value->'projectOptions') option
        WHERE EXISTS (
          SELECT FROM jsonb_array_elements(base.value->'draft'->'projects') selection
          WHERE selection->>'projectId'=option.value->>'id'
        )
      ),'[]'::jsonb)
    )
  )
  FROM base LEFT JOIN public.portfolio_publications p ON p.user_id=p_user
$$;

CREATE FUNCTION public.portfolio_reserve_handle(p_user uuid,p_handle text) RETURNS void
LANGUAGE plpgsql SET search_path = pg_catalog, public
AS $$
DECLARE v_key text := lower(p_handle);
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(v_key, 5283));
  IF EXISTS (SELECT FROM public.user_profiles WHERE lower(username)=v_key AND user_id<>p_user) THEN
    RAISE EXCEPTION USING ERRCODE='PT409', MESSAGE='PORTFOLIO_HANDLE_TAKEN';
  END IF;
  INSERT INTO public.portfolio_handles(handle_key,user_id)
  VALUES (v_key,p_user) ON CONFLICT (handle_key) DO NOTHING;
  IF NOT EXISTS (
    SELECT FROM public.portfolio_handles WHERE handle_key=v_key AND user_id=p_user AND NOT retired
  ) THEN
    RAISE EXCEPTION USING ERRCODE='PT409', MESSAGE='PORTFOLIO_HANDLE_TAKEN';
  END IF;
END;
$$;

CREATE FUNCTION public.portfolio_guard_profile_handle() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public
AS $$
DECLARE v_key text := lower(NEW.username);
BEGIN
  IF v_key IS NULL OR (TG_OP='UPDATE' AND OLD.username IS NOT DISTINCT FROM NEW.username) THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_key, 5283));
  IF EXISTS (
    SELECT FROM public.portfolio_handles
    WHERE handle_key=v_key AND (user_id IS DISTINCT FROM NEW.user_id OR retired)
  ) THEN
    RAISE EXCEPTION USING ERRCODE='23505', MESSAGE='Portfolio handle unavailable';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER portfolio_guard_profile_handle
BEFORE INSERT OR UPDATE OF username ON public.user_profiles
FOR EACH ROW EXECUTE FUNCTION public.portfolio_guard_profile_handle();

CREATE FUNCTION public.portfolio_without_item(p_doc jsonb,p_field text,p_key text,p_id text) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, public
AS $$
  SELECT jsonb_set(p_doc,ARRAY[p_field],COALESCE((
    SELECT jsonb_agg(item.value ORDER BY item.ordinality)
    FROM jsonb_array_elements(p_doc->p_field) WITH ORDINALITY item
    WHERE (CASE WHEN p_key IS NULL THEN item.value#>>'{}' ELSE item.value->>p_key END) IS DISTINCT FROM p_id
  ),'[]'::jsonb))
$$;

CREATE FUNCTION public.portfolio_publish_snapshot(
  p_user uuid, p_request uuid, p_expected integer, p_command jsonb, p_source jsonb, p_page jsonb
) RETURNS void
LANGUAGE plpgsql SET search_path = pg_catalog, public
AS $$
DECLARE
  v_state jsonb;
  v_previous jsonb;
  v_revision integer;
  v_handle text;
  v_old_handle text;
  v_action text := p_command->>'action';
  v_kind text := p_command->'target'->>'kind';
  v_target text;
  v_remaining_draft jsonb;
BEGIN
  -- Match the lock order of profile edits and project sharing opt-outs.
  PERFORM FROM public.user_profiles WHERE user_id=p_user FOR UPDATE;
  IF v_action='allow' THEN
    PERFORM FROM public.hailmary_projects WHERE user_id=p_user AND id::text=p_command->>'projectId' FOR UPDATE;
  END IF;
  INSERT INTO public.portfolio_workspaces(user_id,draft)
    VALUES (p_user,public.portfolio_initial_draft(p_user)) ON CONFLICT (user_id) DO NOTHING;
  SELECT revision INTO STRICT v_revision FROM public.portfolio_workspaces
    WHERE user_id=p_user FOR UPDATE;
  SELECT command INTO v_previous FROM public.portfolio_write_receipts WHERE user_id=p_user AND request_id=p_request;
  IF FOUND THEN
    IF v_previous IS DISTINCT FROM p_command THEN
      RAISE EXCEPTION USING ERRCODE='PT409', MESSAGE='PORTFOLIO_CONFLICT';
    END IF;
    RETURN;
  END IF;
  IF p_expected IS DISTINCT FROM v_revision THEN
    RAISE EXCEPTION USING ERRCODE='PT409', MESSAGE='PORTFOLIO_CONFLICT';
  END IF;
  v_state := public.portfolio_read_workspace(p_user);
  IF v_action='publish' AND p_page IS NOT NULL THEN
    v_handle := v_state->'draft'->>'handle';
    IF p_source IS DISTINCT FROM v_state->'sourceStamp'
      OR v_handle IS NULL OR v_handle !~ '^[a-zA-Z0-9][a-zA-Z0-9_-]{2,29}$'
      OR v_handle IS DISTINCT FROM p_page->'profile'->>'username' THEN
      RAISE EXCEPTION USING ERRCODE='PT409', MESSAGE='PORTFOLIO_PREVIEW_STALE';
    END IF;
    PERFORM public.portfolio_reserve_handle(p_user,v_handle);
    v_old_handle := COALESCE(
      (SELECT handle FROM public.portfolio_publications WHERE user_id=p_user),
      v_state->'legacyLive'->>'handle'
    );
    IF v_old_handle IS NOT NULL AND lower(v_old_handle)<>lower(v_handle) THEN
      -- Lock only the new key. The old key already belongs to this owner,
      -- or is protected by the existing case-insensitive profile index.
      INSERT INTO public.portfolio_handles(handle_key,user_id,retired)
      VALUES (lower(v_old_handle),p_user,true)
      ON CONFLICT (handle_key) DO UPDATE SET retired=true
      WHERE portfolio_handles.user_id=p_user;
    END IF;
    INSERT INTO public.portfolio_publications(user_id,handle,page,published_draft,published_at)
    VALUES (p_user,v_handle,p_page,v_state->'draft',clock_timestamp())
    ON CONFLICT (user_id) DO UPDATE SET handle=EXCLUDED.handle,page=EXCLUDED.page,
      published_draft=EXCLUDED.published_draft,published_at=EXCLUDED.published_at;
    UPDATE public.user_profiles SET portfolio_published=true WHERE user_id=p_user AND NOT portfolio_published;
  ELSIF v_action='unpublish' THEN
    UPDATE public.portfolio_publications SET page=NULL,published_draft=NULL WHERE user_id=p_user;
    IF NOT FOUND THEN
      v_old_handle := v_state->'legacyLive'->>'handle';
      IF v_old_handle IS NOT NULL THEN
        PERFORM public.portfolio_reserve_handle(p_user,v_old_handle);
        INSERT INTO public.portfolio_publications(user_id,handle) VALUES (p_user,v_old_handle);
      END IF;
      -- The publication row now shadows the previous read path.
    END IF;
    UPDATE public.user_profiles SET portfolio_published=false WHERE user_id=p_user AND portfolio_published;
  ELSIF v_action IN ('allow','remove') THEN
    IF (v_state->>'managed')::boolean IS NOT TRUE AND v_state->'legacyLive' <> 'null'::jsonb THEN
      RAISE EXCEPTION USING ERRCODE='PT409', MESSAGE='PORTFOLIO_LEGACY_ACTIVE';
    END IF;
    IF v_action='allow' THEN
      UPDATE public.hailmary_projects SET sync_to_portfolio=true
        WHERE user_id=p_user AND id::text=p_command->>'projectId';
      IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT400', MESSAGE='PORTFOLIO_INVALID_DRAFT'; END IF;
    ELSIF v_kind='project' THEN
      v_target := p_command->'target'->>'projectId';
      v_remaining_draft := public.portfolio_without_item(v_state->'draft','projects','projectId',v_target);
      UPDATE public.portfolio_publications SET
        page=public.portfolio_without_item(page,'projects','id',v_target),
        published_draft=public.portfolio_without_item(published_draft,'projects','projectId',v_target)
        WHERE user_id=p_user AND page IS NOT NULL;
    ELSIF v_kind='evidence' THEN
      v_target := p_command->'target'->>'key';
      v_remaining_draft := public.portfolio_without_item(v_state->'draft','evidenceKeys',NULL,v_target);
      UPDATE public.portfolio_publications SET
        published_draft=public.portfolio_without_item(published_draft,'evidenceKeys',NULL,v_target)
        WHERE user_id=p_user AND page IS NOT NULL;
    ELSIF v_kind='photo' THEN
      v_target := p_command->'target'->>'assetId';
      IF v_state->'draft'->>'photoAssetId'=v_target THEN
        v_remaining_draft := jsonb_set(v_state->'draft','{photoAssetId}','null'::jsonb);
      END IF;
      UPDATE public.portfolio_publications SET page=jsonb_set(page,'{profile,photo}','null'::jsonb),
        published_draft=jsonb_set(published_draft,'{photoAssetId}','null'::jsonb)
        WHERE user_id=p_user AND page IS NOT NULL AND published_draft->>'photoAssetId'=v_target;
      -- A removed asset can no longer be re-used by a saved draft.
      UPDATE public.portfolio_photo_assets SET ready=false,revoked_at=clock_timestamp() WHERE user_id=p_user AND id::text=v_target;
    ELSE
      RAISE EXCEPTION USING ERRCODE='PT400', MESSAGE='PORTFOLIO_INVALID_DRAFT';
    END IF;
  ELSE
    RAISE EXCEPTION USING ERRCODE='PT400', MESSAGE='PORTFOLIO_INVALID_DRAFT';
  END IF;
  UPDATE public.portfolio_workspaces SET revision=v_revision+1,draft=COALESCE(v_remaining_draft,draft) WHERE user_id=p_user;
  INSERT INTO public.portfolio_write_receipts(user_id,request_id,command) VALUES (p_user,p_request,p_command);
END;
$$;

-- An owner's legacy full-visibility switch must never resurrect a managed
-- snapshot. A privacy opt-out on the old editor still takes effect.
CREATE FUNCTION public.portfolio_legacy_hide() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW.portfolio_published AND NOT OLD.portfolio_published AND EXISTS (
    SELECT FROM public.portfolio_publications WHERE user_id=NEW.user_id AND page IS NULL
  ) THEN
    RAISE EXCEPTION USING ERRCODE='PT409', MESSAGE='PORTFOLIO_USE_WORKSPACE';
  ELSIF NOT NEW.portfolio_published AND OLD.portfolio_published IS DISTINCT FROM NEW.portfolio_published THEN
    UPDATE public.portfolio_workspaces SET revision=revision+1 WHERE user_id=NEW.user_id
      AND EXISTS (SELECT FROM public.portfolio_publications WHERE user_id=NEW.user_id AND page IS NOT NULL);
    UPDATE public.portfolio_publications SET page=NULL,published_draft=NULL WHERE user_id=NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER portfolio_legacy_hide AFTER UPDATE OF portfolio_published ON public.user_profiles
FOR EACH ROW EXECUTE FUNCTION public.portfolio_legacy_hide();

CREATE FUNCTION public.portfolio_forget_project() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_OP='UPDATE' AND (NOT COALESCE(OLD.sync_to_portfolio,false) OR COALESCE(NEW.sync_to_portfolio,false)) THEN RETURN NEW; END IF;
  UPDATE public.portfolio_workspaces w SET revision=revision+1,
    draft=public.portfolio_without_item(w.draft,'projects','projectId',OLD.id::text)
  WHERE w.user_id=OLD.user_id;
  UPDATE public.portfolio_publications p
  SET page=public.portfolio_without_item(p.page,'projects','id',OLD.id::text),
    published_draft=public.portfolio_without_item(p.published_draft,'projects','projectId',OLD.id::text)
  WHERE p.user_id=OLD.user_id AND p.page IS NOT NULL;
  RETURN NULL;
END;
$$;
CREATE TRIGGER portfolio_forget_project AFTER DELETE OR UPDATE OF sync_to_portfolio ON public.hailmary_projects
FOR EACH ROW EXECUTE FUNCTION public.portfolio_forget_project();

CREATE FUNCTION public.portfolio_forget_evidence() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public
AS $$
BEGIN
  IF OLD.target<>'portfolio' THEN RETURN OLD; END IF;
  UPDATE public.portfolio_workspaces SET revision=revision+1,
    draft=jsonb_set(draft,'{evidenceKeys}',(draft->'evidenceKeys')-OLD.claim_key)
    WHERE user_id=OLD.user_id;
  UPDATE public.portfolio_publications SET published_draft=jsonb_set(
    published_draft,'{evidenceKeys}',(published_draft->'evidenceKeys')-OLD.claim_key
  ) WHERE user_id=OLD.user_id AND page IS NOT NULL;
  RETURN OLD;
END;
$$;
CREATE TRIGGER portfolio_forget_evidence AFTER DELETE ON public.learning_showcase_selections
FOR EACH ROW EXECUTE FUNCTION public.portfolio_forget_evidence();

CREATE FUNCTION public.portfolio_find_public(p_handle text) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = pg_catalog, public
AS $$
  SELECT jsonb_build_object(
    'page',CASE WHEN NOT h.retired THEN p.page END,'handle',p.handle,
    'owner',p.user_id,'evidenceKeys',p.published_draft->'evidenceKeys','photoId',p.published_draft->>'photoAssetId'
  )
  FROM public.portfolio_handles h
  LEFT JOIN public.portfolio_publications p ON p.user_id=h.user_id AND lower(p.handle)=h.handle_key
  WHERE h.handle_key=lower(p_handle)
$$;

-- Keep legacy projections available for accounts that have never switched.
-- Both views shadow managed users to prevent a second mutable public surface.
CREATE OR REPLACE VIEW public.public_profiles WITH (security_barrier=true,security_invoker=false) AS
SELECT u.username,u.name,u.location,u.bio,u.github_url,u.linkedin_url,u.x_url,u.reddit_url,
  u.personal_website,u.leetcode_username,u.hackerrank_username,u.portfolio_theme
FROM public.user_profiles u WHERE u.portfolio_published AND u.username IS NOT NULL
  AND NOT EXISTS (SELECT FROM public.portfolio_publications p WHERE p.user_id=u.user_id)
UNION ALL
SELECT p.handle,profile->>'name',profile->>'location',profile->>'bio',profile->>'github_url',
  profile->>'linkedin_url',profile->>'twitter_url',profile->>'reddit_url',profile->>'website_url',
  profile->>'leetcode_username',profile->>'hackerrank_username',profile->>'portfolio_theme'
FROM public.portfolio_publications p CROSS JOIN LATERAL (SELECT p.page->'profile' AS profile) fields
WHERE p.page IS NOT NULL;

CREATE OR REPLACE VIEW public.public_projects WITH (security_barrier=true,security_invoker=false) AS
SELECT p.username,j.id,j.title,j.status,j.public_summary,j.metrics,j.tech_stack,j.github_url,j.live_url,j.created_at
FROM public.hailmary_projects j JOIN public.user_profiles p ON p.user_id=j.user_id
WHERE p.portfolio_published AND p.username IS NOT NULL AND j.sync_to_portfolio
  AND NOT EXISTS (SELECT FROM public.portfolio_publications pub WHERE pub.user_id=p.user_id)
UNION ALL
SELECT p.handle,(x->>'id')::uuid,x->>'title',x->>'status',x->>'public_summary',x->>'metrics',
  ARRAY(SELECT jsonb_array_elements_text(x->'tech_stack')),x->>'github_url',x->>'live_url',(x->>'created_at')::timestamptz
FROM public.portfolio_publications p CROSS JOIN LATERAL jsonb_array_elements(p.page->'projects') x
WHERE p.page IS NOT NULL;

REVOKE ALL ON FUNCTION public.portfolio_read_workspace(uuid), public.portfolio_reserve_handle(uuid,text),
  public.portfolio_without_item(jsonb,text,text,text),
  public.portfolio_guard_profile_handle(), public.portfolio_publish_snapshot(uuid,uuid,integer,jsonb,jsonb,jsonb),
  public.portfolio_legacy_hide(), public.portfolio_forget_project(), public.portfolio_forget_evidence(), public.portfolio_find_public(text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portfolio_read_workspace(uuid), public.portfolio_reserve_handle(uuid,text),
  public.portfolio_without_item(jsonb,text,text,text),
  public.portfolio_publish_snapshot(uuid,uuid,integer,jsonb,jsonb,jsonb), public.portfolio_find_public(text)
  TO service_role;

NOTIFY pgrst, 'reload schema';
