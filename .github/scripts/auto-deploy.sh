#!/usr/bin/env bash
# Runs on the production server every 2 minutes (cron, set up by install-auto-deploy.sh).
# If GitHub's main branch has a commit that hasn't been deployed yet, it runs deploy.sh.
# Otherwise it does nothing. A commit whose deploy failed is not retried until a newer one lands.
set -uo pipefail

CONF="${EVEGAH_DEPLOY_CONF:-$HOME/.evegah-deploy.env}"
if [ -f "$CONF" ]; then set -a; . "$CONF"; set +a; fi
APP_DIR="${DEPLOY_PATH:-/home/evegah/saas-full}"
LOG="${DEPLOY_LOG:-$HOME/evegah-deploy.log}"
STATE="${DEPLOY_STATE:-$HOME/.evegah-deploy.state}"
export PATH="$PATH:/usr/local/bin:/usr/bin:/bin:$HOME/.local/bin"

ts() { date '+%F %T'; }

# Only one deploy at a time
if command -v flock >/dev/null 2>&1; then
  exec 9>"${TMPDIR:-/tmp}/evegah-deploy.lock"
  flock -n 9 || exit 0
fi

cd "$APP_DIR" 2>/dev/null || { echo "$(ts) app folder $APP_DIR not found" >>"$LOG"; exit 1; }

REMOTE_SHA="$(git ls-remote origin refs/heads/main 2>/dev/null | cut -f1)"
if [ -z "$REMOTE_SHA" ]; then
  echo "$(ts) could not reach GitHub" >>"$LOG"; exit 1
fi

DONE_SHA="$(cut -d' ' -f1 "$STATE" 2>/dev/null || true)"
if [ "${FORCE_BUILD:-}" != "1" ] && [ "$REMOTE_SHA" = "$DONE_SHA" ]; then
  exit 0   # already deployed (or already failed) this commit
fi

echo "=== $(ts) deploying ${REMOTE_SHA:0:7}" >>"$LOG"
if DEPLOY_PATH="$APP_DIR" DEPLOY_SHA="$REMOTE_SHA" bash "$APP_DIR/.github/scripts/deploy.sh" >>"$LOG" 2>&1; then
  echo "$REMOTE_SHA ok $(ts)" >"$STATE"
  echo "=== $(ts) live: ${REMOTE_SHA:0:7}" >>"$LOG"
else
  echo "$REMOTE_SHA failed $(ts)" >"$STATE"
  echo "=== $(ts) FAILED: ${REMOTE_SHA:0:7} (will try again when a newer commit lands on main)" >>"$LOG"
  exit 1
fi
