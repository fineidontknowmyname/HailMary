# Archived migrations

These predate the migration runner and **do not match the live database**.
They are kept only for history — the runner (`database/migrate.mjs`) ignores this folder.

- `001_initial_schema.sql` — original `resources` / `learning_paths` / `path_nodes`
  sketch. The live `resources` table has a very different column set, and
  `learning_paths` / `path_nodes` were never created (the live DB uses `user_paths`).
- `002_rename_bluesky_to_reddit.sql` — **never applied, and no longer valid.**
  The live `user_profiles` still has `x_url` / `personal_website` (mapped to
  `twitter_url` / `website_url` in code by `apps/api/src/lib/profileFields.ts`),
  and already has `reddit_url`. Running this migration would fail on the
  missing `bluesky_url` column.

`database/schema.sql` is the current full application snapshot through migration
013. Use it once, inside a transaction, only for an empty public application
schema on a Supabase-compatible database with the Auth schema/roles already
present. It now records migrations 003-013 in `public.schema_migrations` because
those changes are already included. Then run the migration runner for any newer
migrations. Do not replay 003-013 over that fresh snapshot.

For an existing database, retain its actual migration ledger and apply only
pending migrations. Do not load the full snapshot over existing data. If a
historical database has no ledger, review its actual schema against each
migration before recording a baseline; never insert version rows just to silence
an error. The runner rejects an untracked schema containing assessment objects.
`--status` performs only read queries and cannot create a ledger.

When changing the full snapshot, update its version rows only for migrations
actually represented by the snapshot. Ordinary incremental rollout must continue
to use migrations; editing the snapshot does not upgrade an existing database.
