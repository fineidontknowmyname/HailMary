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
