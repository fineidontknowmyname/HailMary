# SQL evaluation worker deployment contract

This is a separate worker-host service. It is disabled in the API by default.
The gateway accepts authenticated server requests and launches one disposable
container per SQL job; learner SQL never runs in the main API process through
this remote path. The old local development checker remains a separate mode.

Build from the repository root with
`docker build -f apps/evaluator/Dockerfile -t hailmary-sql-evaluator:reviewed .`.
The image contains Python and the restricted SQLite interpreter only, with a
non-root entrypoint. For a deployment, pin the reviewed base/image digest,
scan it and retain the deployed image identifier in the operational release
record. Do not use an arbitrary image supplied by a learner or request body.

Run `server.py` on a dedicated trusted Linux worker host that can launch Docker.
Never place API/database credentials, learner storage or production secrets on
that host or inside the SQL containers. The gateway's Docker access is privileged
infrastructure access: keep it separate from the application host and untrusted
request handling elsewhere. The API is the authenticated client, not a browser.

Worker settings:

| Setting | Purpose |
|---|---|
| `LEARNING_EVALUATOR_TOKEN` | Provision a random shared token of at least 32 characters; never expose it in browser bundles |
| `LEARNING_EVALUATOR_IMAGE` | Reviewed prebuilt SQL image; defaults to `hailmary-sql-evaluator:reviewed` |
| `LEARNING_EVALUATOR_BIND` | Bind address; defaults to loopback |
| `LEARNING_EVALUATOR_PORT` | Listener port; defaults to 4460 |

Place the gateway behind authenticated-network ingress and TLS termination with
request/body/concurrency limits. The Python listener alone does not provide TLS.
Restrict ingress to the API and egress to operational needs; containers always
use `--network none`. Do not publish the Docker control socket or evaluator token.

Every container has a read-only filesystem, no added capabilities, no privilege
escalation, UID/GID 65532, 32 PIDs, 128 MiB memory with no additional swap,
half a CPU and a 16 MiB noexec/nosuid temporary filesystem. There are two active
jobs and at most eight accepted gateway connections. Requests are bounded to
100,000 bytes, SQL to 6,000 characters and ten fixture sets. Job execution has a
five-second timeout; cleanup targets only the generated container name. Keep
host monitoring and orphan-container cleanup in place for daemon/cleanup outages.
Worker stdout logs are disabled and the gateway does not log private work,
references or authentication headers.

API activation settings, supplied only after deployment verification:

| Setting | Purpose |
|---|---|
| `LEARNING_REMOTE_CHECKER_ENABLED=true` | Explicit remote execution opt-in |
| `LEARNING_EVALUATOR_URL` | HTTPS `/evaluate` endpoint; insecure URLs are rejected in production |
| `LEARNING_EVALUATOR_TOKEN` | Same server-only shared token |

The API enforces two concurrent evaluations per process, a ten-second transport
timeout and a 128,000-byte response limit. Results must match the exact owner,
enrollment, task, version, request and unique job. Failed transport, redirects,
malformed responses, mismatched identities or unavailable capacity produce an
unassessed saved attempt, with no correctness credit. Multiple API instances
still share the gateway's two-job bound. Fixture passes support only the checked
task output; they do not grade explanations or establish mastery.

Before enabling this on a deployed app, exercise the actual container runtime:
network/file/secret access denial, read-only/user/capability restrictions, CPU,
memory/PID/output/time limits, concurrent admission, timeout cleanup, forged-job
responses, service restart, TLS/token rotation and outage recovery. Verify real
authentication and two-account ownership through the deployed API separately.

Current evidence: real local restricted-SQL checks and mocked gateway command /
transport-contract checks pass. Docker is not installed in the implementation
environment. Actual container containment and deployed service operation have
not been verified. This contract and the presence of flags do not close that gate.
