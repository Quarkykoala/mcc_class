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
exports.tagsAdminRoutes = void 0;
const express_1 = require("express");
const db_1 = require("../db");
const letter_helpers_1 = require("../letters/letter-helpers");
const roles_1 = require("../auth/roles");
const master_lists_1 = require("../repositories/master-lists");
const uuid_1 = require("../uuid");
const tagsAdminRoutes = () => {
    const router = (0, express_1.Router)();
    router.post('/tag-default-approvers', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            if (!(0, roles_1.isAdmin)(req))
                return res.status(403).json({ error: 'Admin role required.' });
            const tagId = typeof req.body.tag_id === 'string' ? req.body.tag_id : '';
            const approverIds = (0, letter_helpers_1.normalizeUuidList)(req.body.approver_ids);
            if (!tagId)
                return res.status(400).json({ error: 'tag_id is required.' });
            yield (0, db_1.execute)('DELETE FROM tag_default_approvers WHERE tag_id = ?', [tagId]);
            for (const approverId of approverIds) {
                yield (0, db_1.execute)('INSERT INTO tag_default_approvers (id, tag_id, approver_id) VALUES (?, ?, ?)', [(0, uuid_1.uuidv4)(), tagId, approverId]);
            }
            yield (0, db_1.execute)('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata) VALUES (?, ?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), userId, 'TAG_DEFAULT_APPROVER_SET', 'TAG', tagId, JSON.stringify({ approver_count: approverIds.length, updated_by: userId })]);
            res.json({ message: 'Default approvers updated.', count: approverIds.length });
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.post('/tags', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            const { name, context } = req.body;
            if (!name)
                return res.status(400).json({ error: 'Name is required' });
            const existing = yield (0, db_1.queryOne)('SELECT * FROM tags WHERE name = ? AND context = ?', [name, context]);
            if (existing)
                return res.json(existing);
            const newId = (0, uuid_1.uuidv4)();
            yield (0, db_1.execute)('INSERT INTO tags (id, name, context) VALUES (?, ?, ?)', [newId, name, context]);
            const created = yield (0, db_1.queryOne)('SELECT * FROM tags WHERE id = ?', [newId]);
            (0, master_lists_1.clearMasterListCache)();
            res.json(created);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    return router;
};
exports.tagsAdminRoutes = tagsAdminRoutes;
