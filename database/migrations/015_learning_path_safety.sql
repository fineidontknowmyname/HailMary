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
