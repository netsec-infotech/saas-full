#!/usr/bin/env bash
# Runs ON the production server: started by auto-deploy.sh (cron) or piped over SSH by .github/workflows/deploy.yml.
# Updates the checkout to the pushed commit, installs, builds and restarts the apps.
set -euo pipefail

APP_DIR="${DEPLOY_PATH:-/home/evegah/saas-full}"
TARGET_SHA="${DEPLOY_SHA:-}"
RESTART_CMD="${DEPLOY_RESTART_CMD:-}"

log() { printf '\n==> %s\n' "$*"; }

if [ -z "$RESTART_CMD" ]; then
  echo "DEPLOY_RESTART_CMD is not set (e.g. 'pm2 reload evegah-backend-saas && pm2 reload evegah-frontend'). Aborting before touching anything." >&2
  exit 1
fi

# Non-interactive SSH sessions often miss nvm/pm2 on PATH
export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
export PATH="$PATH:/usr/local/bin:$HOME/.local/bin"

cd "$APP_DIR"
log "Deploying in $APP_DIR (currently $(git rev-parse --short HEAD))"

# Refuse to overwrite changes made directly on the server
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "The server checkout has uncommitted changes to tracked files. Commit or discard them first:" >&2
  git status --short --untracked-files=no >&2
  exit 1
fi

PREV_SHA="$(git rev-parse HEAD)"
git fetch --prune origin main
git checkout -q main
git merge --ff-only origin/main
if [ -n "$TARGET_SHA" ] && ! git merge-base --is-ancestor "$TARGET_SHA" HEAD; then
  echo "Commit $TARGET_SHA is not on origin/main yet" >&2
  exit 1
fi
NEW_SHA="$(git rev-parse HEAD)"
log "Updated ${PREV_SHA:0:7} -> ${NEW_SHA:0:7}"

changed() { git diff --quiet "$PREV_SHA" "$NEW_SHA" -- "$1" && return 1 || return 0; }

if [ "${FORCE_BUILD:-}" = "1" ] || changed backend || [ ! -d backend/node_modules ]; then
  log "Backend: installing dependencies"
  (cd backend && npm ci --omit=dev --no-audit --no-fund)
  if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
    log "Backend: running migrations"
    (cd backend && npm run migrate)
  fi
else
  log "Backend: no changes"
fi

if [ "${FORCE_BUILD:-}" = "1" ] || changed frontend || [ ! -d frontend/.next ]; then
  log "Frontend: installing dependencies and building"
  (cd frontend && npm ci --no-audit --no-fund && npm run build)
else
  log "Frontend: no changes"
fi

log "Restarting: $RESTART_CMD"
bash -c "$RESTART_CMD"

log "Deployed ${NEW_SHA:0:7}"
