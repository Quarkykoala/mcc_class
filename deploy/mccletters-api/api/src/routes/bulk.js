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
exports.bulkRoutes = void 0;
const express_1 = require("express");
const db_1 = require("../db");
const roles_1 = require("../auth/roles");
const uuid_1 = require("../uuid");
const bulkRoutes = () => {
    const router = (0, express_1.Router)();
    router.post('/letters/bulk', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            const { action, letter_ids } = req.body;
            if (!letter_ids || !Array.isArray(letter_ids) || letter_ids.length === 0) {
                return res.status(400).json({ error: 'letter_ids array is required' });
            }
            if (!['approve', 'delete', 'submit'].includes(action)) {
                return res.status(400).json({ error: 'Invalid action. Use: approve, delete, or submit' });
            }
            const admin = (0, roles_1.isAdmin)(req);
            const canApproveRole = (0, roles_1.isApprover)(req) || admin;
            const results = [];
            const errors = [];
            for (const letterId of letter_ids) {
                try {
                    if (action === 'delete') {
                        const letter = yield (0, db_1.queryOne)('SELECT created_by, status FROM letters WHERE id = ?', [letterId]);
                        if (!letter) {
                            errors.push(`Letter ${letterId}: Not found`);
                            continue;
                        }
                        if (!admin && letter.created_by !== userId) {
                            errors.push(`Letter ${letterId}: Not authorized`);
                            continue;
                        }
                        if (letter.status !== 'DRAFT') {
                            errors.push(`Letter ${letterId}: Only DRAFT letters can be deleted`);
                            continue;
                        }
                        yield (0, db_1.execute)('DELETE FROM letter_tags WHERE letter_id = ?', [letterId]);
                        yield (0, db_1.execute)('DELETE FROM letter_approver_assignments WHERE letter_id = ?', [letterId]);
                        yield (0, db_1.execute)('DELETE FROM letter_versions WHERE letter_id = ?', [letterId]);
                        yield (0, db_1.execute)('DELETE FROM letters WHERE id = ?', [letterId]);
                        results.push({ id: letterId, status: 'deleted' });
                    }
                    else if (action === 'approve') {
                        if (!canApproveRole) {
                            errors.push(`Letter ${letterId}: Not authorized to approve`);
                            continue;
                        }
                        const letter = yield (0, db_1.queryOne)('SELECT status FROM letters WHERE id = ?', [letterId]);
                        if (!letter || letter.status !== 'SUBMITTED') {
                            errors.push(`Letter ${letterId}: Must be SUBMITTED to approve`);
                            continue;
                        }
                        yield (0, db_1.execute)('UPDATE letter_approver_assignments SET decision = ?, decided_at = NOW() WHERE letter_id = ? AND approver_id = ?', ['APPROVED', letterId, userId]);
                        yield (0, db_1.execute)('INSERT INTO approvals (id, letter_id, approver_id) VALUES (?, ?, ?)', [(0, uuid_1.uuidv4)(), letterId, userId]);
                        const assignments = yield (0, db_1.query)('SELECT decision FROM letter_approver_assignments WHERE letter_id = ?', [letterId]);
                        const allApproved = assignments.every((a) => a.decision === 'APPROVED');
                        if (allApproved)
                            yield (0, db_1.execute)('UPDATE letters SET status = ? WHERE id = ?', ['APPROVED', letterId]);
                        results.push({ id: letterId, status: 'approved' });
                    }
                    else if (action === 'submit') {
                        const letter = yield (0, db_1.queryOne)('SELECT status, created_by FROM letters WHERE id = ?', [letterId]);
                        if (!letter) {
                            errors.push(`Letter ${letterId}: Not found`);
                            continue;
                        }
                        if (!admin && letter.created_by !== userId) {
                            errors.push(`Letter ${letterId}: Not authorized`);
                            continue;
                        }
                        if (letter.status !== 'DRAFT') {
                            errors.push(`Letter ${letterId}: Must be DRAFT to submit`);
                            continue;
                        }
                        yield (0, db_1.execute)('UPDATE letters SET status = ? WHERE id = ?', ['SUBMITTED', letterId]);
                        results.push({ id: letterId, status: 'submitted' });
                    }
                }
                catch (err) {
                    errors.push(`Letter ${letterId}: ${err.message}`);
                }
            }
            res.json({ results, errors, success: results.length, failed: errors.length });
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    return router;
};
exports.bulkRoutes = bulkRoutes;
