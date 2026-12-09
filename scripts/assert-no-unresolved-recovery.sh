#!/usr/bin/env bash
set -euo pipefail
# PAP-2622: full paginated, exact run_attempt census and terminal journal checks.
exec node scripts/release-recovery-journal.mjs scan
