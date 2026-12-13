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
rollout and author/reviewer publication tooling are supplied by migration 017
and its application release described below.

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

## Reviewed course composition (017)

Migration `017_reviewed_course_builder.sql` requires verified migration 016 and
adds private author/reviewer roles, reviewed course assets, link-health records,
review audit history, owner-readable plans and private proposal manifests. It
also adds task/link-report triage metadata. Browser roles cannot grant staff
roles, publish assets or apply proposals directly. Proposal grading manifests
remain inaccessible through owner SELECT grants.

Review backups and the intended database before applying the migration. Use the
normal migration runner or the exact-body guarded SQL-editor alternative
`docs/phase3/apply-phase3-migration-017.sql`, never both. The alternative checks
the 016 ledger prerequisite, refuses a recorded 017 replay, locks the migration
sequence and commits schema plus ledger together. Neither file has been applied
to the connected production database in this implementation session. Run
`pnpm check:schema` against the intended database before promoting API/web;
`pnpm check:course-assets` checks authored seed agreement without connecting.

All six module records, five provider candidates and two programme review
records start as drafts. Library provider resources start pending. Migration
017 provisions no staff accounts and grants no content approval. A responsible
operator must provision author/reviewer privileges through a trusted database
administrator; browser profile metadata cannot confer them. Do not expose
review-dependent courses as completable without an identified reviewer and
realistic maintenance capacity.

Use `/learn/review` to inspect actual source teaching and assessed preparation,
edit/submit drafts, request changes, attest human review and publish approved
records. Library approval and a recent successful provider link check are
separate section-publication gates. Link checking retrieves headers only; it
does not verify coverage, credential eligibility, prices or reuse rights. The
seeded company entries are research candidates, not reviewed provider mappings.
Unknown learning/credential/exam/lab costs remain unknown until reviewed.

`/learn/build` previews the chosen goal, tools, prerequisites, sample tasks,
deliverables and seven workload categories before explicit enrollment consent.
Only current published modules can form an enrollable course. Pace/pause changes
preserve the existing enrollment; content replacements create a separately
pinned version and retain previous work without awarding new competency credit.
Unusable required provider sections block their mapped submissions while drafts
and earlier evidence remain available. Optional unavailable sources warn rather
than blocking unrelated internal work.

Minor teaching/example corrections require a new immutable source version and
a reviewed replacement module. They apply only where the assessed contract is
unchanged, preserving task versions, pins, grades and original evidence.
Substantial changes require an explicit new-version choice. Published mappings
cannot be overwritten; replacement drafts and audit history retain provenance.

Before rollout, verify real authenticated learner/author/reviewer access,
two-account isolation, preview/apply replay and revision conflicts, source
failure/replacement behavior, pause/resume and the complete Studio/Path/Log
journey on the deployed environment. Current controller/browser checks use
synthetic auth and simulated approvals in disposable local PostgreSQL databases.
They do not establish real human approval, provider endorsement, hosted CI
success, learning effectiveness, live AI or production evaluator safety.

Keep new enrollments disabled until the new API and schema are coordinated;
017 makes previously unreviewed public programme previews ineligible for new
enrollment while retaining access to existing work. Roll back application
behavior with care: an older API may bypass publication requirements. Preserve
all course plans, snapshots, attempts, reports and audit records in any rollback;
do not drop the 017 tables to undo a UI release.

## Attempt review, reconstruction and transfer (018)

Review migration `018_learning_attempt_review.sql` after verifying 017. Use the
normal runner or `docs/phase4/apply-phase4-migration-018.sql`, never both. The
guarded alternative checks the predecessor ledger, refuses replay and commits
schema/content seeds plus ledger in one transaction. It was tested against
disposable local databases; no connected production migration was performed.
Run `pnpm check:schema` against the intended database after the reviewed rollout.

018 adds owner-readable review requests and immutable decision records, a
service-only review RPC, and a new draft SQL snapshot/module/programme with four
near-transfer tasks. It never grants staff privileges, approves content or
replaces an existing learner pin. Run `pnpm check:course-assets` to verify the
authored snapshot and exact seeded JSON before rollout. A human must review and
publish the new content before new enrollment. These tasks are separate SQL
practice additions, not the 30 required foundation mixed-review problems.

Learners explicitly share one submitted attempt from Studio's evidence page.
Only provisioned reviewers can read the corresponding reviewer context in
`/learn/review`; unrelated drafts stay private. Each decision checks the pinned
rubric/version, records every criterion, an explanation review and personal
attestation. A reviewer cannot grade their own work. Decisions and corrections
append immutable history; they do not rewrite attempt results. Reviewer writes
advance enrollment revisions so a stale learner save cannot erase a decision.

Disputing a review retains its earlier decision and removes that attempt's
current support until a reviewer reconsiders it. The learner's dispute is logged
as an event, without a correctness penalty. A new correction must use the current
review revision; retrying an identical decision identity is idempotent.

Objective support requires reviewed practice/explanation plus a reviewed,
distinct aligned transfer first submitted at least 24 hours after reviewed
source work. This interval is an initial product rule, not a validated retention
threshold. Repeating a seen transfer is practice. No recorded platform assistance
is evidence about platform help only: neither this flow nor a controlled task is
proctored. No whole-course credential or generalized mastery follows automatically.

After viewing a practice reference, learners can close it and schedule
reconstruction. Platform assistance is disabled during active reconstruction,
and original exposure stays recorded. A reconstruction of the same task never
substitutes for fresh transfer. New task-specific explanation/verification fields
support submissions; their presence is not a semantic correctness assessment.
Trace, diagram-description, code/configuration and project text can be stored
for human review. Arbitrary code execution and binary artifact assessment are
not enabled by this phase.

Remote SQL evaluation remains off until the separate worker deployment in
`apps/evaluator/README.md` has passed real containment and deployed ownership
checks. The API's old local checker is not a production fallback. Conversational
AI feedback now bypasses shared caches; public challenge caches include resource
context and prompt/model versions. Redis quota failures deny AI calls. Studio
live AI remains disabled: a real synthetic provider probe failed with
`Connection error`; its underlying cause is unestablished. No production token
or environment flag was changed. Distributed budget monitoring, scoped Studio AI
contexts and successful live model verification remain open release work.

Before offering human-reviewed objectives as completable, assign actual
reviewers, capacity, dispute ownership and correction procedures. No review SLA
is implied by a queue or attestation button. Synthetic staff approvals in local
tests do not supply content approval or a learner pilot. Rollback must preserve
requests, decisions, events, attempts and old source versions; coordinate an API
rollback so previous writers cannot discard new review evidence.

## Complete foundation authoring preview and records (019)

Verify migration 018 and prerequisites, review backups and the intended project,
then use the runner or `docs/phase5/apply-phase5-migration-019.sql`, never both.
The guarded alternative embeds the exact migration, checks the predecessor
ledger, refuses replay and commits DDL/source seeds/ledger atomically. Its late
seed failure rollback, replay refusal, old-enrollment preservation and fresh
schema were verified in disposable local PostgreSQL. Production was not changed.
Run `pnpm check:schema` before promoting the API and web release together.

019 creates the immutable `foundation-native-1.0.0` authoring snapshot and one
draft programme publication record. It grants no staff roles and publishes no
content. It does not repin old learners, copy their outcomes or turn the draft
into a complete foundation release. Of 90 preserved original lessons, 29 have
expanded draft teaching/examples (including the 27 new worked examples) and
61 are explicitly source-adapted. Those original source units need expansion
before publication; the API blocks publishing them as a complete programme or
as a required module subset. The 13 optional arena/case units also retain
source-adapted status. All authored content needs actual human review.

The original 272 tasks retain stable IDs, prompts, illustrations, hints,
reference reasoning and source hashes. Day 0, 30 new mixed problems, seven arena
prompts and six cases are counted separately. Original-plus-mixed is 302;
including orientation/arena/case slots gives 316. A new question/example is not
an observed solved task or learning gain. Per-task formats and workload allowances
are provisional until reviewed; reference execution is not enabled for arbitrary
code/configuration/project artifacts. Full-foundation objectives still need
reviewed fresh-transfer routes and realistic reviewer capacity.

The public reader exposes lessons, separate examples and task contracts, while
active-task references and guided answer keys stay outside public projections.
Guest drafts are tab-local and unsubmitted; explicit guest export can be merged
later as unverified text. Source links are preserved, not newly verified provider
coverage or pricing. Handbook/capstone links create no Incubator or portfolio
records automatically. The original immutable baseline/inventory is not edited.

Owner records add private journal entries, explicit lesson bookmarks and
programme preferences. Task-report replies remain owner-scoped and identify
their pinned content version; new substantial course versions still require
explicit selection, while old work remains available. Use the existing reviewed
minor-correction mechanism for scoped teaching corrections; neither a report
response nor a source count automatically approves changed assessments.

`learning_record_imports` stores original imports separately from active state,
with owner-only SELECT policies and no browser writes. A service-only import
function calls the existing revision/idempotency save and retains the original
within the same transaction. Failure to retain the original rolls back state
and receipt as well. Unknown fields, old timestamps, preference claims and
unmapped records remain recoverable in the original. A service-only stable
export function captures owner state, all attempts, task reports, review records
and original imports in one SQL statement/snapshot; it exports no hidden source
manifest. Browser roles cannot call these functions directly.

Imports accept native exports and the original V3 record format. A preview and
explicit consent merge missing drafts, union known bookmarks and append journal
text. Current drafts win conflicts. Changed bookmarks, journal or preferences
invalidate a preview. Imports never restore authoritative grades, human reviews,
study completions or native attempts; mapped text records imported provenance,
and positive reference-exposure claims are retained. Current preferences are
not overwritten. Limits are 1,000,000 compact input bytes, 1,100,000 normalized
recovery bytes, three retained original imports, 1,000 journal entries and the
existing bounded enrollment state. Larger files are rejected explicitly and
must be retained externally. Capacity errors preserve current input and saved
records; no automatic deletion or forced restart was introduced.

Author source upload parsing is scoped to 2 MiB and a 1.5 MB manifest bound;
import routes accept their bounded larger payloads. Other API body limits stay
unchanged. `pnpm check:foundation` verifies generated source/migration/snapshot
agreement plus original/additional accounting; CI includes this gate without
database credentials. A hosted CI execution is not claimed.

Before rollout, verify real sign-in and two-account ownership, complete/large
exports, replay/conflict/import recovery, keyboard/mobile journeys and the full
reader/reviewer workflow in the deployed environment. Assign actual content
reviewers and finish depth/preparation/evaluation/workload and learner-validation
gates before release. Phase 4's Docker containment and scoped live AI gates
remain open. Do not advertise the full preview as a released specialization,
verified company course or demonstrated competency programme.

Rollback must preserve old/new source snapshots, attempts, journals, review
records and normalized originals. Do not drop new tables as a UI rollback.
Disable authoring/publication during an older-API rollback because older code
may lack unfinished-source publication guards.

## Phase 6: catalogue, wishlist, scheduler and shared review actions

Migration 020 adds owner-readable planning state and service-only mutation
receipts. It preserves all programme pins, attempts and review records. Apply
through the normal reviewed migration process; no request handler applies it.
The fresh schema and schema-capability checker include the same tables/RPC.
The shared course roadmap is product planning data, not a new content seed or
approval. No provider mappings or staff approvals are created.

Study blocks reference owned active enrollments. New blocks on paused course
plans are rejected; cancelling unchanged historic blocks remains possible after
archival. Existing blocks do not become completion evidence. Wishlist and block
changes use atomic revision checks and idempotent request identifiers. Browser
roles can read only their own planner and cannot call its service RPC or write
planning rows directly. Missing planning schema produces an explicit feature
error; the public roadmap remains usable and other learning storage is preserved.

Programme-state additions retain original review dates, deferral changes,
self-reported voluntary-practice dates and future interval/budget preferences.
The combined budget counts voluntary practice within the last 24 hours. Queue
budgets change visibility only; no review or attempt is silently deleted. Old
reviews without original anchors remain explicitly unknown rather than receiving
invented original dates. Authenticated shared reads return no task references or
unreleased source manifests. Paused/blocked course recommendations are explained.

Before rollout, run the isolated checks in `docs/phase6/verify-local.ps1`, verify
real two-account sign-in, mobile/keyboard use and cross-tab conflicts in staging.
Use `pnpm check:schema` for a read-only deployment check after the migration.
Rollback application behavior by disabling the new planner route; preserve
planning tables, receipts, learner history and existing source versions.
No production migration, commit, push or deployment is performed by this work.

## Phases 7–8: private projects and opt-in pilot

Review migrations 021–024 as a sequence before staging rollout. 021 adds private
account visit checkpoints. 022 seeds eight original draft practice/lab lessons;
it seeds no approval or staff role. 023 adds private course-project versions,
review decisions, remediation provenance and idempotent action receipts. 024
adds pilot consents, self-reports, observer reviews and private receipts. The
fresh schema and read-only deployment checker include the same objects/grants.

All new browser-readable rows have owner-only policies. Mutation functions are
service-only. Reviewer access uses database-provisioned active roles and current
explicit sharing; profile metadata cannot grant it. Public portfolio projections
remain unchanged. Linked project creation starts with both sharing flags off.
Project workflow status and human artifact support do not automatically award
programme competency or credentials. Source pins, prior versions and original
assessment results are preserved.

Pilot enrollment/reporting defaults closed. Open `LEARNING_PILOT_OPEN=true` only
after assigning an operator and choosing a reviewed/published pilot slice. Pause
with false while retaining record access, withdrawal and erasure endpoints.
Pilot erasure deletes reports/reviews and removes their replay payloads, while
preserving minimal consent metadata and ordinary learning records. A self-report
is never an observer verdict or a course grade. Early follow-ups remain marked
ineligible; elapsed consent time alone is not retention evidence.

Run `docs/phase8/verify-local.ps1` for isolated local regression checks. Run
`pnpm check:pilot-assets` for source/schema/protocol consistency and
`pnpm check:release` for the blocked-by-default readiness report. CI validates
assets; it does not publish or manufacture external approval. A readiness report
checks completeness and source matching, not the truth of human assertions.

Before release, complete actual content/provider review, real sign-in/password
recovery, two-account/device/mobile/keyboard checks, human reviewer capacity,
evaluation containment when enabled, actual learner observations/follow-ups and
support/rollback rehearsal. Preserve all new data during application rollback;
use the pilot pause flag rather than dropping its tables or removing withdrawal
and erasure support. No migration or deployment was performed remotely here.

### Phases 9–10: original drafts and private career records

Apply 025_engineering_career_drafts.sql, then 026_private_career_workspace.sql
with the existing migration runner after reviewing the SQL and taking a backup.
The former adds immutable unpublished Python full-stack and engineering/role
sources; the latter adds owner-read/service-write career state with revision
checks and idempotent receipt markers. Neither migration publishes content or
changes existing enrollments. Fresh installations use the matching schema snapshot.

Run `pnpm check:engineering-career`, the read-only schema check and the local
verification runner under `docs/phase9-10/` (PowerShell 7). Check actual deployed
sign-in/two-account isolation and recovery before enabling use. Test saving,
stale-revision conflicts, source-date uncertainty, tab recovery, clearing private
JD/application records and absence from public portfolio/resume projections.
Receipt markers intentionally omit old private notes, so deleting a record does
not leave its contents in a replay response. Preserve tables on application rollback.

`pnpm check:career-release` is a separate evidence-completeness check, expected
to fail until real attributed reviews and observed learner artifacts exist.
Read the tracked contract in curriculum/engineering-career/release-contract.json
and the pilot/runbook in docs/phase9-10/. Do not substitute synthetic test accounts
for actual learner outcomes. Discovery has no enabling flag in this implementation:
an operated official-source freshness/review process must be implemented and
verified before adding a verified-listings workflow. Optional AI work in the
course is a learner project; no live provider is enabled by these migrations.

### Phase 11: specialization demand and release planning

Review/apply 027_specialization_release_planning.sql after 026 using the normal
migration runner, backed by a reviewed backup and rollback plan. It adds private
operational planning, attributed revision history and request receipt markers.
No programme, content approval, launch date, learner enrollment or grade is seeded.
Fresh installations use the matching snapshot and migration ledger.

`specialization_demand(uuid)` reads distinct current wishlist accounts from
planners updated in the last 90 days and returns only aggregates of five or more;
smaller groups remain unknown. It exposes no account identifiers. This is a
snapshot of intent, not demonstrated learner demand/outcomes or a historical
vote log. Refined course titles require reconfirming the interpretation of old
interest. Individual wishlists remain under their existing owner policies.

`specialization_plan_save(...)` and the demand function are service-only and
also verify an active database reviewer role. Browser roles have no direct read
or write grants on operational planning/history/receipts. API routes enforce the
same reviewer role, input bounds, explicit consent and revision/idempotency checks.
Reviewer capacity/evidence links are declarations requiring actual inspection;
this workflow has no publication capability. Do not use synthetic fixture owners
as real staff assignments. Do not drop history tables as application rollback.

Run `pnpm check:specializations`, the read-only schema check and the PowerShell 7
runner under docs/phase11. Before deployment, verify actual reviewer/non-reviewer
accounts, suppressed demand, save conflicts, history, account switching and narrow
layouts. Earlier content/evaluator/provider/pilot release gates remain unresolved.

### Phase 12 history and Phase 1 retirement of Project Community

Apply `029_retire_project_community.sql` immediately after migration 028 when
upgrading an existing migration chain. Migration 028 is retained unchanged for
ledger compatibility; 029 revokes service-role access to the old functions and
tables without deleting historical rows. The supported application no longer
mounts a community route, exposes a community page or runs its retention job.
Do not provision moderators or restore the removed environment flag. A future
community design must use a new reviewed migration and explicit privacy and
operations acceptance.

### Unified programme Batch 7 — resume intelligence and opportunity discovery

Apply `032_candidate_opportunities.sql` after 031 using the normal migration
runner, then run `pnpm check:schema`. The migration creates owner-private resume
versions, an explicitly approved employer-board registry, an opportunity index,
refresh history, and moderated reports. Fresh installations include the same
migration and ledger entry. No real employer source is seeded.

The existing Resume Builder contains the private resume-analysis workflow. PDF,
DOCX and TXT extraction runs in the browser; the learner reviews extracted text
before analysis and explicitly consents to each saved version. Analysis is
deterministic, with a versioned document-quality rubric and canonical skill
mentions. Resume versions are excluded from public portfolio projections, AI
requests, and opportunity feed operations. Scanned PDFs need a corrected
text-based document or manually pasted text. The rubric measures document
properties only; it cannot establish eligibility or professional competence.

In Engineering & Career Studio (`/learn/career`), an active reviewer uses
Opportunity source moderation to register a permitted Greenhouse or global
Lever employer board. Independently inspect the employer's official careers
link, board identifier, terms, and scope before attesting. Use Synchronize now
to verify supported hosted application links and a complete JSON snapshot.
Only complete successful feed snapshots can close disappeared postings.
Failed fetches preserve the last successful snapshot and record failure.
Reviewers can disable a source, hide reported listings, and record VTU metadata
when verified. The source index never sends applications or fetches arbitrary
user-supplied URLs; suggestions enter the moderation queue.

For automatic refresh, set `CAREER_OPPORTUNITY_SYNC=true` in Render after
reviewing and successfully refreshing an initial source. The worker checks
due sources every 30 minutes, processes up to five per pass and targets a
six-hour source refresh interval while the instance is running. A database
claim prevents concurrent refresh of the same board within 30 minutes.
Review source history and freshness in the reviewer queue. Free-tier sleep,
feed limits, provider changes, and failures may delay refresh; do not claim
continuous freshness until actual deployment verification. Sources with custom
application hosts, unsupported regional boards, or more than 1,000 postings
require separate adapter review. Licensed search and additional feeds require
permissions, credentials and a separate adapter.

Before staging acceptance, test a real permitted board, observe a scheduled
refresh, verify a signed-in learner can analyze, correct, save, compare, export
and delete a test resume, check account isolation, and verify reports from a
non-reviewer enter moderation. Local fixtures do not establish live feed
availability or document parser accuracy for all resume formats and layouts.
Do not drop private data or approval history when rolling back server code.

### Unified programme Batch 8 — CareerLens and the CRE pilot

Apply `033_careerlens_cre_pilot.sql` after 032 using the ordinary migration
runner and run `pnpm check:schema`. CareerLens is embedded in Engineering &
Career Studio at `/learn/career`; role and opportunity comparison uses existing
owner-scoped resume versions, learning competency evidence and the opportunity
index. Resume document quality, skill wording, learner evidence and eligibility
questions are separate. No automatic applications or professional qualification
decisions are made.

The research import interface is available to active reviewers independently
of the CRE learner-view flag. Download its empty template ZIP and prepare:

- `manifest.json`: use schemaVersion `cre-1`, a normalized single-role slug,
  stage `validation` and validationId null. Record actual sampling methodology
  and known limitations. The later `pilot` stage needs the accepted validation ID.
- `companies.csv`, `sources.csv`, `jobs.csv`, `job_skills.csv` and
  `job_requirements.csv`: use template headers exactly; source storage permission
  must be explicitly permitted with evidence. Dates use YYYY-MM-DD; blank
  posted_at denotes an unknown publication date. Include traceable original
  requirement wording and confidence. Use the canonical registry or leave
  unresolved skill IDs blank. Keep alternative groups to at least two distinct options.
- `research_report.md`: describe the actual acquisition and cross-check,
  missing fields, exclusions, and sampling limitations.

Validate and import exactly 100 unique real postings. Inspect the original
sources, review extraction and possible duplicates, record checked/accurate
record counts and missed/incorrect skill mention counts, then accept the
validation dataset. Import and review a 500-posting dataset for the same role.
Activation exposes only that bounded pilot; retirement preserves the dataset
and review history. Source and dataset review actions use the existing
`learning_review_staff` permissions, backed by service-only database functions.

Enable `CAREERLENS_CRE_ENABLED=true` in Render for the learner view only after
the historical pilot is activated. The primary view uses a 90-day dated
window, with 30, 180 and 365-day options. Provisional coverage safeguards
suppress recommendations below 10 dated, recognized-skill postings or three
employers and mark sparse samples as limited. Routine aggregation, matching
and prerequisite sequencing are deterministic; no new Groq or Redis budget is
required. The shared aggregate cache is keyed by immutable dataset fingerprint,
algorithm version and segment; current active status is checked every time.
Personalized results are recalculated using owner evidence and current catalogue
review status. Learners explicitly preview and apply any resulting Course Maker
plan.

The 100/500 synthetic fixture tests prove the local import and review mechanics.
They do not provide actual recruitment evidence. Before broader rollout, record
real research provenance, audited extraction quality, recommendation relevance,
learner usability and outcomes, and the integration checks in Phase 14.

### Unified programme Batch 9 — CareerLens and learning evidence integration

Apply `034_career_learning_integration.sql` after 033. The migration adds an
owner-private career learning goal record with an immutable source snapshot,
selected skills and baseline competency statuses. It also preserves the
existing course application transaction behind a route-aware guard, so archived
goals cannot apply old pending proposals. Prior course plans and learners
continue using the existing application entry point.

From an opportunity/JD comparison or the active CRE market recommendation,
choose up to eight source skills and explicitly save a linked learning goal.
The server revalidates the source and skill IDs; the database verifies current
research/offer state at capture. No raw resume or JD is copied into the goal.
Open its linked Course Maker, review prerequisites, evidence pathway, tools
and workload, preview and apply. The existing course plan uses the goal ID,
and its actual current enrollment supplies the link into Learning Studio.

Reviewed routes with complete objective and transfer coverage are preferred.
Practice-only or unavailable routes remain visible without awarding competency.
Course completion, attempts, rubric decisions and delayed transfer continue
using existing programme/evidence transactions. CareerLens, Path and Mission
Log display capture-time, current and linked-enrollment evidence separately.
Disputes and stale evidence affect that projection immediately when refreshed.
Archiving the career goal preserves its course and learning history.

For staging acceptance, use a separate learner and reviewer (self-review is
prohibited by the existing review RPC), review/publish the complete SQL transfer
module, capture a real permitted market or learner-provided JD target, apply
the linked course and complete a genuine reviewed practice and subsequent
independent transfer. Verify the updated CareerLens evidence and Mission Log.
The real delayed-transfer interval is at least 24 hours. Isolated fixture
tests backdate submissions solely to exercise the state transitions; they
cannot replace live learner observation or source approval.
