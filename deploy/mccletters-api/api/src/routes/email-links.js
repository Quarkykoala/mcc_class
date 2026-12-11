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
exports.emailLinksRoutes = void 0;
const express_1 = require("express");
const db_1 = require("../db");
const letter_helpers_1 = require("../letters/letter-helpers");
const letters_1 = require("../validation/letters");
const roles_1 = require("../auth/roles");
const uuid_1 = require("../uuid");
const emailLinksRoutes = () => {
    const router = (0, express_1.Router)();
    router.get('/email-links', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a;
        try {
            const { letter_id, job_reference } = req.query;
            const admin = (0, roles_1.isAdmin)(req);
            const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || '';
            if (!admin) {
                if (!letter_id)
                    return res.status(400).json({ error: 'letter_id is required for non-admin users.' });
                const letter = yield (0, db_1.queryOne)('SELECT department_id, created_by FROM letters WHERE id = ?', [String(letter_id)]);
                if (!letter)
                    return res.status(404).json({ error: 'Letter not found.' });
                if (!(yield (0, letter_helpers_1.canAccessLetter)(userId, admin, letter)))
                    return res.status(403).json({ error: 'Not authorized for this letter.' });
            }
            const conditions = [];
            const params = [];
            if (letter_id) {
                conditions.push('letter_id = ?');
                params.push(String(letter_id));
            }
            if (job_reference) {
                conditions.push('job_reference = ?');
                params.push(String(job_reference));
            }
            const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
            const data = yield (0, db_1.query)(`SELECT * FROM email_links ${where} ORDER BY created_at DESC`, params);
            res.json(data);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.post('/email-links', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a, _b, _c;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            const parsed = letters_1.emailLinkSchema.safeParse((_b = req.body) !== null && _b !== void 0 ? _b : {});
            if (!parsed.success) {
                return res.status(400).json({ error: ((_c = parsed.error.errors[0]) === null || _c === void 0 ? void 0 : _c.message) || 'Invalid payload' });
            }
            const { letter_id, job_reference, sender, subject, body_excerpt, received_at } = parsed.data;
            const source_ip = req.ip || '0.0.0.0';
            if (!letter_id && !job_reference) {
                return res.status(400).json({ error: 'letter_id or job_reference is required.' });
            }
            const admin = (0, roles_1.isAdmin)(req);
            if (!admin) {
                if (!letter_id)
                    return res.status(400).json({ error: 'letter_id is required for non-admin users.' });
                const letter = yield (0, db_1.queryOne)('SELECT department_id, created_by FROM letters WHERE id = ?', [letter_id]);
                if (!letter)
                    return res.status(404).json({ error: 'Letter not found.' });
                if (!(yield (0, letter_helpers_1.canAccessLetter)(userId, admin, letter)))
                    return res.status(403).json({ error: 'Not authorized for this letter.' });
            }
            const newId = (0, uuid_1.uuidv4)();
            yield (0, db_1.execute)('INSERT INTO email_links (id, letter_id, job_reference, sender, subject, body_excerpt, received_at, classified_by, source_ip) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [newId, letter_id !== null && letter_id !== void 0 ? letter_id : null, job_reference !== null && job_reference !== void 0 ? job_reference : null, sender !== null && sender !== void 0 ? sender : null, subject !== null && subject !== void 0 ? subject : null, body_excerpt !== null && body_excerpt !== void 0 ? body_excerpt : null, received_at !== null && received_at !== void 0 ? received_at : null, userId, source_ip]);
            const created = yield (0, db_1.queryOne)('SELECT * FROM email_links WHERE id = ?', [newId]);
            yield (0, db_1.execute)('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata, source_ip) VALUES (?, ?, ?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), userId, 'EMAIL_LINK', 'LETTER', letter_id || (created === null || created === void 0 ? void 0 : created.letter_id), JSON.stringify({ job_reference, sender, subject }), source_ip]);
            res.status(201).json(created);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    return router;
};
exports.emailLinksRoutes = emailLinksRoutes;
