#!/usr/bin/env bash
# One-time installer for automatic deploys on the production server.
#   cd /home/evegah/saas-full && git pull origin main && bash .github/scripts/install-auto-deploy.sh
# Optional: pass the restart command if it can't be detected, e.g.
#   bash .github/scripts/install-auto-deploy.sh "pm2 reload evegah-frontend && pm2 reload evegah-backend"
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/../.." && pwd -P)"
CONF="${EVEGAH_DEPLOY_CONF:-$HOME/.evegah-deploy.env}"
LOG="${DEPLOY_LOG:-$HOME/evegah-deploy.log}"
RESTART="${1:-}"

say() { printf '\n==> %s\n' "$*"; }

export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
export PATH="$PATH:/usr/local/bin:$HOME/.local/bin"

say "Evegah auto-deploy installer"
echo "App folder: $APP_DIR"
cd "$APP_DIR"
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || { echo "This folder is not a git checkout of the repo." >&2; exit 1; }

# Work out how the apps are restarted (pm2 processes running from this folder)
if [ -z "$RESTART" ] && command -v pm2 >/dev/null 2>&1; then
  NAMES=""
  while IFS="$(printf '\t')" read -r name cwd; do
    case "$cwd" in "$APP_DIR"|"$APP_DIR"/*) NAMES="${NAMES:+$NAMES }$name" ;; esac
  done < <(pm2 jlist 2>/dev/null | node -e '
    let s = ""; process.stdin.on("data", d => s += d).on("end", () => {
      let a = []; try { a = JSON.parse(s || "[]"); } catch (e) {}
      for (const p of a) console.log(p.name + "\t" + ((p.pm2_env && p.pm2_env.pm_cwd) || ""));
    });' || true)
  # pm2 reload takes one app per call, so chain one reload per app
  for n in $NAMES; do RESTART="${RESTART:+$RESTART && }pm2 reload $n --update-env"; done
fi
if [ -z "$RESTART" ]; then
  echo "Could not detect how the app is restarted." >&2
  command -v pm2 >/dev/null 2>&1 && pm2 list || true
  echo "Re-run with the restart command in quotes, e.g.:" >&2
  echo "  bash .github/scripts/install-auto-deploy.sh \"pm2 reload <first-name> && pm2 reload <second-name>\"" >&2
  exit 1
fi
echo "Restart command: $RESTART"

say "Saving settings to $CONF"
{
  printf "DEPLOY_PATH=%q\n" "$APP_DIR"
  printf "DEPLOY_RESTART_CMD=%q\n" "$RESTART"
  printf "RUN_MIGRATIONS=false\n"
  printf "DEPLOY_LOG=%q\n" "$LOG"
} > "$CONF"
chmod 600 "$CONF"

if [ -z "${NO_CRON:-}" ]; then
  say "Scheduling a check every 2 minutes"
  LINE="*/2 * * * * bash '$APP_DIR/.github/scripts/auto-deploy.sh' >/dev/null 2>&1 # evegah-auto-deploy"
  ( crontab -l 2>/dev/null | grep -v 'evegah-auto-deploy' || true; echo "$LINE" ) | crontab -
  crontab -l | grep 'evegah-auto-deploy'
fi

say "First deploy (full build) — this can take a few minutes"
FORCE_BUILD=1 bash "$APP_DIR/.github/scripts/auto-deploy.sh" || true
tail -n 25 "$LOG" 2>/dev/null || true

say "Done. New commits on main will go live within about 2 minutes."
echo "Deploy log: $LOG   ·   Turn off: crontab -e and delete the evegah-auto-deploy line"
