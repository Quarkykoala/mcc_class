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
exports.approvalsRoutes = void 0;
const express_1 = require("express");
const letters_1 = require("../repositories/letters");
const db_1 = require("../db");
const roles_1 = require("../auth/roles");
const approvalsRoutes = () => {
    const router = (0, express_1.Router)();
    router.get('/approvers', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a;
        try {
            const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
            const data = yield (0, db_1.query)(`SELECT ur.user_id, ur.role, u.email
                 FROM user_roles ur
                 LEFT JOIN users u ON u.id = ur.user_id
                 WHERE ur.role IN ('APPROVER', 'ADMIN')`);
            const grouped = new Map();
            const labels = new Map();
            for (const row of data) {
                if (!row.user_id || !row.role)
                    continue;
                const roles = (_a = grouped.get(row.user_id)) !== null && _a !== void 0 ? _a : new Set();
                roles.add(row.role);
                grouped.set(row.user_id, roles);
                labels.set(row.user_id, row.email || row.user_id);
            }
            let approvers = Array.from(grouped.entries())
                .map(([id, roles]) => ({ id, label: labels.get(id) || id, roles: Array.from(roles).sort() }))
                .sort((a, b) => a.label.localeCompare(b.label));
            if (search) {
                approvers = approvers.filter((item) => item.id.toLowerCase().includes(search) || item.label.toLowerCase().includes(search));
            }
            res.json(approvers);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.get('/approvals/pending', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            const context = typeof req.query.context === 'string' ? req.query.context : null;
            const pending = yield (0, letters_1.listPendingApprovals)(userId, (0, roles_1.isAdmin)(req), context);
            res.json(pending);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    return router;
};
exports.approvalsRoutes = approvalsRoutes;
