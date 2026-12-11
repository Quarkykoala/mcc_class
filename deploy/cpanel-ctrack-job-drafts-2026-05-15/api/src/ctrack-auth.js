"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderCTrackHandoffPage = exports.authenticateCTrackPost = exports.getCTrackDbConfig = exports.normalizeDbSuffix = void 0;
const promise_1 = __importDefault(require("mysql2/promise"));
const crypto_1 = require("crypto");
const db_1 = require("./db");
const auth_routes_1 = require("./auth-routes");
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
const requireString = (value) => typeof value === 'string' && value.trim().length > 0;
const normalizeDbSuffix = (value) => {
    const trimmed = value.trim();
    if (!/^[A-Za-z0-9_]+$/.test(trimmed)) {
        throw new Error('Invalid company database name.');
    }
    return trimmed;
};
exports.normalizeDbSuffix = normalizeDbSuffix;
const buildLocalUserId = (dbSuffix, userid) => {
    const hash = (0, crypto_1.createHash)('sha1').update(`ctrack:${dbSuffix}:${userid}`).digest('hex');
    return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
};
const getCTrackDbConfig = (database) => ({
    host: process.env.CTRACK_DB_HOST || 'localhost',
    port: Number.parseInt(process.env.CTRACK_DB_PORT || '3306', 10),
    user: process.env.CTRACK_DB_USER || DEFAULT_CTRACK_USER,
    password: process.env.CTRACK_DB_PASSWORD || process.env.CTRACK_DB_PASS || '',
    database,
    charset: 'utf8mb4',
});
exports.getCTrackDbConfig = getCTrackDbConfig;
const parseIdentityList = (value, defaults) => {
    var _a;
    const configured = (_a = value === null || value === void 0 ? void 0 : value.split(',').map((item) => item.trim()).filter(Boolean)) !== null && _a !== void 0 ? _a : [];
    return new Set([...defaults, ...configured].map((item) => item.toLowerCase()));
};
const identityValuesFor = (row) => [
    row.userid,
    row.username,
    row.useremail,
].flatMap((value) => {
    const normalized = value === null || value === void 0 ? void 0 : value.trim().toLowerCase();
    if (!normalized)
        return [];
    return [normalized];
});
const matchesIdentity = (row, identities) => identityValuesFor(row).some((value) => identities.has(value));
const rolesForParentUser = (row) => {
    const roles = new Set(['USER']);
    const adminIdentities = parseIdentityList(process.env.CTRACK_MCC_ADMIN_IDENTITIES, DEFAULT_ADMIN_IDENTITIES);
    const approverIdentities = parseIdentityList(process.env.CTRACK_MCC_APPROVER_IDENTITIES, DEFAULT_APPROVER_IDENTITIES);
    if (matchesIdentity(row, adminIdentities)) {
        roles.add('ADMIN');
        roles.add('APPROVER');
        roles.add('ISSUER');
    }
    else if (matchesIdentity(row, approverIdentities)) {
        roles.add('APPROVER');
    }
    return Array.from(roles);
};
const ensureLocalUser = (row, dbSuffix) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const userId = buildLocalUserId(dbSuffix, row.userid);
    const companyCode = row.companycode || dbSuffix;
    const email = ((_a = row.useremail) === null || _a === void 0 ? void 0 : _a.trim()) || `${row.userid}@${companyCode}.ctrack.local`.toLowerCase();
    const roles = rolesForParentUser(row);
    yield (0, db_1.execute)(`INSERT INTO users (id, email, password_hash)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE email = VALUES(email), updated_at = NOW()`, [userId, email, 'ctrack-parent-auth']);
    yield (0, db_1.execute)('DELETE FROM user_roles WHERE user_id = ?', [userId]);
    for (const role of roles) {
        yield (0, db_1.execute)('INSERT INTO user_roles (user_id, role) VALUES (?, ?) ON DUPLICATE KEY UPDATE role = VALUES(role)', [userId, role]);
    }
    const departments = yield (0, db_1.query)('SELECT id FROM departments WHERE context = ?', ['COMPANY']);
    for (const department of departments) {
        yield (0, db_1.execute)('INSERT INTO user_departments (user_id, department_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE department_id = VALUES(department_id)', [userId, department.id]);
    }
    return {
        user: { id: userId, email },
        roles,
    };
});
const authenticateCTrackPost = (body) => __awaiter(void 0, void 0, void 0, function* () {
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
    const dbSuffix = (0, exports.normalizeDbSuffix)(dbSuffixRaw);
    const database = `trakitso_${dbSuffix}`;
    const conn = yield promise_1.default.createConnection((0, exports.getCTrackDbConfig)(database));
    try {
        const [rows] = yield conn.execute(`SELECT appusers.userid, appusers.username, appusers.userrole, appusers.useremail,
                    appusers.companycode, appusers.databasename, appusers.pypassword,
                    companydetails.companyname
             FROM appusers, companydetails
             WHERE companydetails.activecust = ''
               AND appusers.reg_status != ''
               AND appusers.userid = ?
               AND (appusers.userrole = 'Admin' OR appusers.userrole = 'Office')
               AND appusers.companycode = companydetails.companycode
             LIMIT 1`, [userid]);
        const row = rows[0];
        if (!row || row.pypassword !== postedPasswordHash || !ALLOWED_PARENT_ROLES.has(row.userrole || '')) {
            throw new Error('Invalid CTrack handoff credentials.');
        }
        const session = yield ensureLocalUser(row, dbSuffix);
        return Object.assign(Object.assign({}, session), { access_token: (0, auth_routes_1.signToken)(session.user.id), ctrack: {
                userid: row.userid,
                username: row.username,
                userrole: row.userrole,
                companycode: row.companycode,
                companyname: row.companyname || body.companyname || null,
                databasename: dbSuffix,
            } });
    }
    finally {
        yield conn.end();
    }
});
exports.authenticateCTrackPost = authenticateCTrackPost;
const renderCTrackHandoffPage = (session) => {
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
exports.renderCTrackHandoffPage = renderCTrackHandoffPage;
