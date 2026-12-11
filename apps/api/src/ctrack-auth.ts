import mysql from 'mysql2/promise';
import { createHash } from 'crypto';
import { execute, query } from './db';
import { signToken } from './auth-routes';

type CTrackPostBody = {
    userid?: string;
    password?: string;
    companyname?: string;
    comanydbname?: string;
    companydbname?: string;
};

type CTrackUserRow = {
    userid: string;
    username: string | null;
    userrole: string | null;
    useremail: string | null;
    companycode: string | null;
    companyname: string | null;
    databasename: string | null;
    pypassword: string | null;
};

const DEFAULT_CTRACK_USER = 'trakitso_parakh';
const ALLOWED_PARENT_ROLES = new Set(['Admin', 'Office']);
const DEFAULT_ADMIN_IDENTITIES = ['tej', 'tejcontractor', 'tej contractor', 'tej@mcc-india.com'];
const DEFAULT_APPROVER_IDENTITIES = [
    'arshad',
    'arshad hasan khan',
    'khan',
    'khan@mcc-india.com',
    'rajni',
    'rajni nair',
    'rajni.nair@mcc-india.com',
    'jayesh',
    'jayesh vichare',
    'jayesh.vichare@mcc-india.com',
];

const requireString = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

export const normalizeDbSuffix = (value: string) => {
    const trimmed = value.trim();
    if (!/^[A-Za-z0-9_]+$/.test(trimmed)) {
        throw new Error('Invalid company database name.');
    }
    return trimmed;
};

const buildLocalUserId = (dbSuffix: string, userid: string) => {
    const hash = createHash('sha1').update(`ctrack:${dbSuffix}:${userid}`).digest('hex');
    return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
};

export const getCTrackDbConfig = (database: string) => ({
    host: process.env.CTRACK_DB_HOST || 'localhost',
    port: Number.parseInt(process.env.CTRACK_DB_PORT || '3306', 10),
    user: process.env.CTRACK_DB_USER || DEFAULT_CTRACK_USER,
    password: process.env.CTRACK_DB_PASSWORD || process.env.CTRACK_DB_PASS || '',
    database,
    charset: 'utf8mb4',
});

const parseIdentityList = (value: string | undefined, defaults: string[]) => {
    const configured = value?.split(',').map((item) => item.trim()).filter(Boolean) ?? [];
    return new Set([...defaults, ...configured].map((item) => item.toLowerCase()));
};

const identityValuesFor = (row: CTrackUserRow) => [
    row.userid,
    row.username,
    row.useremail,
].flatMap((value) => {
    const normalized = value?.trim().toLowerCase();
    if (!normalized) return [];
    return [normalized];
});

const matchesIdentity = (row: CTrackUserRow, identities: Set<string>) =>
    identityValuesFor(row).some((value) => identities.has(value));

const rolesForParentUser = (row: CTrackUserRow) => {
    const roles = new Set(['USER']);
    const adminIdentities = parseIdentityList(process.env.CTRACK_MCC_ADMIN_IDENTITIES, DEFAULT_ADMIN_IDENTITIES);
    const approverIdentities = parseIdentityList(process.env.CTRACK_MCC_APPROVER_IDENTITIES, DEFAULT_APPROVER_IDENTITIES);

    if (matchesIdentity(row, adminIdentities)) {
        roles.add('ADMIN');
        roles.add('APPROVER');
        roles.add('ISSUER');
    } else if (matchesIdentity(row, approverIdentities)) {
        roles.add('APPROVER');
    }

    return Array.from(roles);
};

const ensureLocalUser = async (row: CTrackUserRow, dbSuffix: string) => {
    const userId = buildLocalUserId(dbSuffix, row.userid);
    const companyCode = row.companycode || dbSuffix;
    const email = row.useremail?.trim() || `${row.userid}@${companyCode}.ctrack.local`.toLowerCase();
    const roles = rolesForParentUser(row);

    await execute(
        `INSERT INTO users (id, email, password_hash)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE email = VALUES(email), updated_at = NOW()`,
        [userId, email, 'ctrack-parent-auth']
    );

    await execute('DELETE FROM user_roles WHERE user_id = ?', [userId]);
    for (const role of roles) {
        await execute(
            'INSERT INTO user_roles (user_id, role) VALUES (?, ?) ON DUPLICATE KEY UPDATE role = VALUES(role)',
            [userId, role]
        );
    }

    const departments = await query<{ id: string }>('SELECT id FROM departments WHERE context = ?', ['COMPANY']);
    for (const department of departments) {
        await execute(
            'INSERT INTO user_departments (user_id, department_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE department_id = VALUES(department_id)',
            [userId, department.id]
        );
    }

    return {
        user: { id: userId, email },
        roles,
    };
};

export const authenticateCTrackPost = async (body: CTrackPostBody) => {
    const postedUserId = body.userid;
    const postedPassword = body.password;
    if (!requireString(postedUserId) || !requireString(postedPassword)) {
        throw new Error('Missing CTrack user credentials.');
    }

    const dbSuffixRaw = body.comanydbname || body.companydbname;
    if (!requireString(dbSuffixRaw)) {
        throw new Error('Missing CTrack company database name.');
    }

    const userid = postedUserId.trim();
    const postedPasswordHash = postedPassword.trim();
    const dbSuffix = normalizeDbSuffix(dbSuffixRaw);
    const database = `trakitso_${dbSuffix}`;

    const conn = await mysql.createConnection(getCTrackDbConfig(database));
    try {
        const [rows] = await conn.execute<(CTrackUserRow & mysql.RowDataPacket)[]>(
            `SELECT appusers.userid, appusers.username, appusers.userrole, appusers.useremail,
                    appusers.companycode, appusers.databasename, appusers.pypassword,
                    companydetails.companyname
             FROM appusers, companydetails
             WHERE companydetails.activecust = ''
               AND appusers.reg_status != ''
               AND appusers.userid = ?
               AND (appusers.userrole = 'Admin' OR appusers.userrole = 'Office')
               AND appusers.companycode = companydetails.companycode
             LIMIT 1`,
            [userid]
        );

        const row = rows[0];
        if (!row || row.pypassword !== postedPasswordHash || !ALLOWED_PARENT_ROLES.has(row.userrole || '')) {
            throw new Error('Invalid CTrack handoff credentials.');
        }

        const session = await ensureLocalUser(row, dbSuffix);
        return {
            ...session,
            access_token: signToken(session.user.id),
            ctrack: {
                userid: row.userid,
                username: row.username,
                userrole: row.userrole,
                companycode: row.companycode,
                companyname: row.companyname || body.companyname || null,
                databasename: dbSuffix,
            },
        };
    } finally {
        await conn.end();
    }
};

export const renderCTrackHandoffPage = (session: Awaited<ReturnType<typeof authenticateCTrackPost>>) => {
    const payload = JSON.stringify({
        user: session.user,
        access_token: session.access_token,
        roles: session.roles,
    }).replace(/</g, '\\u003c');

    return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>MCC Letters</title>
</head>
<body>
  <p>Opening MCC Letters...</p>
  <script>
    localStorage.setItem('mcc_auth_token', ${JSON.stringify(payload)});
    window.location.replace('/mccletters/');
  </script>
</body>
</html>`;
};
