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
exports.publicRoutes = void 0;
const express_1 = require("express");
const master_lists_1 = require("../repositories/master-lists");
const db_1 = require("../db");
const letter_utils_1 = require("../letter-utils");
const uuid_1 = require("../uuid");
const publicRoutes = () => {
    const router = (0, express_1.Router)();
    router.get('/api/departments', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        try {
            const context = typeof req.query.context === 'string' ? req.query.context : null;
            const data = yield (0, master_lists_1.getDepartments)(context);
            res.json(data);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.get('/api/tags', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        try {
            const context = typeof req.query.context === 'string' ? req.query.context : null;
            const data = yield (0, master_lists_1.getTags)(context);
            res.json(data);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.get('/api/verify/:token', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        try {
            const { token } = req.params;
            const accessKey = process.env.VERIFY_ACCESS_KEY;
            const providedKey = req.header('x-verify-key');
            if (accessKey && accessKey !== providedKey) {
                console.warn(`Unauthorized verify attempt for token ${token}`);
                yield (0, db_1.execute)('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata, source_ip) VALUES (?, ?, ?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), null, 'VERIFY_DENIED', 'VERIFY', token, JSON.stringify({ token }), req.ip || '0.0.0.0']);
                return res.status(401).json({ error: 'Verification requires authorized access.' });
            }
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token);
            const versionRecord = isUuid
                ? yield (0, db_1.queryOne)('SELECT id, letter_id, version_number, verification_token FROM letter_versions WHERE verification_token = ?', [token])
                : yield (0, db_1.queryOne)('SELECT id, letter_id, version_number, content_hash FROM letter_versions WHERE content_hash = ?', [token]);
            if (!versionRecord) {
                return res.status(404).json({ valid: false, message: 'Invalid or unknown verification token.' });
            }
            const letter = yield (0, db_1.queryOne)(`SELECT l.context, l.status, d.name as dept_name, l.letter_number, l.rejected_at, l.rejected_by, l.rejection_reason
                 FROM letters l LEFT JOIN departments d ON l.department_id = d.id WHERE l.id = ?`, [versionRecord.letter_id]);
            if (letter && letter.status === 'REVOKED') {
                return res.json({ valid: false, status: 'REVOKED', message: 'This document has been revoked by the issuing authority.' });
            }
            const normalizedLetter = letter ? Object.assign(Object.assign({}, letter), { departments: { name: letter.dept_name } }) : letter;
            const issuances = yield (0, db_1.query)('SELECT id, issued_at, issued_by FROM issuances WHERE letter_version_id = ?', [versionRecord.id]);
            const approvals = yield (0, db_1.query)('SELECT approver_id, created_at as approved_at FROM approvals WHERE letter_id = ?', [versionRecord.letter_id]);
            const committeeApprovals = yield (0, db_1.query)('SELECT approver_id, committee_id, created_at as approved_at FROM committee_approvals WHERE letter_id = ?', [versionRecord.letter_id]);
            const response = (0, letter_utils_1.buildVerificationResponse)({
                version_number: versionRecord.version_number,
                letters: normalizedLetter,
                approvals,
                committee_approvals: committeeApprovals,
                issuances
            });
            res.json(response);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    return router;
};
exports.publicRoutes = publicRoutes;
