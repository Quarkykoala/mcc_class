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
Object.defineProperty(exports, "__esModule", { value: true });
exports.authMiddleware = void 0;
const auth_routes_1 = require("./auth-routes");
const db_1 = require("./db");
const isLocalDevRequest = (req) => {
    if (process.env.NODE_ENV === 'test')
        return false;
    const host = req.hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1';
};
const DEMO_USER_ID = '00000000-0000-0000-0000-000000000001';
const DEMO_ROLES = ['ADMIN', 'APPROVER', 'ISSUER'];
const isAppAuthDisabled = () => process.env.REQUIRE_APP_AUTH !== 'true';
const attachTrustedModuleUser = (req) => __awaiter(void 0, void 0, void 0, function* () {
    if (yield attachFirstAvailableUser(req)) {
        return;
    }
    req.user = {
        id: DEMO_USER_ID,
        roles: DEMO_ROLES
    };
});
const attachFirstAvailableUser = (req) => __awaiter(void 0, void 0, void 0, function* () {
    const users = yield (0, db_1.query)('SELECT id FROM users ORDER BY id ASC LIMIT 1');
    if (users.length === 0) {
        return false;
    }
    const fallbackUser = users[0];
    if (!fallbackUser.id) {
        return false;
    }
    const roles = yield (0, db_1.query)('SELECT role FROM user_roles WHERE user_id = ?', [fallbackUser.id]);
    req.user = {
        id: fallbackUser.id,
        roles: roles.map((row) => row.role)
    };
    return true;
});
const authMiddleware = () => (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    const authHeader = req.headers.authorization;
    if (isAppAuthDisabled() && !authHeader) {
        yield attachTrustedModuleUser(req);
        return next();
    }
    if (process.env.DEMO_MODE === 'true' && !authHeader) {
        if (yield attachFirstAvailableUser(req)) {
            return next();
        }
        req.user = {
            id: '00000000-0000-0000-0000-000000000001',
            roles: ['ADMIN', 'APPROVER', 'ISSUER']
        };
        return next();
    }
    if (!authHeader) {
        if (isLocalDevRequest(req) && (yield attachFirstAvailableUser(req))) {
            return next();
        }
        return res.status(401).json({ error: 'Missing Authorization header' });
    }
    try {
        const token = authHeader.replace('Bearer ', '');
        const payload = (0, auth_routes_1.verifyToken)(token);
        const userId = payload.sub;
        // Verify user exists
        const users = yield (0, db_1.query)('SELECT id FROM users WHERE id = ?', [userId]);
        if (users.length === 0) {
            if (process.env.DEMO_MODE === 'true' && userId === DEMO_USER_ID) {
                req.user = {
                    id: DEMO_USER_ID,
                    roles: DEMO_ROLES
                };
                return next();
            }
            return res.status(401).json({ error: 'User not found' });
        }
        // Fetch roles
        const roles = yield (0, db_1.query)('SELECT role FROM user_roles WHERE user_id = ?', [userId]);
        req.user = {
            id: userId,
            roles: roles.map((r) => r.role)
        };
        next();
    }
    catch (err) {
        if (process.env.DEMO_MODE === 'true' && (yield attachFirstAvailableUser(req))) {
            return next();
        }
        if (isLocalDevRequest(req) && (yield attachFirstAvailableUser(req))) {
            return next();
        }
        console.error('Auth verification failed:', err);
        return res.status(401).json({ error: 'Invalid or expired token' });
    }
});
exports.authMiddleware = authMiddleware;
