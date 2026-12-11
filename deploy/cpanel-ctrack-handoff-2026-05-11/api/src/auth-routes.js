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
exports.signToken = signToken;
exports.verifyToken = verifyToken;
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const db_1 = require("./db");
const uuid_1 = require("./uuid");
const router = (0, express_1.Router)();
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
if (process.env.NODE_ENV === 'production' && process.env.DEMO_MODE !== 'true' && !process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is required in production.');
}
const JWT_EXPIRES_IN = (process.env.JWT_EXPIRES_IN || '7d');
const DEMO_USER_ID = '00000000-0000-0000-0000-000000000001';
const DEMO_EMAIL = 'admin@mcc.local';
const TRUSTED_MODULE_EMAIL = 'mcc-module@ctrak.local';
const TRUSTED_MODULE_ROLES = ['ADMIN', 'APPROVER', 'ISSUER'];
const isAppAuthDisabled = () => process.env.REQUIRE_APP_AUTH !== 'true';
function signToken(userId) {
    return jsonwebtoken_1.default.sign({ sub: userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}
function verifyToken(token) {
    return jsonwebtoken_1.default.verify(token, JWT_SECRET);
}
function getFirstAvailableUser() {
    return __awaiter(this, void 0, void 0, function* () {
        const user = yield (0, db_1.queryOne)('SELECT id, email FROM users ORDER BY created_at ASC LIMIT 1');
        if (!user) {
            return null;
        }
        const roles = yield (0, db_1.query)('SELECT role FROM user_roles WHERE user_id = ?', [user.id]);
        return {
            user,
            roles: roles.map((row) => row.role)
        };
    });
}
function getTrustedModuleUser() {
    return __awaiter(this, void 0, void 0, function* () {
        const fallback = yield getFirstAvailableUser();
        if (fallback) {
            return fallback;
        }
        return {
            user: { id: DEMO_USER_ID, email: TRUSTED_MODULE_EMAIL },
            roles: TRUSTED_MODULE_ROLES
        };
    });
}
const registerHandler = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    if (process.env.ALLOW_REGISTRATION !== 'true') {
        return res.status(403).json({ error: 'Registration is disabled.' });
    }
    const { email, password } = req.body;
    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
    }
    if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    try {
        const existing = yield (0, db_1.queryOne)('SELECT id FROM users WHERE email = ?', [email]);
        if (existing) {
            return res.status(409).json({ error: 'Email already registered.' });
        }
        const id = (0, uuid_1.uuidv4)();
        const passwordHash = yield bcryptjs_1.default.hash(password, 10);
        yield (0, db_1.execute)('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)', [id, email, passwordHash]);
        const token = signToken(id);
        res.status(201).json({
            user: { id, email },
            access_token: token,
        });
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Registration failed';
        res.status(500).json({ error: message });
    }
});
const loginHandler = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { email, password } = req.body;
    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
    }
    try {
        let user = null;
        try {
            user = yield (0, db_1.queryOne)('SELECT id, email, password_hash FROM users WHERE email = ?', [email]);
        }
        catch (dbErr) {
            if (process.env.DEMO_MODE === 'true') {
                console.log('🏗️ DB connection failed, using demo mode fallback for login');
            }
            else {
                throw dbErr;
            }
        }
        if (!user && process.env.DEMO_MODE === 'true' && email === DEMO_EMAIL) {
            user = {
                id: DEMO_USER_ID,
                email: DEMO_EMAIL,
                password_hash: yield bcryptjs_1.default.hash('admin123', 10)
            };
        }
        if (!user) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }
        const valid = yield bcryptjs_1.default.compare(password, user.password_hash);
        if (!valid) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }
        const token = signToken(user.id);
        let roles = [];
        try {
            roles = yield (0, db_1.query)('SELECT role FROM user_roles WHERE user_id = ?', [user.id]);
        }
        catch (rolesErr) {
            if (process.env.DEMO_MODE === 'true') {
                console.log('🏗️ DB roles query failed, using demo fallback roles');
                roles = [{ role: 'ADMIN' }, { role: 'APPROVER' }, { role: 'ISSUER' }];
            }
            else {
                throw rolesErr;
            }
        }
        if (roles.length === 0 && process.env.DEMO_MODE === 'true') {
            roles = [{ role: 'ADMIN' }, { role: 'APPROVER' }, { role: 'ISSUER' }];
        }
        res.json({
            user: { id: user.id, email: user.email },
            access_token: token,
            roles: roles.map((r) => r.role),
        });
    }
    catch (err) {
        console.error('❌ Login error:', err);
        const message = err instanceof Error ? err.message : 'Login failed';
        res.status(500).json({ error: message });
    }
});
const meHandler = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
        if (isAppAuthDisabled()) {
            return res.json(yield getTrustedModuleUser());
        }
        if (process.env.DEMO_MODE === 'true') {
            const fallback = yield getFirstAvailableUser();
            if (fallback) {
                return res.json(fallback);
            }
        }
        return res.status(401).json({ error: 'Missing Authorization header' });
    }
    try {
        const token = authHeader.replace('Bearer ', '');
        const payload = verifyToken(token);
        const user = yield (0, db_1.queryOne)('SELECT id, email FROM users WHERE id = ?', [payload.sub]);
        if (!user) {
            if (process.env.DEMO_MODE === 'true') {
                if (payload.sub === DEMO_USER_ID) {
                    return res.json({
                        user: { id: DEMO_USER_ID, email: DEMO_EMAIL },
                        roles: ['ADMIN', 'APPROVER', 'ISSUER'],
                    });
                }
                const fallback = yield getFirstAvailableUser();
                if (fallback) {
                    return res.json(fallback);
                }
            }
            return res.status(401).json({ error: 'User not found' });
        }
        const roles = yield (0, db_1.query)('SELECT role FROM user_roles WHERE user_id = ?', [user.id]);
        res.json({
            user: { id: user.id, email: user.email },
            roles: roles.map((r) => r.role),
        });
    }
    catch (err) {
        if (process.env.DEMO_MODE === 'true') {
            const fallback = yield getFirstAvailableUser();
            if (fallback) {
                return res.json(fallback);
            }
        }
        return res.status(401).json({ error: 'Invalid or expired token' });
    }
});
router.post('/auth/register', registerHandler);
router.post('/register', registerHandler);
router.post('/auth/login', loginHandler);
router.post('/login', loginHandler);
router.get('/auth/me', meHandler);
router.get('/me', meHandler);
exports.default = router;
