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


## Connected learning — migration 016

`016_connected_learning.sql` creates immutable programme snapshots, owner-scoped
version-pinned enrollments, separate attempt/activity records, task reports and
idempotent action receipts. It seeds the authored Day 0–7 foundation preview and
the preserved SQL pilot. Original lesson/task IDs are retained; task IDs are not
converted into library resource UUIDs.

The migration copies supported original SQL workspaces into the SQL enrollment,
including drafts, previous assistance, attempts, outcomes and activity. Original
workspace JSON remains unchanged and exportable. Unknown older versions are kept
in the original archive for explicit reconciliation, rather than silently reset.

Stop old API writes during upgrade. Apply 015 and its prerequisites before 016,
then promote the matching API/web release. After rollout the old `/api/learning`
write endpoints reject changes with an archive message; `/learn/sql-legacy`
provides owner-authorized export. New work uses `/api/programmes` and is included
in shared Mission Log and return-panel summaries. Do not run old API instances
that continue writing the legacy JSON workspace after migration.

Use the migration runner or the prepared guarded SQL-editor alternative
`docs/phase2/apply-phase2-migration-016.sql`, not both. Run `pnpm check:schema`
after the migration and `pnpm check:teaching` before release. The latter validates
content structure, original first-week task identity, objective/rubric/placement
links and exact agreement between source JSON and seeded content. It is not
human editorial approval. CI includes the structural gate without database
credentials; a successful deployed CI run has not been observed in this session.

Version snapshots include programme/module/objective/lesson/task/rubric and
placement records. They are immutable JSON records in the private catalog;
enrollments pin the composite programme/version key. New content versions create
new snapshots. Learners choose substantial updates explicitly and keep their old
work; an outcome is never copied into a changed objective as a new pass. Minor
corrections likewise preserve original evidence snapshots. Automatic errata
rollout and author/reviewer publication tooling remain later-phase work.

The foundation currently has eight authored lessons (Day 0 plus Days 1–7), 22
preserved original tasks and one orientation task. It is an authoring preview:
human editorial approval and a real learner pilot remain pending. It is not the
90-lesson foundation release or a company-course certification programme.

Pseudocode and open-ended answers are stored as unassessed. Built-in concept,
hint and rubric assistance is not live AI. SQL fixture execution remains
restricted to local development; deployed requests do not execute learner SQL
through this runner. Human review, production-isolated evaluation and independent
transfer gates must be completed before corresponding competency claims.

Attempts and timeline entries have cursor-based pages. Resume locations and
submission receipts belong to the enrollment, rather than only browser storage.
Browser recovery keys also include owner and enrollment. Archiving retains work;
restoring allows further edits. Account deletion cascades through the new owned
records. Reports include version and task identity and attach an attempt only by
explicit learner choice; their creation never alters competency outcomes.

Roll back the application and database as a coordinated release: an old API
would otherwise create a second, diverging legacy learning history. Keep both
original and adopted work in backups. Do not drop the new tables to roll back a
UI change without separately reviewing learner-data preservation.
