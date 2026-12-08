#!/usr/bin/env bash
# Rebuild the catalogue data, run the MCP tests and retrieval eval, redeploy
# the MCP container, then verify that the running service serves exactly the
# catalogue in data/.
#
# Usage:
#   scripts/release-mcp.sh [--skip-build] [--skip-tests]
#
# Environment:
#   CATALOG_VERSION   override the version reported by /healthz (default: git short SHA)
#   MCP_HEALTH_URL    health endpoint (default: http://127.0.0.1:13000/healthz)
#   MCP_HEALTH_TIMEOUT  seconds to wait for the new container (default: 60)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

# A file can be present locally but absent from git: mcp/src/server.js was once
# hidden by a bare "server.js" ignore rule, so a fresh clone could not start.
# Refuse to deploy from a tree that is missing required tracked files.
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  for required in mcp/src/server.js mcp/src/catalog.js mcp/src/server-factory.js \
    mcp/package.json mcp/package-lock.json mcp/Dockerfile; do
    if ! git ls-files --error-unmatch "$required" >/dev/null 2>&1; then
      echo "error: $required is not tracked by git; a fresh clone would fail" >&2
      exit 1
    fi
  done
fi

HEALTH_URL="${MCP_HEALTH_URL:-http://127.0.0.1:13000/healthz}"
HEALTH_TIMEOUT="${MCP_HEALTH_TIMEOUT:-60}"
SKIP_BUILD=0
SKIP_TESTS=0

usage() {
  sed -n '2,11p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --skip-build) SKIP_BUILD=1 ;;
    --skip-tests) SKIP_TESTS=1 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "unknown argument: $1" >&2; usage >&2; exit 2 ;;
  esac
  shift
done

command -v docker >/dev/null 2>&1 || { echo "error: docker is required" >&2; exit 1; }
docker compose version >/dev/null 2>&1 || { echo "error: docker compose v2 is required" >&2; exit 1; }
command -v curl >/dev/null 2>&1 || { echo "error: curl is required" >&2; exit 1; }

# A missing or stale CATALOG_VERSION is how the running service silently drifted
# from the repository before; always derive it from git unless it is overridden.
if [[ -z "${CATALOG_VERSION:-}" ]]; then
  CATALOG_VERSION="$(git rev-parse --short HEAD 2>/dev/null || echo dev)"
  if [[ -n "$(git status --porcelain --untracked-files=no 2>/dev/null)" ]]; then
    CATALOG_VERSION="${CATALOG_VERSION}-dirty"
    echo "warning: working tree has uncommitted changes, version=${CATALOG_VERSION}" >&2
  fi
fi
export CATALOG_VERSION

EXPECTED_TOTAL="$(node -e "process.stdout.write(String(JSON.parse(require('node:fs').readFileSync('data/catalog-lite.json','utf8')).total))")"
echo "catalogue: ${EXPECTED_TOTAL} cards, version ${CATALOG_VERSION}"

if [[ "$SKIP_BUILD" -eq 0 ]]; then
  echo "==> rebuild catalogue data"
  node scripts/build.js
  node scripts/audit-catalog.js
fi

if [[ "$SKIP_TESTS" -eq 0 ]]; then
  echo "==> run MCP tests"
  (cd mcp && npm test --silent)
  echo "==> check retrieval metrics"
  (cd mcp && npm run eval --silent -- --check >/dev/null)
fi

echo "==> build and restart the MCP container"
docker compose up -d --build mcp

verify_health() {
  HEALTH_BODY="$1" EXPECTED_TOTAL="$EXPECTED_TOTAL" EXPECTED_VERSION="$CATALOG_VERSION" node -e '
    const health = JSON.parse(process.env.HEALTH_BODY || "{}");
    const expectedTotal = Number(process.env.EXPECTED_TOTAL);
    const expectedVersion = process.env.EXPECTED_VERSION;
    const problems = [];
    if (health.status !== "ok") problems.push(`status=${health.status}`);
    if (health.cards !== expectedTotal) problems.push(`cards=${health.cards} (expected ${expectedTotal})`);
    if (health.catalog_version !== expectedVersion) {
      problems.push(`catalog_version=${health.catalog_version} (expected ${expectedVersion})`);
    }
    if (problems.length) {
      console.error(problems.join("; "));
      process.exit(1);
    }
  '
}

echo "==> verify ${HEALTH_URL}"
deadline=$((SECONDS + HEALTH_TIMEOUT))
while :; do
  if body="$(curl -fsS --max-time 5 "$HEALTH_URL" 2>/dev/null)" && verify_health "$body" 2>/dev/null; then
    echo "$body"
    echo "ok: MCP is serving ${EXPECTED_TOTAL} cards at version ${CATALOG_VERSION}"
    exit 0
  fi
  if (( SECONDS >= deadline )); then
    [[ -n "${body:-}" ]] && { verify_health "$body" || true; echo "last response: ${body}" >&2; }
    echo "error: ${HEALTH_URL} did not report ${EXPECTED_TOTAL} cards at version ${CATALOG_VERSION} within ${HEALTH_TIMEOUT}s" >&2
    exit 1
  fi
  sleep 2
done
