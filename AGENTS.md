# HailMary workspace rules

- Store project test modules, verification harnesses, temporary test helpers, diagnostics and project-generated `.log` files under the repository's `docs/` directory.
- Configure new helpers to write their logs and verification output under `docs/`; do not create project test or debug files in the repository root or application source directories.
- Preserve relative imports and references when relocating existing test helpers. Keep tests useful for future regression verification.
- Application source, production schemas/migrations, runtime/build validation tools and CI workflow configuration retain their normal project locations. Dependency and build-tool managed internals are not project test modules to relocate.
- The repository ignores `docs/`. Do not force-add its tests, logs or temporary artifacts to Git.
- Provide a suggested commit message after implementation. Do not commit, push or deploy automatically.
