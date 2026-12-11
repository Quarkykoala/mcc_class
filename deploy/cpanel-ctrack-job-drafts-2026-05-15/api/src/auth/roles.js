"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isIssuer = exports.isApprover = exports.isAdmin = exports.hasRole = void 0;
const hasRole = (req, role) => {
    var _a, _b;
    return (_b = (_a = req.user) === null || _a === void 0 ? void 0 : _a.roles.includes(role)) !== null && _b !== void 0 ? _b : false;
};
exports.hasRole = hasRole;
const isAdmin = (req) => (0, exports.hasRole)(req, 'ADMIN');
exports.isAdmin = isAdmin;
const isApprover = (req) => (0, exports.hasRole)(req, 'APPROVER');
exports.isApprover = isApprover;
const isIssuer = (req) => (0, exports.hasRole)(req, 'ISSUER');
exports.isIssuer = isIssuer;
