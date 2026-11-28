ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS file_url text;
ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS file_path text;
ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS content_type text;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.user_profiles WHERE username IS NOT NULL GROUP BY lower(username) HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'Case-insensitive username collisions exist. Review and resolve them explicitly before applying migration 010.';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS user_profiles_username_case_insensitive ON public.user_profiles (lower(username)) WHERE username IS NOT NULL;
NOTIFY pgrst, 'reload schema';
