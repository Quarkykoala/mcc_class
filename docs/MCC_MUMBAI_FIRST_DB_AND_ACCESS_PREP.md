# MCC Letters: Mumbai-First DB and Access Prep

Use this before continuing the cPanel deployment. The goal is to minimize time spent rediscovering the same facts.

## Current State

- Live URL: `https://ctrak.in/mccletters/`
- Frontend loads and auth bypass works.
- API health works.
- `ctrak_mcc_letters` schema exists with 24 tables.
- Master data is empty:
  - `users`: 0
  - `user_roles`: 0
  - `departments`: 0
  - `user_departments`: 0
  - `tags`: 0
  - `letters`: 0
- Workflow blocker:
  - Creating a letter fails with `department_id is required (no default department found).`

## Parent CTrack Findings

- Parent-looking data config found at:
  - `/home/ctrak/public_html/ctrak/login/allconfig.php`
- That config connects to:
  - DB: `ctrak_testdata`
- This DB appears to contain import/export job data, not login/user master data.
- Useful job tables:
  - `importmcc`: import jobs
  - `mccjobno1`: export jobs
- Empty or unusable as user master:
  - `chat_vpb_users`: 0 rows
  - `client_branches`: 0 rows
  - `client_branchesnn`: 0 rows
  - `clients`: 0 rows
  - `clientmaster`: 0 rows

## Company Details Clues

From `companydetails.csv`:

- Company: `MCC-INDIA`
- City: `Mumbai`
- Owner/admin: `Tej Contractor`
- Admin email: `tej@mcc-india.com`
- Import email group includes:
  - `rajni.nair@mcc-india.com`
  - `accounts@mcc-india.com`
  - `khan@mcc-india.com`
- Export email group includes:
  - `jayesh.vichare@mcc-india.com`
  - `exp.cs@mcc-india.com`
- Accounts email group includes:
  - `rajni.nair@mcc-india.com`
  - `accounts@mcc-india.com`

Operational clue:

- Old export table `mccjobno1.approvedby` heavily references `jayesh vichare`.
- Tej also appears in approval/upload data.

## Proposed Mumbai-First Departments

Seed these first:

- `Mumbai Import`
- `Mumbai Export`
- `Mumbai Finance`
- `Mumbai Admin`

## Temporary Bootstrap User

Until real CTrack login identity is available, use the existing auth-disabled trusted module user:

- ID: `00000000-0000-0000-0000-000000000001`
- Email: `mcc-module@ctrak.local`
- Roles:
  - `ADMIN`
  - `APPROVER`
  - `ISSUER`

This is only for testing inside the parent password-protected CTrack environment.

## Confirmed Mumbai Approval Access

The MCC Letters module should not inherit broad CTrack admin rights. A valid
CTrack user can draft letters, but approval/issue access is restricted:

- Tej Contractor: full control (`ADMIN`, `APPROVER`, `ISSUER`)
- Khan: import approver
- Rajni Nair: finance approver
- Jayesh Vichare: export approver
- Everyone else: draft-only access after CTrack handoff

The CTrack handoff code recognizes these people by `userid`, `username`, or
`useremail`. If the production `appusers` values differ, configure:

- `CTRACK_MCC_ADMIN_IDENTITIES`
- `CTRACK_MCC_APPROVER_IDENTITIES`

Both variables accept comma-separated values.

## Questions For Mahesh / Tej

Ask these before final access control:

1. Where is the real CTrack login/user database?
2. Which table stores users and their login identifier?
3. Is the identifier email, username, employee code, or numeric ID?
4. How can the Node module know the logged-in CTrack user?
   - PHP session?
   - cookie?
   - Apache header?
   - JWT/token?
   - database session table?
5. Confirm exact production `appusers.userid` values for:
   - Tej Contractor
   - Khan
   - Rajni Nair
   - Jayesh Vichare

## Tomorrow's Fast Path

1. Seed minimum Mumbai master data.
2. Confirm:
   - `/api/departments` returns departments.
   - `/api/auth/me` returns trusted module user.
3. Test frontend:
   - `Blank Letter`
   - `Use Template`
   - `Save Draft`
   - `Submit`
   - `Approve`
   - `Reject`
   - `Issue`
4. If parent user identity is still unknown, keep real per-user approvals pending and document as an integration dependency.

## Safe Verification Commands

```bash
mysql -h localhost -u ctrak_parakh -p ctrak_mcc_letters -e "SELECT COUNT(*) users_count FROM users; SELECT COUNT(*) departments_count FROM departments; SELECT COUNT(*) roles_count FROM user_roles; SELECT COUNT(*) user_departments_count FROM user_departments;"
curl -s https://ctrak.in/mccletters/api/departments
curl -s https://ctrak.in/mccletters/api/auth/me
curl -s https://ctrak.in/mccletters/api/letters
```
