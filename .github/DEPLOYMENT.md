# Automatic deployment to evegah.cloud

There are two ways to deploy every change on `main` automatically. **Use option A** unless you specifically want GitHub to start the deploy.

| | A. Server checks GitHub (recommended) | B. GitHub pushes to the server |
|---|---|---|
| Setup | One command on the server | SSH key + 4 secrets/variables in GitHub |
| Needs a repo admin | No | Yes |
| Time to go live after a merge | Up to ~2 minutes + build | Build time |

## A. The server checks GitHub (recommended)

A small script on the server ([`scripts/auto-deploy.sh`](scripts/auto-deploy.sh)) runs every 2 minutes. If `main` on GitHub has a commit that isn't live yet, it runs [`scripts/deploy.sh`](scripts/deploy.sh): fast-forward the checkout, reinstall/rebuild only what changed (`backend/`, `frontend/`), and restart the apps. Nothing is stored in GitHub, and the server only ever *reads* from the repo.

### Install (once, about 5 minutes)

Log into the server's terminal. On Hostinger: **hPanel → VPS → your server → Browser terminal** (no extra software needed). Then paste:

```bash
cd /home/evegah/saas-full          # the folder the site runs from; change if it lives elsewhere
git pull origin main
bash .github/scripts/install-auto-deploy.sh
```

The installer:
1. Finds the running apps in `pm2` and saves how to restart them in `~/.evegah-deploy.env`.
2. Adds one line to the server's scheduled tasks (`crontab`) to check GitHub every 2 minutes.
3. Runs a full first deploy right away and prints the result.

If it says it **could not detect how the app is restarted**, it shows the `pm2` process list. Run it again with the names from that list:

```bash
bash .github/scripts/install-auto-deploy.sh "pm2 reload <frontend-name> && pm2 reload <backend-name>"
```

Run the installer as the same user that normally runs the site (usually the one you're logged in as).

### Day to day
- **Merge a PR into `main`** → it's live within a few minutes. Nothing else to do.
- **See what happened:** `tail -n 50 ~/evegah-deploy.log` (each deploy ends with `live: <commit>` or `FAILED: <commit>`).
- **A failed deploy** (e.g. the build breaks) is logged once and not retried; the site keeps running the last good version. The next commit on `main` triggers a new attempt.
- **Edits made directly on the server** to tracked files stop the deploy (it never overwrites them). Commit them through GitHub or discard them.
- **Database migrations are off** by default. To run them on deploy, set `RUN_MIGRATIONS=true` in `~/.evegah-deploy.env`.
- **Turn it off:** `crontab -e` and delete the line ending in `# evegah-auto-deploy`.

## B. GitHub pushes to the server (alternative)

Every push to `main` (including merged pull requests) deploys to the production server:

1. GitHub Actions connects to the server over SSH.
2. [`scripts/deploy.sh`](scripts/deploy.sh) runs there: it fast-forwards the checkout to `main`, reinstalls and rebuilds only the parts that changed (`backend/`, `frontend/`), optionally runs migrations, and restarts the apps.
3. The workflow checks that the site answers with HTTP 200.

The workflow is **off until `DEPLOY_ENABLED` is set to `true`** (step 3 below). You can also run it by hand: **Actions → Deploy to production → Run workflow**. Don't enable this as well as option A.

### One-time setup

#### 1. On the server
1. Make sure the app directory (default `/home/evegah/saas-full`) is a git clone of this repo on branch `main`, with no uncommitted changes to tracked files. The deploy stops rather than overwrite server-side edits.
2. Note how the apps are restarted today, e.g. `pm2 list` to see the process names. That command becomes `DEPLOY_RESTART_CMD`.
3. Create an SSH key just for deploys and allow it for the deploy user:
   ```bash
   ssh-keygen -t ed25519 -f ~/evegah_deploy -N "" -C "github-actions-deploy"
   cat ~/evegah_deploy.pub >> ~/.ssh/authorized_keys
   ssh-keyscan -H localhost   # or run from your machine against the server; used for DEPLOY_KNOWN_HOSTS
   ```
   Keep `~/evegah_deploy` (the private key) for step 2, then delete it from the server.

#### 2. Repository secrets
GitHub → repo **Settings → Secrets and variables → Actions → Secrets**:

| Secret | Value |
|---|---|
| `DEPLOY_HOST` | Server hostname or IP |
| `DEPLOY_USER` | SSH user that owns the app directory |
| `DEPLOY_SSH_KEY` | Contents of the private key `evegah_deploy` |
| `DEPLOY_KNOWN_HOSTS` | Output of `ssh-keyscan -H <host>` (recommended: pins the server’s host key) |

#### 3. Repository variables
Same page → **Variables**:

| Variable | Example | Required |
|---|---|---|
| `DEPLOY_RESTART_CMD` | `pm2 reload evegah-backend-saas && pm2 reload evegah-frontend` | yes |
| `DEPLOY_ENABLED` | `true` | yes — turns deploys on |
| `DEPLOY_PATH` | `/home/evegah/saas-full` | no (this is the default) |
| `DEPLOY_PORT` | `22` | no |
| `RUN_MIGRATIONS` | `true` | no — runs `npm run migrate` in `backend/` when it changes |
| `DEPLOY_HEALTHCHECK_URL` | `https://evegah.cloud/` | no |

#### 4. Test it
Actions → **Deploy to production** → **Run workflow**. The log shows each step; a failed step stops the deploy before the restart.

### Good to know
- Environment files (`.env`) stay on the server and are never touched.
- Only `backend/` or `frontend/` changes trigger reinstall/rebuild; a docs-only change just restarts.
- Deploys never overlap: a second push waits for the running deploy to finish.
- Optional: add required reviewers to the **production** environment (Settings → Environments) to approve each deploy.
- To pause deploys, set `DEPLOY_ENABLED` to `false`.
