# Production source baseline — 2026-12-14

The authoritative runtime source for subsequent fleet changes is this branch, fleet-production-20261214, synchronized from the supplied enwan-fleet-src-v1.2.11-enwan1_20261214.zip. Its health version remains 1.2.11-enwan1. The source of truth is the actual uploaded archive, not the inferred V1.2.13 release.

The uploaded flat frontend files are mapped into static/. All included runtime source and assets are byte-for-byte identical to the supplied archive. The prior V1.2.13 branch and older release artifacts remain historical, not the deployment instructions for this snapshot.

Excluded from this public repository: seed/docs.json, seed/history.json, seed/vehicles.json, tests/schedule-sample.json, and healthcheck.sh (contains a fixed server address). Preserve them in the existing private server installation. No database, environment secret or private operational data is published.

Additional prior regression tests, .gitignore and optional dependency manifest are retained from the preceding Git tree; they are not part of the production archive. Syntax checks: Python AST parsing and node --check passed. Full integration tests have not been run for this synchronization. No production deployment or database migration is required to establish this source baseline. Future update scripts must validate the actual runtime hashes from this branch and preserve any later production changes.
