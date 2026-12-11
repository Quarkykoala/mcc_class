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
exports.attachmentsRoutes = void 0;
const express_1 = require("express");
const db_1 = require("../db");
const roles_1 = require("../auth/roles");
const letter_helpers_1 = require("../letters/letter-helpers");
const uuid_1 = require("../uuid");
const attachmentsRoutes = () => {
    const router = (0, express_1.Router)();
    router.get('/attachments/library', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a;
        try {
            const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || '';
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            const admin = (0, roles_1.isAdmin)(req);
            const rows = yield (0, db_1.query)(`SELECT la.id, la.letter_id, la.file_name, la.file_path, la.file_size, la.mime_type, la.uploaded_by, la.created_at,
                        l.title as letter_title, l.department_id, l.created_by
                 FROM letter_attachments la
                 LEFT JOIN letters l ON l.id = la.letter_id
                 ORDER BY la.created_at DESC`);
            const visibleRows = [];
            for (const row of rows) {
                if (!row.letter_id) {
                    if (admin || row.uploaded_by === userId)
                        visibleRows.push(row);
                    continue;
                }
                if (yield (0, letter_helpers_1.canAccessLetter)(userId, admin, row))
                    visibleRows.push(row);
            }
            res.json(visibleRows);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.get('/letters/:id/attachments', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a;
        try {
            const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || '';
            const { id } = req.params;
            const letter = yield (0, db_1.queryOne)('SELECT department_id, created_by FROM letters WHERE id = ?', [id]);
            if (!letter)
                return res.status(404).json({ error: 'Letter not found' });
            const admin = (0, roles_1.isAdmin)(req);
            if (!(yield (0, letter_helpers_1.canAccessLetter)(userId, admin, letter))) {
                return res.status(403).json({ error: 'Not authorized for this letter.' });
            }
            const data = yield (0, db_1.query)('SELECT * FROM letter_attachments WHERE letter_id = ? ORDER BY created_at DESC', [id]);
            res.json(data);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.post('/attachments', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a, _b;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            const { letter_id, file_name, file_path, file_size, mime_type } = (_b = req.body) !== null && _b !== void 0 ? _b : {};
            if (!letter_id || !file_name || !file_path) {
                return res.status(400).json({ error: 'letter_id, file_name, and file_path are required' });
            }
            const letter = yield (0, db_1.queryOne)('SELECT department_id, created_by FROM letters WHERE id = ?', [letter_id]);
            if (!letter)
                return res.status(404).json({ error: 'Letter not found' });
            const admin = (0, roles_1.isAdmin)(req);
            if (!(yield (0, letter_helpers_1.canAccessLetter)(userId, admin, letter))) {
                return res.status(403).json({ error: 'Not authorized for this letter.' });
            }
            const newId = (0, uuid_1.uuidv4)();
            yield (0, db_1.execute)('INSERT INTO letter_attachments (id, letter_id, file_name, file_path, file_size, mime_type, uploaded_by) VALUES (?, ?, ?, ?, ?, ?, ?)', [newId, letter_id, file_name, file_path, file_size !== null && file_size !== void 0 ? file_size : null, mime_type !== null && mime_type !== void 0 ? mime_type : null, userId]);
            const created = yield (0, db_1.queryOne)('SELECT * FROM letter_attachments WHERE id = ?', [newId]);
            res.status(201).json(created);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.post('/letters/:id/attachments/link', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a, _b, _c, _d;
        try {
            const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || '';
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            const { id } = req.params;
            const { attachment_id } = (_b = req.body) !== null && _b !== void 0 ? _b : {};
            if (!attachment_id)
                return res.status(400).json({ error: 'attachment_id is required' });
            const admin = (0, roles_1.isAdmin)(req);
            const targetLetter = yield (0, db_1.queryOne)('SELECT department_id, created_by FROM letters WHERE id = ?', [id]);
            if (!targetLetter)
                return res.status(404).json({ error: 'Target letter not found' });
            if (!(yield (0, letter_helpers_1.canAccessLetter)(userId, admin, targetLetter))) {
                return res.status(403).json({ error: 'Not authorized for this letter.' });
            }
            const sourceAttachment = yield (0, db_1.queryOne)(`SELECT la.id, la.letter_id, la.file_name, la.file_path, la.file_size, la.mime_type, la.uploaded_by,
                        l.department_id, l.created_by
                 FROM letter_attachments la
                 LEFT JOIN letters l ON l.id = la.letter_id
                 WHERE la.id = ?`, [attachment_id]);
            if (!sourceAttachment)
                return res.status(404).json({ error: 'Attachment not found' });
            if (sourceAttachment.letter_id && !(yield (0, letter_helpers_1.canAccessLetter)(userId, admin, sourceAttachment))) {
                return res.status(403).json({ error: 'Not authorized to reuse this attachment.' });
            }
            const duplicate = yield (0, db_1.queryOne)('SELECT id FROM letter_attachments WHERE letter_id = ? AND file_name = ? AND file_path = ?', [id, sourceAttachment.file_name, sourceAttachment.file_path]);
            if (duplicate)
                return res.json({ id: duplicate.id, linked: false, message: 'Attachment already linked.' });
            const newId = (0, uuid_1.uuidv4)();
            yield (0, db_1.execute)('INSERT INTO letter_attachments (id, letter_id, file_name, file_path, file_size, mime_type, uploaded_by) VALUES (?, ?, ?, ?, ?, ?, ?)', [newId, id, sourceAttachment.file_name, sourceAttachment.file_path, (_c = sourceAttachment.file_size) !== null && _c !== void 0 ? _c : null, (_d = sourceAttachment.mime_type) !== null && _d !== void 0 ? _d : null, userId]);
            const created = yield (0, db_1.queryOne)('SELECT * FROM letter_attachments WHERE id = ?', [newId]);
            res.status(201).json(Object.assign(Object.assign({}, created), { linked: true }));
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.delete('/attachments/:id', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            const { id } = req.params;
            const attachment = yield (0, db_1.queryOne)('SELECT letter_id, uploaded_by FROM letter_attachments WHERE id = ?', [id]);
            if (!attachment)
                return res.status(404).json({ error: 'Attachment not found' });
            const admin = (0, roles_1.isAdmin)(req);
            if (!admin && attachment.uploaded_by !== userId)
                return res.status(403).json({ error: 'Not authorized' });
            yield (0, db_1.execute)('DELETE FROM letter_attachments WHERE id = ?', [id]);
            res.json({ message: 'Attachment deleted' });
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    return router;
};
exports.attachmentsRoutes = attachmentsRoutes;
