# MCC Letters cPanel Deployment Runbook

This note captures the deployment lessons from the live `ctrak.in/mccletters`
fix. Keep it close to future cPanel deploys so we do not re-debug Passenger,
asset paths, or auth bypass from scratch.

## Current Working Shape

```text
Public URL:      https://ctrak.in/mccletters/
cPanel user:     ctrak
App directory:   /home/ctrak/mccletters-api
Node command:    /opt/cpanel/ea-nodejs16/bin/node app.js
Base path:       /mccletters
```

The app was fixed from the normal `ctrak` cPanel/SSH user for file changes. Root
is useful only for Apache/system service operations; the deployed files live
under `/home/ctrak`.

## 2026-05-15 Fresh Chat Handoff Snapshot

Use this section first when continuing the MCC Letters project in a new chat.

### What Is Done

- The MCC Letters app is deployed at `https://ctrak.in/mccletters/` under the
  cPanel user `ctrak`.
- The API is mounted under `/mccletters/api`, and the health endpoint is mounted
  under `/mccletters/health`.
- The frontend subpath issue was fixed. Built browser requests now target
  `/mccletters/api/...` instead of root `/api/...`.
- A browser end-to-end workflow previously passed on the live deployment:
  create draft, save, route, submit, approve, issue.
- The CTrack parent DB connection details are wired through `.env`, not hard
  coded. Do not paste or commit DB passwords.
- The production protection layer is now enabled:

```text
Server env:     REQUIRE_APP_AUTH=true
Frontend build: VITE_REQUIRE_CTRACK_HANDOFF=true
```

- Direct anonymous API access is correctly blocked. This is the expected live
  result:

```bash
curl -i https://ctrak.in/mccletters/api/auth/me
```

```text
HTTP/1.1 401 Unauthorized
{"error":"Missing Authorization header"}
```

- Directly opening `https://ctrak.in/mccletters/` now shows the intentional
  message:

```text
Open from CTrack Dashboard
MCC Letters requires the signed CTrack dashboard handoff.
```

This is not a failure. It proves the direct-open fallback is closed.

### 2026-05-17 Asset Isolation Correction

Mahesh Sir flagged that MCC deployment had touched the parent CTrack asset
folder:

```text
/home/ctrak/public_html/assets
```

He was right to flag it. That root assets folder belongs to the main CTrack
home/dashboard pages. MCC Letters deploys must never copy or `rsync --delete`
files there.

Correct MCC static destination:

```text
/home/ctrak/public_html/mccletters/
```

Correct MCC asset URLs:

```text
/mccletters/assets/...
```

If a future build emits root `/assets/...`, do not copy files into root
`public_html/assets` as a workaround. Rebuild with the correct Vite/module base
path instead.

### Current Blocker

The CTrack dashboard menu item labeled `MCC Letters Dashboard` exists, but the
click currently lands on the protected direct-open page. That means the parent
CTrack dashboard is still opening the URL like a normal link/window open, or it
is not submitting the hidden POST handoff with valid fields.

We searched the visible `/home/ctrak` files for the parent dashboard source and
only found logs/stat files plus built MCC assets. The actual legacy CTrack menu
source is not in the writable MCC module folder. Do not patch legacy CTrack
dashboard code from this repository.

Mahesh Sir should update or verify only the parent menu click behavior:

```text
Submit hidden form by POST to https://ctrak.in/mccletters/
Include userid, password, companyname, comanydbname
Do not open /mccletters/ as a plain href without POST data
```

### Latest Mahesh Sir Handoff Details

Mahesh Sir confirmed the parent dashboard should post this form:

```html
<form id="mccletterfrm"
      action="https://ctrak.in/mccletters/"
      method="POST"
      target="_blank"
      style="display:none;">
    <input type="hidden" name="userid" value="<?=$mkuser?>">
    <input type="hidden" name="password" value="<?=$_SESSION['userpassd'] ?>">
    <input type="hidden" name="companyname" value="<?=$mcname?>">
    <input type="hidden" name="comanydbname" value="<?=$_SESSION['databasename']?>">
</form>
```

The posted password is already encrypted/hashed and should be compared directly
with `appusers.pypassword`.

Mahesh Sir also gave the job data pattern needed for auto-populate:

```text
Global company list: database mccdata, table companydetails
Company DB pattern:  trakitso_<companydetails.databasename>
Job type:            Import or Export
Import table:        importmcc
Export table:        mccjobno1
Needed values:       importer/exporter, job number, consigner, and template fields
```

### Next Planned Work

Keep the production lock in place while implementing the next feature. Do not
temporarily re-open direct access unless there is a deliberate test window.

Planned implementation:

1. Add authenticated API endpoints to read CTrack job metadata.
2. Add company dropdown sourced from `mccdata.companydetails`.
3. Add job type dropdown with `Import` and `Export`.
4. Add job number lookup.
5. If `Import`, query `importmcc`; if `Export`, query `mccjobno1`.
6. Normalize the returned job into MCC letter draft fields:
   `job_reference`, `title`, `subject`, `to_text`, and template body content.
7. Add a small UI panel in the Letter Workspace to populate the draft from the
   selected job.
8. Rebuild and package a fresh cPanel handoff zip.

Before coding the job lookup, get the real legacy table columns from the server:

```bash
mysql -h localhost -u trakitso_parakh -p trakitso_mccdata -e "
DESCRIBE companydetails;
DESCRIBE importmcc;
DESCRIBE mccjobno1;
"
```

Do not ask Mahesh Sir for more unless the table structure is missing or the
meaning of critical columns is unclear. The goal is to infer as much as possible
from schema and only ask targeted questions.

### Suggested Message To Mahesh Sir Later

Use this only after our job auto-populate work is packaged, unless access
testing becomes urgent:

```text
Mahesh Sir, understood. I have implemented the module side to collect the posted
details as shared.

Currently direct access is correctly blocked. When clicking "MCC Letters
Dashboard" from CTrack, the module still receives it like a normal page open, so
it shows the blocked page.

Please check only the menu click action. It needs to submit the hidden form with
method POST to https://ctrak.in/mccletters/. If it opens by href/window.open
without submitting the form, the module will block it.

The module is ready to receive:
userid
password
companyname
comanydbname
```

## Final Known-Good Tests

Run these after deployment:

```bash
curl -i https://ctrak.in/mccletters/health
curl -i https://ctrak.in/mccletters/api/auth/me
curl -i https://ctrak.in/mccletters/
curl -I https://ctrak.in/mccletters/assets/<current-built-js>.js
curl -I https://ctrak.in/mccletters/assets/<current-built-css>.css
```

Expected:

```text
/mccletters/health       200 JSON from Express
/mccletters/api/auth/me  401 without CTrack token after production lock
/mccletters/             200 HTML
/mccletters/assets/*.js  200 application/javascript
/mccletters/assets/*.css 200 text/css
```

Before the production lock, `/auth/me` returned the temporary module user:

```json
{
  "user": {
    "id": "00000000-0000-0000-0000-000000000001",
    "email": "mcc-module@ctrak.local"
  },
  "roles": ["ADMIN", "APPROVER", "ISSUER"]
}
```

## Auth Bypass Lesson

During early deployment the module sat behind the already password-protected
CTrack environment, so app-level login was temporarily disabled unless
`REQUIRE_APP_AUTH=true` was explicitly set.

Check the deployed env:

```bash
grep REQUIRE_APP_AUTH /home/ctrak/mccletters-api/.env
```

If this prints nothing, auth bypass is active. That is acceptable only for
temporary deployment smoke testing. Production CTrack modules should set:

```text
REQUIRE_APP_AUTH=true
```

Check that the patched auth code exists:

```bash
grep -R "mcc-module@ctrak.local\|REQUIRE_APP_AUTH" \
  /home/ctrak/mccletters-api/api/src/auth-routes.js \
  /home/ctrak/mccletters-api/api/src/auth-middleware.js
```

If that grep prints nothing, the patch did not reach the runtime files. Do not
restart yet. Copy the patched files into:

```text
/home/ctrak/mccletters-api/api/src/auth-routes.js
/home/ctrak/mccletters-api/api/src/auth-middleware.js
```

Production note after Mahesh's review: direct-open bootstrap access must not be
treated as final security. Mahesh explicitly asked that the Letter Module
validate using the User ID and Password posted from CTrack. Keep bootstrap access
only as a temporary deployment/testing fallback, controlled by env, and block it
for production once the parent dashboard handoff is ready.

Final production lock added on 2026-05-14:

```text
Frontend build: VITE_REQUIRE_CTRACK_HANDOFF=true
Server env:     REQUIRE_APP_AUTH=true
```

With that combination, direct `/mccletters/` no longer enters as
`mcc-module@ctrak.local`; it shows an "Open from CTrack Dashboard" message.
Anonymous API calls such as `/mccletters/api/auth/me` should return `401`.

Direct URL production behavior should be:

```text
Open from CTrack dashboard -> POST handoff validates appusers -> session created
Direct /mccletters/ open   -> blocked or "Please open from CTrack dashboard"
```

## Passenger Stale Process Lesson

The biggest trap: `touch tmp/restart.txt` did not reliably restart the active
Node process. Passenger kept serving old in-memory code.

Symptom:

```bash
curl -i https://ctrak.in/mccletters/api/auth/me
```

still returns:

```json
{"error":"Missing Authorization header"}
```

even though the patched files are present.

Fix:

```bash
ps -ef | grep "/opt/cpanel/ea-nodejs16/bin/node app.js" | grep -v grep
kill OLD_NODE_PID
```

Passenger should spawn a fresh Node process automatically. Re-test:

```bash
curl -i https://ctrak.in/mccletters/api/auth/me
```

Only kill the old app process after confirming the patched files are present on
disk.

## Frontend Asset Path Lesson

The deployed HTML referenced assets at root:

```html
<script src="/assets/index-CVt89W8w.js"></script>
<link href="/assets/index-BA0pzjDt.css">
```

That means the browser requests:

```text
https://ctrak.in/assets/index-CVt89W8w.js
https://ctrak.in/assets/index-BA0pzjDt.css
```

The build assets existed in:

```text
/home/ctrak/mccletters-api/web/assets/
/home/ctrak/mccletters-api/public/assets/
```

during early debugging we exposed them from the public web root:

```bash
mkdir -p /home/ctrak/public_html/assets
rsync -av --delete \
  /home/ctrak/mccletters-api/public/assets/ \
  /home/ctrak/public_html/assets/
```

This is why the frontend started working after the API was already fixed, but it
was the wrong long-term fix. It wrote MCC files into the parent CTrack asset
folder and could affect the main CTrack home/dashboard pages.

Current rule: never copy module assets into root `/public_html/assets`. If a
module references `/assets/...`, rebuild it with the correct base path instead.

Later we rebuilt with the proper Vite base path so the HTML referenced:

```html
<script type="module" crossorigin src="/mccletters/assets/index-....js"></script>
<link rel="stylesheet" crossorigin href="/mccletters/assets/index-....css">
```

For future modules, do not use the root `/assets` workaround. Build with
`base: "/<appname>/"` and serve assets only from:

```text
/home/ctrak/public_html/<appname>/assets
```

For MCC Letters specifically, use:

```text
/home/ctrak/public_html/mccletters/assets
```

## Frontend API Base Path Lesson

After the handoff deploy, the browser page loaded but the UI still failed. The
backend was healthy:

```bash
curl -i https://ctrak.in/mccletters/health
curl -i https://ctrak.in/mccletters/api/letters
```

but browser automation showed the built frontend calling root API URLs:

```text
GET  https://ctrak.in/api/letters?context=COMPANY&page=1&limit=50 500
GET  https://ctrak.in/api/tags?context=COMPANY                   500
GET  https://ctrak.in/api/approvers                              500
POST https://ctrak.in/api/letters                                500
```

Root cause: local `apps/web/.env` had `VITE_API_URL=/api`, which was baked into
the production build. Under a subpath deployment, that must become
`/mccletters/api`.

Fix used in the web API helpers:

```ts
const configuredApiBase = import.meta.env.VITE_API_URL;

const browserApiBase = () => {
  if (typeof window === 'undefined') return 'http://localhost:3000/api';

  const basePath = import.meta.env.BASE_URL || '/';
  if (configuredApiBase === '/api' && basePath !== '/') {
    return `${basePath.replace(/\/$/, '')}/api`;
  }

  return configuredApiBase || `${window.location.origin}/api`;
};
```

After uploading the rebuilt frontend bundle, browser requests correctly changed
to:

```text
GET  https://ctrak.in/mccletters/api/letters?... 200
GET  https://ctrak.in/mccletters/api/tags        200
GET  https://ctrak.in/mccletters/api/approvers   200
POST https://ctrak.in/mccletters/api/letters     201
```

This issue is easy to miss because `curl` checks pass while the browser UI still
fails.

## Deployment Checklist

1. Upload/extract the deployment or patch under:

```text
/home/ctrak/mccletters-api
```

2. Confirm patched API files are in the actual runtime path:

```bash
grep -R "mcc-module@ctrak.local\|REQUIRE_APP_AUTH" \
  /home/ctrak/mccletters-api/api/src/auth-routes.js \
  /home/ctrak/mccletters-api/api/src/auth-middleware.js
```

3. Install frontend assets under the MCC subfolder only:

```bash
mkdir -p /home/ctrak/public_html/mccletters
rsync -av --delete \
  /home/ctrak/mccletters-api/public/ \
  /home/ctrak/public_html/mccletters/
```

Do not sync MCC files to `/home/ctrak/public_html/assets`.

4. Fix ownership:

```bash
chown -R ctrak:ctrak \
  /home/ctrak/mccletters-api/api/src \
  /home/ctrak/mccletters-api/web \
  /home/ctrak/mccletters-api/public \
  /home/ctrak/public_html/mccletters
```

5. Restart the real running Node process if Passenger serves stale code:

```bash
ps -ef | grep "/opt/cpanel/ea-nodejs16/bin/node app.js" | grep -v grep
kill OLD_NODE_PID
```

6. Verify API and frontend:

```bash
curl -i https://ctrak.in/mccletters/health
curl -i https://ctrak.in/mccletters/api/auth/me
curl -i https://ctrak.in/mccletters/
curl -I https://ctrak.in/mccletters/assets/<current-built-js>.js
curl -I https://ctrak.in/mccletters/assets/<current-built-css>.css
```

7. Verify real browser network calls after frontend deploy:

```text
Expected: https://ctrak.in/mccletters/api/...
Wrong:    https://ctrak.in/api/...
```

## Errors And Debugging Evidence

### Apache 500 With ErrorDocument Failure

Early symptom:

```text
HTTP/1.1 500 Internal Server Error
Additionally, a 500 Internal Server Error error was encountered while trying to
use an ErrorDocument to handle the request.
```

This showed up for dynamic URLs such as:

```text
https://ctrak.in/mccletters/health
https://ctrak.in/mccletters/api/auth/me
```

The useful server log line was:

```text
AH00124: Request exceeded the limit of 10 internal redirects due to probable
configuration error.
```

What it meant: Apache/Passenger routing was looping before the API response could
be returned.

What helped: stop treating every 500 as an app-code error. Check whether the
request reaches Express by looking for `X-Powered-By: Express` and by comparing
local Node vs public Apache responses.

### Static File Shadowing The API

At one point `/mccletters/api/auth/me` behaved like a static path, not a dynamic
API route. We proved that by creating a temporary static file under the public
tree and seeing:

```text
STATIC API PATH TEST
```

What it meant: Apache static serving was winning for `/mccletters/*`, so dynamic
API child routes were not reliably reaching the Node app.

What worked: route dynamic paths through the local Node app and keep static
frontend serving separate:

```apache
ProxyPass /mccletters/api http://127.0.0.1:3100/mccletters/api
ProxyPassReverse /mccletters/api http://127.0.0.1:3100/mccletters/api

ProxyPass /mccletters/health http://127.0.0.1:3100/mccletters/health
ProxyPassReverse /mccletters/health http://127.0.0.1:3100/mccletters/health
```

### cPanel File Manager Extraction Permissions

When extracting uploaded zip files in cPanel/File Manager, the extracted
directory sometimes lacked usable permissions. Symptom:

```text
find: '/tmp/cpanel-workflow-fix-2026-05-11/api/src/routes': Permission denied
Error: Cannot find module '/tmp/.../api/src/routes/letters.js'
```

Fix:

```bash
chmod -R u+rwX /tmp/<extracted-patch-dir>
```

Then re-run syntax checks and deploy.

### Broken Patch Rollback Discipline

One full route-file patch caused `503 Service Unavailable`. We recovered because
the deploy script had backed up live files first:

```bash
cp tmp/workflow-fix-backup-YYYYMMDD-HHMMSS/letters.js api/src/routes/letters.js
cp tmp/workflow-fix-backup-YYYYMMDD-HHMMSS/approvals.js api/src/routes/approvals.js
touch tmp/restart.txt
pkill -u "$USER" -f "/opt/cpanel/ea-nodejs16/bin/node app.js" 2>/dev/null || true
```

Lesson: for cPanel production patches, backup first, syntax-check with the same
Node binary, then restart and curl. Prefer surgical patches over replacing large
compiled route files when the server is already live.

### Successful Browser End-To-End Evidence

After the frontend API base-path fix, browser automation completed:

```text
create blank letter
save edited fields
assign bootstrap approver
route
submit
approve
issue
```

Final test letter:

```text
Title:         Browser E2E Live After API Fix
Job reference: BROWSER-FIX-20260511
Status:        ISSUED
Letter number: 10003
```

This proved the live browser UI, API proxy, database writes, approval lifecycle,
and issuance sequence all worked from `https://ctrak.in/mccletters/`.

## CTrack Parent Database And Handoff Notes

Mahesh confirmed the real CTrack users are in the company database:

```text
Database pattern: trakitso_<databasename>
For MCC:          trakitso_mccdata
User table:       appusers
Company table:    companydetails
Password field:   appusers.pypassword
Posted password:  already encrypted/hash, compare directly
Hash method:      SHA256
```

Useful fields:

```text
appusers.userid
appusers.username
appusers.userrole
appusers.useremail
appusers.companycode
appusers.databasename
appusers.pypassword
appusers.section
appusers.reg_status
```

CTrack dashboard POST shape:

```html
<form id="mccletterfrm"
      action="https://ctrak.in/mccletters/"
      method="POST"
      target="_blank"
      style="display:none;">
    <input type="hidden" name="userid" value="<?=$mkuser?>">
    <input type="hidden" name="password" value="<?=$_SESSION['userpassd'] ?>">
    <input type="hidden" name="companyname" value="<?=$mcname?>">
    <input type="hidden" name="comanydbname" value="<?=$_SESSION['databasename']?>">
</form>
```

Accept both `comanydbname` and `companydbname` in Node code.

Parent DB connection was verified with:

```bash
mysql -h localhost -u trakitso_parakh -p trakitso_mccdata \
  -e "SELECT COUNT(*) AS appusers_count FROM appusers;"
```

Result at time of verification:

```text
appusers_count = 469
```

Do not paste or commit the DB password. Store it only in `.env`.

Known-good API checks after this step:

```bash
curl -i http://127.0.0.1:3100/mccletters/health
curl -i https://ctrak.in/mccletters/health
curl -i https://ctrak.in/mccletters/api/auth/me
```

Expected before auth bypass:

```text
/health       200 OK from Express
/api/auth/me  401 Missing Authorization header
```

That `401` was progress because it proved Apache was no longer returning a 500
and the request was reaching Express.

### Systemd vs Passenger Confusion

We briefly tried managing the app through:

```text
/etc/systemd/system/mccletters-api.service
```

with:

```text
PORT=3100
ExecStart=/opt/cpanel/ea-nodejs16/bin/node app.js
```

The service was useful while testing local proxy behavior on port `3100`, but
the final lesson is more general: always identify the process actually serving
traffic before restarting anything.

Check the live Node process:

```bash
ps -ef | grep "/opt/cpanel/ea-nodejs16/bin/node app.js" | grep -v grep
ss -ltnp | grep ':3100' || true
```

If `systemctl restart mccletters-api` requires root or does not affect the live
Passenger process, do not assume the deployed code has restarted.

### Auth Bypass Patch Present But Not Running

The confusing symptom was:

```bash
curl -i https://ctrak.in/mccletters/api/auth/me
```

still returned:

```json
{"error":"Missing Authorization header"}
```

even after files were uploaded.

Debug path that worked:

```bash
grep -R "mcc-module@ctrak.local\|REQUIRE_APP_AUTH" \
  /home/ctrak/mccletters-api/api/src/auth-routes.js \
  /home/ctrak/mccletters-api/api/src/auth-middleware.js
```

If grep printed nothing, the patch had not landed in the live runtime files.
Extract the zip to `/tmp`, verify there, then copy into the app:

```bash
rm -rf /tmp/mccletters-no-login-patch
mkdir -p /tmp/mccletters-no-login-patch
unzip -o /home/ctrak/mccletters-api/mccletters-no-login-patch.zip \
  -d /tmp/mccletters-no-login-patch

grep -R "mcc-module@ctrak.local\|REQUIRE_APP_AUTH" /tmp/mccletters-no-login-patch

cp -f /tmp/mccletters-no-login-patch/api/src/auth-routes.js \
  /home/ctrak/mccletters-api/api/src/auth-routes.js
cp -f /tmp/mccletters-no-login-patch/api/src/auth-middleware.js \
  /home/ctrak/mccletters-api/api/src/auth-middleware.js
```

If grep did show the patched live files but curl still returned `401`, the stale
Node process was the problem. Killing the old PID forced Passenger to spawn the
patched code.

### Frontend Loaded HTML But Failed Assets

The frontend HTML eventually returned `200 OK`, but it referenced:

```html
<script type="module" crossorigin src="/assets/index-CVt89W8w.js"></script>
<link rel="stylesheet" crossorigin href="/assets/index-BA0pzjDt.css">
```

That made the browser request:

```text
https://ctrak.in/assets/index-CVt89W8w.js
https://ctrak.in/assets/index-BA0pzjDt.css
```

not:

```text
https://ctrak.in/mccletters/assets/...
```

What worked as an emergency workaround:

```bash
mkdir -p /home/ctrak/public_html/assets
rsync -av --delete \
  /home/ctrak/mccletters-api/public/assets/ \
  /home/ctrak/public_html/assets/
```

Do not repeat this. Mahesh Sir later flagged that changing root
`/home/ctrak/public_html/assets` can affect the CTrack homepage. The corrected
target is:

```bash
mkdir -p /home/ctrak/public_html/mccletters
rsync -av --delete \
  /home/ctrak/mccletters-api/public/ \
  /home/ctrak/public_html/mccletters/
```

Verification:

```bash
curl -I https://ctrak.in/assets/index-CVt89W8w.js
curl -I https://ctrak.in/assets/index-BA0pzjDt.css
```

Expected:

```text
HTTP/1.1 200 OK
Content-Type: application/javascript

HTTP/1.1 200 OK
Content-Type: text/css
```

## Do Not Re-Open These Rabbitholes First

- Do not assume missing root access is the main blocker. File deployment was
  possible as `ctrak`.
- Do not keep changing Apache config before checking whether the active Node
  process is stale.
- Do not trust `touch tmp/restart.txt` as proof that Passenger loaded new code.
- Do not restart repeatedly while `grep` still shows old files.
- Do not treat `mcc-module@ctrak.local` as a production user. It was a temporary
  bootstrap path only.
- Do not expose MCC assets through `/home/ctrak/public_html/assets`. That root
  folder belongs to the parent CTrack app and can affect the homepage/dashboard.
  Rebuild MCC with `/mccletters/assets/...` and sync only to
  `/home/ctrak/public_html/mccletters/`.

## Future Improvement, Not Required While Live

The deployment packaging has now been corrected to emit and serve assets under
`/mccletters/assets/...`. Keep this shape. Do not return to the root `/assets`
workaround, even if it seems faster during debugging.
