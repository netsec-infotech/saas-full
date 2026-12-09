# Automatic deployment to evegah.cloud

Every push to `main` (including merged pull requests) deploys to the production server:

1. GitHub Actions connects to the server over SSH.
2. [`scripts/deploy.sh`](scripts/deploy.sh) runs there: it fast-forwards the checkout to `main`, reinstalls and rebuilds only the parts that changed (`backend/`, `frontend/`), optionally runs migrations, and restarts the apps.
3. The workflow checks that the site answers with HTTP 200.

The workflow is **off until `DEPLOY_ENABLED` is set to `true`** (step 3 below). You can also run it by hand: **Actions → Deploy to production → Run workflow**.

## One-time setup

### 1. On the server
1. Make sure the app directory (default `/home/evegah/saas-full`) is a git clone of this repo on branch `main`, with no uncommitted changes to tracked files. The deploy stops rather than overwrite server-side edits.
2. Note how the apps are restarted today, e.g. `pm2 list` to see the process names. That command becomes `DEPLOY_RESTART_CMD`.
3. Create an SSH key just for deploys and allow it for the deploy user:
   ```bash
   ssh-keygen -t ed25519 -f ~/evegah_deploy -N "" -C "github-actions-deploy"
   cat ~/evegah_deploy.pub >> ~/.ssh/authorized_keys
   ssh-keyscan -H localhost   # or run from your machine against the server; used for DEPLOY_KNOWN_HOSTS
   ```
   Keep `~/evegah_deploy` (the private key) for step 2, then delete it from the server.

### 2. Repository secrets
GitHub → repo **Settings → Secrets and variables → Actions → Secrets**:

| Secret | Value |
|---|---|
| `DEPLOY_HOST` | Server hostname or IP |
| `DEPLOY_USER` | SSH user that owns the app directory |
| `DEPLOY_SSH_KEY` | Contents of the private key `evegah_deploy` |
| `DEPLOY_KNOWN_HOSTS` | Output of `ssh-keyscan -H <host>` (recommended: pins the server’s host key) |

### 3. Repository variables
Same page → **Variables**:

| Variable | Example | Required |
|---|---|---|
| `DEPLOY_RESTART_CMD` | `pm2 reload evegah-backend evegah-frontend` | yes |
| `DEPLOY_ENABLED` | `true` | yes — turns deploys on |
| `DEPLOY_PATH` | `/home/evegah/saas-full` | no (this is the default) |
| `DEPLOY_PORT` | `22` | no |
| `RUN_MIGRATIONS` | `true` | no — runs `npm run migrate` in `backend/` when it changes |
| `DEPLOY_HEALTHCHECK_URL` | `https://evegah.cloud/` | no |

### 4. Test it
Actions → **Deploy to production** → **Run workflow**. The log shows each step; a failed step stops the deploy before the restart.

## Good to know
- Environment files (`.env`) stay on the server and are never touched.
- Only `backend/` or `frontend/` changes trigger reinstall/rebuild; a docs-only change just restarts.
- Deploys never overlap: a second push waits for the running deploy to finish.
- Optional: add required reviewers to the **production** environment (Settings → Environments) to approve each deploy.
- To pause deploys, set `DEPLOY_ENABLED` to `false`.
