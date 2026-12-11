# HailMary - AI-Powered Learning Path Recommendation System

An intelligent learning path recommendation and progress tracking system powered by AI.

## Project Structure

```
hailmary/
├── apps/
│   ├── web/                 # React + Vite frontend
│   └── api/                 # Node.js + Express backend
├── packages/
│   └── shared/              # Shared types, constants, utilities
├── pipeline/                # Data pipeline for content scraping and processing
├── database/                # Schema and migrations
└── .github/workflows/       # CI/CD automation
```

## Getting Started

### Prerequisites
- Node.js 18+
- PostgreSQL
- npm or yarn

### Installation

```bash
# Install dependencies
npm install

# Set up environment variables (see .env.example and apps/*/.env.example)
cp .env.example .env

# Apply database migrations (needs DATABASE_URL in .env)
pnpm migrate

# Start development servers
pnpm dev
```

### Development

```bash
# Start all apps in development mode
npm run dev

# Build all apps
npm run build

# Run linting
npm run lint

# Run tests
npm run test
```

## Architecture

### Web App (`apps/web`)
- React 18 with Vite
- Zustand for state management
- Tailwind CSS for styling
- TypeScript for type safety

### API (`apps/api`)
- Express.js server
- PostgreSQL database
- RESTful endpoints for resources, users, and progress
- Authentication and rate limiting middleware

### Pipeline (`pipeline`)
- Scrapes content from multiple sources (freeCodeCamp, Striver, CS50)
- Fetches from APIs (YouTube, GitHub)
- Normalizes and tags resources
- Scheduled weekly updates

### Shared Package (`packages/shared`)
- Common TypeScript types
- Shared constants
- Path graphs and domain maps

## Learning Studio integration

`/learn` is the native, account-based SQL foundation path. It includes Day 0,
three lessons with separate teaching/example/guided/independent stages, a
mini-project, bottom Assistance, saved drafts and attempts, fresh-data checks,
spaced revision, export and erasure. Four progress bars distinguish studying,
attempting, query evaluation and demonstrated competency. Human review remains
pending; passing fixture checks never awards mastery or a certificate.

Install `014_learning_workspace.sql` through the normal migration process before
using account storage. The API requires the server-side Supabase service-role
key; browser clients have owner-only read access and cannot write evidence.
Concurrent updates use revision checks, and erasure retains an empty revision
tombstone to reject stale writes. Unsaved drafts use per-account browser-tab
recovery and are cleared after saving or erasure.

Automatic query execution is restricted to loopback requests with both
`NODE_ENV=development` and `LEARNING_LOCAL_CHECKER=true`, using Python's
standard-library SQLite runner. It is disabled in production. A separately
isolated production evaluator is still required. When unavailable, work can be
saved and self-reviewed but receives no correctness credit. Live AI is also
disabled in this integration; original teaching, hints, references and rubric
self-review work without it.

Verification harnesses and reports remain under ignored
`docs/learning-integration/`. Local PostgreSQL tests cover the new migration,
two-account RLS, denied evidence writes, concurrent saves and deletion conflicts.
Browser verification uses synthetic authentication and an isolated PostgreSQL
adapter; it does not verify real Supabase sign-in or a deployed environment.
The migration has not been applied to the connected HailMary database.

The connected programme engine now preserves versioned enrollments, attempts,
resume locations and reports across Studio, Path and Mission Log. Native
Independent Engineer content currently covers Day 0–7, with eight authored
lessons and 23 tasks. Full delivery of all 90 original lessons remains pending;
the original curriculum preservation checks remain in place.

## Reviewed course composition

`/learn/build` provides a bounded custom-course preview and saved plans composed
from published modules. It shows actual tasks, tools, prerequisites, deliverables,
separate provider costs and total workload before explicit enrollment consent.
Pause/pace changes preserve work; substantial replacements retain the previous
enrollment and require a new-version choice without automatic competency credit.

`/learn/review` provides privileged author/reviewer operations, versioned bridge
drafts, human-attested publication, resource moderation and report triage. Access
requires database-provisioned roles. Provider link checks do not approve content,
and unavailable required sections retain evidence while blocking affected tasks.

Apply migrations through 017 only after reviewing
`database/LEARNING_DEPLOYMENT.md`. The seeded six modules, five provider candidates
and two programme records remain drafts; no staff or content approval is seeded.
Actual human review, provider mapping verification, deployed authentication and
learner validation remain release gates. Local synthetic checks do not establish
those results. Run `pnpm check:course-assets` for structural seed validation.

## Attempt review and fresh transfer

Migration 018 adds explicit attempt sharing for human rubric review, a reviewer
queue in `/learn/review`, immutable correction history and learner disputes.
Studio preserves verification drafts and reference-exposure history, supports
scheduled unaided reconstruction, and distinguishes first-seen aligned transfer
from repeated practice. Objective support requires human-reviewed explanation
and delayed aligned transfer; this does not award a course credential.

A new SQL practice version contains four draft near-transfer tasks. Existing
enrollments remain pinned; content review/publication and an explicit version
choice are required. See `database/LEARNING_DEPLOYMENT.md` before rollout.

The remote SQL gateway in `apps/evaluator/` is disabled by default. Docker and
deployed containment remain unverified here. Studio AI remains disabled after a
failed live connectivity probe; private conversational feedback does not use
the shared public cache. This is partial Phase 4 delivery, pending actual worker
deployment, successful scoped AI verification and human/learner release gates.

## Complete preserved foundation preview

Migration 019 adds a new, unpublished foundation version with all 90 original
lessons and 272 original exercises, Day 0, 30 new mixed-review problems and
27 newly authored worked-pseudocode examples. Seven arenas and six cases are
separate optional units: totals are 104 native units and 316 task slots, while
the original-plus-new-mixed exercise count remains 302. Existing versions and
learner pins remain unchanged.

The full preview is publicly readable in Studio, with local guest drafts and
exports. Account tools add private journals, bookmarks, preferences, a glossary,
fixed traces, reference links and explicit record-import previews. Imported work
cannot award native attempts, evaluated results or competency; originals are
retained in owner-isolated recovery storage. Complete exports use one database
snapshot and include every submitted attempt.

This is partial Phase 5 delivery: 61 original lessons remain source adaptations
requiring depth/preparation expansion. Publication of that unfinished programme
or its unfinished module subsets is blocked. Human editorial review, workload
calibration, credible per-objective transfer/reviewer routes and the pending
Phase 4 deployment/AI gates are not completed by coverage counts.

Run `pnpm check:foundation` to validate the generated source/seed, original
preservation and separate addition counts. Authoring inputs are under
`curriculum/independent-engineer/authoring/`; rebuild with
`node curriculum/independent-engineer/tools/build-foundation.cjs`. Review
`database/LEARNING_DEPLOYMENT.md` before any migration or rollout.
That compiler prepares the initial unpublished 019 seed. Once 019 ships, freeze
its source/version/migration and author later corrections as new reviewed
versions; do not regenerate a historical production migration in place.

## Courses, wishlist and study planning

`/learn/planner` adds a searchable 20-entry course roadmap, an account wishlist
and study blocks linked to existing enrollments. Python, Java, C++, Rust, DSA,
competitive programming, specializations and company routes are visibly planned;
only the two existing teaching previews link into Studio. Catalogue entries do
not publish unfinished courses or promise provider credentials.

The planner saves explicit changes with owner checks, request replay and revision
conflicts. It rejects overlapping blocks, shows times in the browser's time zone
and retains UTC instants. Rescheduling, cancellation and wishlisting award no
learning progress. A tab can recover unsaved account-specific planner changes;
stale drafts require conflict resolution rather than overwriting newer saves.

The shared next-action service connects the return panel, Studio, Path and
Mission Log. Reviews are deduplicated by task, limited by per-course and combined
budgets, and preserve original dates and deferral history. Future intervals are
adjustable. Voluntary practice is self-report, separate from reviewed evidence.
Recap and re-entry links preserve the pinned enrollment; account visit comparisons
use private, retry-safe server checkpoints. The original SQL workspace remains a read-only archive.

Review migration `020_learning_planner.sql` and `database/LEARNING_DEPLOYMENT.md`
before rollout. Creating the migration does not apply it to a connected database.
Phase 6 implementation includes prerequisite-aware next actions, mixed review,
recent reviewed-transfer repetition reduction and account visit checkpoints.
Real deployment/authentication and learner-validation gates remain open.

## Connected projects, offline study and learner pilot

`/learn/connections` links saved assessment weaknesses to learner-confirmed
practice routes, maps the existing Git/Docker/MongoDB/Postman guides to lab
briefs, and creates private Incubator projects from course cases/capstones.
Source/version, milestones, implementation artifacts, test evidence, decisions,
defense and human project reviews remain linked and versioned. New artifact
versions require explicit reviewer sharing; public portfolio/resume inclusion
remains a separate learner choice. The eight new teaching lessons remain drafts.

Studio can download a permitted selected lesson and practice tasks as a standalone
offline study file. It excludes controlled tasks and protected references. Its
ungraded draft export uses a fresh online import preview and does not restore
attempts, grades or competency. It is not a fully offline authenticated app.

`/learn/pilot` provides voluntary participation, private self-reports, explicit
reviewer sharing, attributed observation, withdrawal and pilot-report erasure.
The pilot defaults closed; `LEARNING_PILOT_OPEN=true` is for an operator-approved
reviewed slice. Survey answers and early follow-ups do not become observed
success, delayed-retention evidence or learning credit.

Phase 7 integration is locally verified. Phase 8 tooling is ready for a real-user
pilot, but the learner-validation/foundation-release milestone remains blocked.
61 original lessons still need depth expansion and review; real learner follow-ups,
content/operator approval and deployed authentication/device checks are pending.
Run `pnpm check:pilot-assets` for structural checks and `pnpm check:release` for
readiness. The latter intentionally exits 1 while release evidence is missing.
Review migrations through 024 and `database/LEARNING_DEPLOYMENT.md` before rollout.
No remote migration, commit, push or deployment is performed automatically.

## Engineering and career draft implementation (Phases 9–10)

`/learn/career` contains an original Python/Flask/Jinja/SQLite specialization
and engineering/recruitment practice: 20 authoring units, 40 practice/transfer
tasks and four native private project briefs. Worked examples, relevant
prerequisites, review rubrics, tests/recovery and a free local baseline for bounded
AI are included. Paid providers, hosting, certificates and exams are optional.
The drafts use existing Studio attempts, Path/Log evidence, human review and
Incubator project revisions; they seed no approval, credential or enrollment.

The private career workspace stores authorized JD notes, learner-selected objective
mappings and application records. Suggestions require recent version-aligned human
support and delayed independent transfer; absent evidence stays unknown. Records
never submit applications or contact employers. Source classifications and checked
dates are self-reported. Live opportunity discovery remains disabled pending a
maintained freshness/reviewer operation. Public portfolio/resume sharing remains a
separate explicit choice and excludes these private notes.

Review migrations 025–026 before rollout. `pnpm check:engineering-career` checks
source/seed structure; `pnpm check:career-release` remains blocked until actual human
content/setup review, observed flagship implementation and project defense,
role-workflow validation, Phase 8 acceptance and deployed privacy/operator checks.
Local synthetic verification cannot close these gates. No remote migration,
commit, push or deployment is automatic.

## Additional specialization planning (Phase 11)

`/learn/specializations` retains all nine requested tracks: Java and MERN Full
Stack, Data Analytics, Data Science with Python, Machine Learning, Deep Learning,
Generative AI Engineering, DevOps/Cloud and Cybersecurity. All remain **planned**.
Existing wishlist identities are preserved; distinct ML/DL and Java/MERN entries
are now available. Python Full Stack remains the separate Phase 9 authoring preview.

Server-provisioned reviewers can inspect aggregated recent wishlist intent,
record candidate/deferred decisions, responsible owners and weekly capacity,
link actual versioned shared modules, and record evidence for ten release gates.
Counts below five accounts are suppressed. Demand measures intent, not outcomes;
old interest may predate refined course titles and must be confirmed before
choosing an order. Neither aggregate demand nor a candidate decision publishes
a course, launches enrollment, assigns a credential or copies learning history.
Operational records are private to authorized reviewers, with revision conflicts,
idempotent writes and attributed history. No launch dates or new course sources
are seeded. Human evidence declarations require independent acceptance.

Review migration 027 and run `pnpm check:specializations`. Earlier incomplete
Phases 4/5/8 and actual Phase 9–10 review/pilot gates remain open. This implements
Phase 11 preparation; releasing additional courses still requires the recorded
teaching, practice, project, revision, affordability, capacity and learner gates.

## Project Community retirement

The optional Project Community experiment is retired from the application. Its
page, navigation, API and operational jobs are no longer part of the supported
product. Private Incubator projects and `/learn/connections` project evidence are
unchanged. Migration 029 revokes backend access without deleting historical
community records, so a future replacement requires an explicit reviewed design
and migration rather than silently re-enabling the old workflow.

## Shared design and competency foundations

The web shell owns navigation, keyboard entry, typography and light/dark tokens.
Learning pages share their header and status components, with workflow state kept
in the owning page. The API owns evidence decisions and the shared types package
owns skill identities and the response contract.

The competency catalogue gives skills stable IDs, aliases and prerequisite links.
Initial mappings attach to exact programme and objective versions. Programme
previews show the mapping, and the private career workspace derives evidence
from the learner’s existing attempts and reviews. It distinguishes absent,
pending, stale and recent reviewed evidence. An objective supports only its
mapped scope. Adding mappings for new versions requires deliberate review.

## Assessment and AI routing

PostgreSQL grades objective assessments against the saved question snapshot.
Expired results remain available for practice review without generating weak
section recommendations. Both AI entry points check the same programme
assessment policy before requesting feedback.

Reflection prompts use a bounded process-local cache and deterministic generation.
Doubt feedback, session tutoring and reflection evaluation use bounded context
and task-specific completion limits. The API logs routing, provider outcomes,
latency and available provider token counts without recording prompts or responses
in those logs. Reflection feedback failures are saved as ungraded outcomes.

Production provider calls require Redis. Adjust `AI_USER_DAILY_TOKENS` and
`AI_PLATFORM_DAILY_TOKENS` for the deployment. These are conservative reservations
against UTC-day budgets. Reservations are separate from measured usage in logs.
Set a ceiling to zero to pause provider calls. Use a separate `AI_BUDGET_NAMESPACE`
for environments that share a Redis store.

## Features

- 📚 Curated learning paths across multiple domains
- 🤖 AI-powered resource ranking and recommendations
- 📊 Progress tracking and visualization
- 🔄 Weekly content pipeline updates
- 🏷️ Intelligent tagging and categorization
- 🎯 Difficulty-based learning progression

## Tech Stack

- **Frontend**: React, Vite, Zustand, Tailwind CSS
- **Backend**: Node.js, Express, PostgreSQL
- **Build**: Turborepo, TypeScript
- **CI/CD**: GitHub Actions
- **Scraping**: Cheerio, Axios
- **Scheduling**: Node-cron

## License

MIT
