# Learning deployment checks

Phase 1 of the unified learning roadmap introduces `015_learning_path_safety.sql`.
It adds a revision counter/trigger for saved paths, protects reviewed progress
from self-report undo, and enables RLS on the migration ledger. Existing paths
and progress rows are retained.

## Rollout order

1. Review the migration and confirm the target project using the local environment
   configuration. Take the normal database backup. Keep credentials out of logs.
2. Run `pnpm migrate:status` against that project. Verify the baseline and migration
   history first; a ledger row alone does not establish that every object exists.
3. Apply pending, reviewed migrations through `pnpm migrate` during the deployment
   operation. If unexpected earlier migrations are pending, reconcile history
   before applying anything. Do not replay the complete schema snapshot on an
   existing project. The runner uses transactions and records each applied file.
4. Run `pnpm check:schema`. This is read-only: it inspects required columns,
   functions, the path revision trigger, ledger entries, RLS and browser grants.
   It returns a nonzero exit code with feature-specific failures. Use a database
   operator connection with metadata visibility, not a browser credential.
5. Only promote the matching API/web release after this gate succeeds. Updates
   now require a path revision; old clients should reload after rollout.
6. Verify signed-in path creation, two-path selection, reordering, conflict
   recovery, deletion, self-report undo and resource history on the deployed app.
   Local synthetic-auth tests do not replace these production smoke checks.

The schema check is a deployment command, not an automatic learner-request
migration or an assertion that CI has accessed the production database. CI lint,
type checks and builds remain credential-free. Deployment operators must run the
schema gate with the target environment before promotion.

Missing tables, columns or RPCs return `503 SCHEMA_MIGRATION_REQUIRED` from the
dependent API request. The UI explains that the feature needs a database update;
it must not present this as an empty course or an empty completion history.
Other endpoints continue to operate if their own schema requirements are met.

An application rollback may leave the additive revision column/trigger in place.
Do not drop learner rows or remove evidence to roll back a UI release. Review
database rollback requirements separately before any destructive operation.

## Evidence and routes

- Resource completion is self-report; undo removes only self-reported progress.
- `ai_reviewed` means advisory AI feedback; `server_graded` means task-specific
  objective evaluation. Neither establishes whole-course mastery. Legacy and
  unknown provenance remain explicit.
- Studio retains four distinct measures: Studied, Attempted, Evaluated and
  Demonstrated. Evaluated includes executable checks that fail; Demonstrated
  remains zero until the required independent evidence is supported.
- `/learn` is the current Learning Studio entry. A public profile whose handle is
  `learn` uses `/u/learn`; `portfolioPath` generates this compatible URL. An old
  `/learn` URL cannot identify both destinations. This is the explicit amendment
  to the historical P2.1 namespace proposal; no profile rows are renamed or
  deleted. Future foundation programme routes remain separately scoped.
- Library, Learning Studio, Learning Path and Mission Log retain their existing
  destinations. The Your learning panel connects them; cross-product evidence
  aggregation, last-visit deltas and full recommendation planning follow later.
