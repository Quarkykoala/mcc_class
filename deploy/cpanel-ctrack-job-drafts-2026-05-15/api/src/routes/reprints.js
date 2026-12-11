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
exports.reprintsRoutes = void 0;
const express_1 = require("express");
const db_1 = require("../db");
const letters_1 = require("../validation/letters");
const roles_1 = require("../auth/roles");
const uuid_1 = require("../uuid");
const letter_helpers_1 = require("../letters/letter-helpers");
const reprintsRoutes = () => {
    const router = (0, express_1.Router)();
    router.post('/letters/:id/reprint-request', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a, _b, _c;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            const parsed = letters_1.reprintSchema.safeParse((_b = req.body) !== null && _b !== void 0 ? _b : {});
            if (!parsed.success) {
                return res.status(400).json({ error: ((_c = parsed.error.errors[0]) === null || _c === void 0 ? void 0 : _c.message) || 'Invalid payload' });
            }
            const { id } = req.params;
            const { reason } = parsed.data;
            const letter = yield (0, db_1.queryOne)('SELECT department_id, created_by FROM letters WHERE id = ?', [id]);
            if (!letter)
                return res.status(404).json({ error: 'Letter not found.' });
            if (!(yield (0, letter_helpers_1.canAccessLetter)(userId, (0, roles_1.isAdmin)(req), letter))) {
                return res.status(403).json({ error: 'Not authorized for this letter.' });
            }
            const issuance = yield (0, db_1.queryOne)(`SELECT i.id FROM issuances i INNER JOIN letter_versions lv ON i.letter_version_id = lv.id
                 WHERE lv.letter_id = ? ORDER BY i.issued_at DESC LIMIT 1`, [id]);
            if (!issuance)
                return res.status(404).json({ error: 'No issuance found.' });
            yield (0, db_1.execute)('INSERT INTO print_requests (id, issuance_id, requester_id, reason, status) VALUES (?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), issuance.id, userId, reason, 'PENDING']);
            yield (0, db_1.execute)('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata) VALUES (?, ?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), userId, 'REPRINT_REQUEST', 'ISSUANCE', issuance.id, JSON.stringify({ requester_id: userId, reason })]);
            res.json({ message: 'Reprint request submitted.' });
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.get('/reprints/requests', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            if (!(0, roles_1.isAdmin)(req)) {
                return res.status(403).json({ error: 'Admin role required.' });
            }
            const data = yield (0, db_1.query)('SELECT * FROM print_requests ORDER BY created_at DESC');
            res.json(data);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.post('/reprints/:id/approve', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            if (!(0, roles_1.isAdmin)(req) && !(0, roles_1.isApprover)(req))
                return res.status(403).json({ error: 'Admin role required.' });
            const { id } = req.params;
            const printReq = yield (0, db_1.queryOne)('SELECT issuance_id FROM print_requests WHERE id = ?', [id]);
            if (!printReq)
                return res.status(404).json({ error: 'Print request not found.' });
            yield (0, db_1.execute)('UPDATE print_requests SET status = ?, reviewed_by = ?, reviewed_at = NOW() WHERE id = ?', ['APPROVED', userId, id]);
            yield (0, db_1.execute)('UPDATE issuances SET max_prints = max_prints + 1 WHERE id = ?', [printReq.issuance_id]);
            res.json({ message: 'Reprint approved.' });
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    return router;
};
exports.reprintsRoutes = reprintsRoutes;
