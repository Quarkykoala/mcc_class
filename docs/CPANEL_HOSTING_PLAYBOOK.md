# cPanel Hosting Playbook

Use this before preparing any new app for this cPanel server. The goal is to
avoid the Passenger, Apache routing, auth, and asset-path problems we hit while
deploying MCC Letters.

## Default Deployment Shape

Prefer this boring, predictable layout:

```text
Public route:    https://ctrak.in/<appname>/
cPanel user:     ctrak
App directory:   /home/ctrak/<appname>-api
Static files:    /home/ctrak/public_html/<appname>/
API process:     local Node on 127.0.0.1:<port>
Dynamic routes:  proxied by Apache from /<appname>/api and /<appname>/health
```

Do not start by relying on Passenger to magically serve both static files and
dynamic subpaths for a subdirectory app. Use Apache static serving for frontend
assets and proxy only the API paths to Node.

## Build Requirements

For a frontend hosted under a subpath, build it with the final public base path:

```text
Vite base: /<appname>/
API URL:   /<appname>/api
```

For Vite:

```ts
export default defineConfig({
  base: "/<appname>/",
  // ...
});
```

If `index.html` references `/assets/...`, the browser will request root assets:

```text
https://ctrak.in/assets/...
```

Do not fix that by copying module files into
`/home/ctrak/public_html/assets`. That folder belongs to the parent CTrack
site/homepage and may contain shared CSS/JS that keeps the main dashboard
working.

If a module build references root `/assets/...`, treat the build as wrong.
Rebuild with a module base path and serve assets from:

```text
/home/ctrak/public_html/<appname>/assets
```

For new apps, require `/appname/assets/...` from the beginning.

Also make the frontend API helper aware of the mounted base path. We hit a
subtle failure where the HTML and JS loaded from `/mccletters/`, but the browser
still called root API URLs:

```text
https://ctrak.in/api/letters
https://ctrak.in/api/approvers
```

Those returned Apache errors while direct curl to `/mccletters/api/...` worked.
For Vite apps, if local development uses `VITE_API_URL=/api`, production code
must translate that to `/<appname>/api` when `import.meta.env.BASE_URL` is a
subpath:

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

export const API_BASE = browserApiBase();
```

Do not rely on "page loaded" as proof the app works. Open the browser network
tab or use browser automation and verify API requests go to:

```text
https://ctrak.in/<appname>/api/...
```

not:

```text
https://ctrak.in/api/...
```

## Server Layout

Recommended deployed structure:

```text
/home/ctrak/<appname>-api/
  app.js
  package.json
  package-lock.json
  .env
  api/
  public/
  web/

/home/ctrak/public_html/<appname>/
  index.html
  assets/
```

Never sync module build output to:

```text
/home/ctrak/public_html/assets
```

That root assets directory is shared by the existing CTrack home/dashboard
pages. A module deploy can add or replace files only under its own folder, for
example `/home/ctrak/public_html/mccletters/`.

Use `public/` or `web/` as build output staging, then sync to public web root:

```bash
mkdir -p /home/ctrak/public_html/<appname>
rsync -av --delete \
  /home/ctrak/<appname>-api/public/ \
  /home/ctrak/public_html/<appname>/
```

Do not run `rsync --delete` into any parent-owned folder such as
`/home/ctrak/public_html/assets`. `--delete` is safe only when the destination is
owned exclusively by the module being deployed.

## Apache Proxy Pattern

Use a local backend port per app, for example `3100`, `3101`, `3102`.

Apache include shape:

```apache
ProxyPass /<appname>/api http://127.0.0.1:<port>/<appname>/api
ProxyPassReverse /<appname>/api http://127.0.0.1:<port>/<appname>/api

ProxyPass /<appname>/health http://127.0.0.1:<port>/<appname>/health
ProxyPassReverse /<appname>/health http://127.0.0.1:<port>/<appname>/health

<Directory "/home/ctrak/public_html/<appname>">
    Allow from all
    Options -MultiViews -Indexes +FollowSymLinks
    Require all granted
</Directory>
```

Avoid complex rewrite rules unless absolutely required.

## Process Management

Before assuming a restart worked, identify the actual serving process:

```bash
ps -ef | grep "/opt/cpanel/ea-nodejs16/bin/node app.js" | grep -v grep
ss -ltnp | grep ':<port>' || true
```

Passenger can keep serving stale in-memory code even after:

```bash
touch tmp/restart.txt
```

If patched files are present but behavior is old, kill the old Node PID:

```bash
kill OLD_NODE_PID
```

Passenger should respawn the app with the latest files.

## Verification Checklist

Run these before opening the browser:

```bash
curl -i http://127.0.0.1:<port>/<appname>/health
curl -i https://ctrak.in/<appname>/health
curl -i https://ctrak.in/<appname>/api/auth/me
curl -i https://ctrak.in/<appname>/
curl -I https://ctrak.in/<appname>/assets/<built-js-file>.js
curl -I https://ctrak.in/<appname>/assets/<built-css-file>.css
```

Expected:

```text
Local health:     200 from Express
Public health:    200 from Express
Auth/session:     expected app-specific result, not Apache 500
HTML:             200
JS/CSS:           200 with correct content type
```

If API returns Apache HTML instead of JSON, Apache routing is wrong.

If API returns JSON error such as `Missing Authorization header`, the request is
reaching Express. That is progress; debug app auth next.

If frontend is blank, inspect `index.html` asset paths and test the JS/CSS URLs
directly with `curl -I`.

After the browser opens, verify the frontend API base from real browser
requests. A successful backend curl does not prove the built frontend is calling
the mounted API path.

## Known Error Meanings

### Apache 500 With ErrorDocument Failure

```text
Additionally, a 500 Internal Server Error error was encountered while trying to
use an ErrorDocument to handle the request.
```

Likely Apache routing/config issue, not React.

### AH00124 Internal Redirect Recursion

```text
AH00124: Request exceeded the limit of 10 internal redirects
```

Likely Apache/Passenger/rewrite recursion. Stop changing app code until routing
is proven.

### Express JSON 401

```json
{"error":"Missing Authorization header"}
```

Apache is reaching Express. Debug auth config or stale Node process.

### Frontend HTML Works, JS/CSS 404 or 500

Likely Vite base path or static asset exposure problem.

### Frontend Loads But UI Save/List Fails

Likely the built JavaScript is calling the wrong API base. In MCC Letters the
browser showed:

```text
GET  https://ctrak.in/api/letters?... 500
POST https://ctrak.in/api/letters     500
```

while these worked:

```text
curl -i https://ctrak.in/mccletters/api/letters
curl -i https://ctrak.in/mccletters/health
```

Fix the frontend API helper or production env so calls go to
`/<appname>/api`.

### Direct Module URL Opens Without Parent App

This may be useful only during early deployment. For CTrack modules in
production, direct access should be blocked or show a message such as:

```text
Please open this module from the CTrack dashboard.
```

Real access should come from the parent CTrack POST handoff and should validate
the posted user credentials against the parent database.

## Debugging Order

Use this sequence:

1. Confirm deployed files are in the runtime path.
2. Confirm local Node responds on `127.0.0.1:<port>`.
3. Confirm Apache proxy returns Express headers for `/health`.
4. Confirm API/session endpoint returns JSON, not Apache HTML.
5. Confirm HTML asset paths match the public route.
6. Confirm JS/CSS URLs return `200`.
7. Confirm browser network requests call `/<appname>/api`, not root `/api`.
8. Only then debug browser/UI behavior.

## CTrack Parent App Integration Pattern

For modules launched from the CTrack dashboard, use a parent POST handoff rather
than independent module login.

The parent dashboard should post:

```text
userid
password
companyname
comanydbname
```

The field name from Mahesh's example is `comanydbname` (typo included). New
modules should accept both `comanydbname` and `companydbname` defensively.

Example parent form:

```html
<form id="modulefrm"
      action="https://ctrak.in/<appname>/"
      method="POST"
      target="_blank"
      style="display:none;">
    <input type="hidden" name="userid" value="<?=$mkuser?>">
    <input type="hidden" name="password" value="<?=$_SESSION['userpassd'] ?>">
    <input type="hidden" name="companyname" value="<?=$mcname?>">
    <input type="hidden" name="comanydbname" value="<?=$_SESSION['databasename']?>">
</form>
```

Validate the posted user against the CTrack company database, not against a
separate module-only user table.

Mahesh's database rules:

```text
Database name: trakitso_<databasename>
User table:    appusers
Company table: companydetails
Password:      posted hash compared directly to appusers.pypassword
Hash method:   SHA256
```

Important fields:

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

companydetails.companycode
companydetails.companyname
companydetails.databasename
companydetails.activecust
companydetails.importemail
companydetails.exportemail
companydetails.accountemail
```

Use environment variables for credentials; do not hard-code or commit them:

```text
CTRACK_DB_HOST=localhost
CTRACK_DB_USER=<provided-by-Mahesh>
CTRACK_DB_PASSWORD=<set-in-.env-only>
```

Validation query shape:

```sql
SELECT appusers.userid, appusers.username, appusers.userrole, appusers.useremail,
       appusers.companycode, appusers.databasename, appusers.pypassword,
       companydetails.companyname
FROM appusers, companydetails
WHERE companydetails.activecust = ''
  AND appusers.reg_status != ''
  AND appusers.userid = ?
  AND (appusers.userrole = 'Admin' OR appusers.userrole = 'Office')
  AND appusers.companycode = companydetails.companycode
LIMIT 1;
```

If building another Tej/CTrack module, start by copying the handoff pattern from:

```text
apps/api/src/ctrack-auth.ts
```

and then remove any temporary direct-open/bootstrap fallback before production.

For production CTrack handoff modules, use both layers:

```text
Frontend build: VITE_REQUIRE_CTRACK_HANDOFF=true
Server env:     REQUIRE_APP_AUTH=true
```

The first prevents the browser from creating a fake direct-open session; the
second makes the API reject anonymous requests unless the parent CTrack POST
created a JWT-backed module session.

If the module is protected and the dashboard menu opens a blocked page, do not
weaken the module first. The usual issue is that the parent dashboard is opening
the module as a plain link/window instead of submitting the hidden POST form. Ask
the legacy CTrack maintainer to fix the menu click to submit the POST handoff.

For job-level CTrack integrations, Mahesh Sir's current pattern is:

```text
Global company list: database mccdata, table companydetails
Selected company DB: trakitso_<companydetails.databasename>
Job type dropdown:   Import or Export
Import job table:    importmcc
Export job table:    mccjobno1
```

Before implementing auto-populate for a new module, inspect the live legacy
columns instead of guessing:

```bash
mysql -h localhost -u <ctrack-db-user> -p trakitso_mccdata -e "
DESCRIBE companydetails;
DESCRIBE importmcc;
DESCRIBE mccjobno1;
"
```

## Do Not Repeat These Mistakes

- Do not assume cPanel File Manager extraction overwrote live files; verify with
  `grep` or `ls -l`.
- Do not restart old code repeatedly; verify the patched files first.
- Do not trust `touch tmp/restart.txt` as proof that Passenger reloaded.
- Do not chase browser UI errors while `/health` or JS/CSS URLs are failing.
- Do not mix root-level `/assets` and subpath `/appname/assets` without checking
  the generated `index.html`.
- Do not copy or `rsync --delete` module JS/CSS into
  `/home/ctrak/public_html/assets`. That can delete or replace the parent
  CTrack homepage/dashboard assets. Rebuild the module with the correct subpath
  instead.
- Do not treat every Apache 500 as an application exception.
- Do not assume a directly opened module is acceptable for production CTrack use.
  Mahesh explicitly expects user ID/password validation from the parent CTrack
  POST.
- Do not assume backend curl success means the browser is using the right API
  path. Verify browser network requests after every frontend deploy.

## MCC Letters Incident Reference

For the exact MCC Letters debugging trail and final commands, see:

```text
docs/CPANEL_PASSENGER_HANDOFF_MAHESH.md
```
