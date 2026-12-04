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
