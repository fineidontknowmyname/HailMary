-- Route owner writes through the existing validated API; preserve owner reads and public projections.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.user_profiles, public.hailmary_projects FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_profiles, public.hailmary_projects TO service_role;

-- Match the owner-specific evidence and portfolio access paths; no data changes.
CREATE INDEX IF NOT EXISTS learning_enrollments_active_owner_updated ON public.learning_enrollments(user_id,updated_at DESC) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS learning_project_reviews_owner_current ON public.learning_project_reviews(user_id,project_id,revision,created_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS hailmary_projects_owner_public_created ON public.hailmary_projects(user_id,created_at DESC) WHERE sync_to_portfolio=true;
CREATE INDEX IF NOT EXISTS learning_showcase_owner_target ON public.learning_showcase_selections(user_id,target,claim_key);
NOTIFY pgrst, 'reload schema';
