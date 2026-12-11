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
exports.acknowledgementsRoutes = void 0;
const express_1 = require("express");
const db_1 = require("../db");
const letter_helpers_1 = require("../letters/letter-helpers");
const letters_1 = require("../validation/letters");
const roles_1 = require("../auth/roles");
const uuid_1 = require("../uuid");
const acknowledgementsRoutes = () => {
    const router = (0, express_1.Router)();
    router.post('/acknowledgements', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a, _b, _c;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            const parsed = letters_1.acknowledgeSchema.safeParse((_b = req.body) !== null && _b !== void 0 ? _b : {});
            if (!parsed.success) {
                return res.status(400).json({ error: ((_c = parsed.error.errors[0]) === null || _c === void 0 ? void 0 : _c.message) || 'Invalid payload' });
            }
            const { letter_id, job_reference, file_url } = parsed.data;
            const source_ip = req.ip || '0.0.0.0';
            const admin = (0, roles_1.isAdmin)(req);
            const letter = yield (0, db_1.queryOne)('SELECT department_id, created_by FROM letters WHERE id = ?', [letter_id]);
            if (!letter)
                return res.status(404).json({ error: 'Letter not found.' });
            if (!(yield (0, letter_helpers_1.canAccessLetter)(userId, admin, letter)))
                return res.status(403).json({ error: 'Not authorized for this letter.' });
            const ackId = (0, uuid_1.uuidv4)();
            yield (0, db_1.execute)('INSERT INTO acknowledgements (id, letter_id, job_reference, file_url, captured_by, source_ip) VALUES (?, ?, ?, ?, ?, ?)', [ackId, letter_id, job_reference !== null && job_reference !== void 0 ? job_reference : null, file_url, userId, source_ip]);
            yield (0, db_1.execute)('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata) VALUES (?, ?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), userId, 'ACKNOWLEDGE', 'LETTER', letter_id, JSON.stringify({ job_reference, file_url, captured_by: userId })]);
            res.json({ message: 'Acknowledgement recorded' });
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.get('/acknowledgements', (_req, res) => __awaiter(void 0, void 0, void 0, function* () {
        try {
            const data = yield (0, db_1.query)('SELECT * FROM acknowledgements ORDER BY captured_at DESC');
            res.json(data);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    return router;
};
exports.acknowledgementsRoutes = acknowledgementsRoutes;
