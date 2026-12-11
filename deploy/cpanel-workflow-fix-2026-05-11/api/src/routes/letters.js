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
exports.lettersRoutes = void 0;
const express_1 = require("express");
const letter_utils_1 = require("../letter-utils");
const version_manager_1 = require("../version-manager");
const db_1 = require("../db");
const db_schema_1 = require("../db-schema");
const letter_helpers_1 = require("../letters/letter-helpers");
const letters_1 = require("../repositories/letters");
const roles_1 = require("../auth/roles");
const letter_state_1 = require("../letters/letter-state");
const letters_2 = require("../validation/letters");
const uuid_1 = require("../uuid");
const demo_store_1 = require("../demo-store");
const lettersRoutes = () => {
    const router = (0, express_1.Router)();
    router.get('/letters', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a;
        try {
            if ((0, demo_store_1.isDemoMode)()) {
                return res.json((0, demo_store_1.listDemoLetters)(typeof req.query.context === 'string' ? req.query.context : null));
            }
            const result = yield (0, letters_1.listLetters)({
                context: typeof req.query.context === 'string' ? req.query.context : null,
                status: typeof req.query.status === 'string' ? req.query.status : null,
                department_id: typeof req.query.department_id === 'string' ? req.query.department_id : null,
                search: typeof req.query.search === 'string' ? req.query.search : null,
                created_after: typeof req.query.created_after === 'string' ? req.query.created_after : null,
                created_before: typeof req.query.created_before === 'string' ? req.query.created_before : null,
                page: parseInt(req.query.page) || 1,
                limit: parseInt(req.query.limit) || 50,
                userId: (_a = req.user) === null || _a === void 0 ? void 0 : _a.id,
                isAdmin: (0, roles_1.isAdmin)(req),
            });
            res.json(result);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.post('/letters/:id/deadline', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a, _b, _c;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            if (!(0, roles_1.isAdmin)(req))
                return res.status(403).json({ error: 'Admin role required.' });
            const parsed = letters_2.deadlineSchema.safeParse((_b = req.body) !== null && _b !== void 0 ? _b : {});
            if (!parsed.success) {
                return res.status(400).json({ error: ((_c = parsed.error.errors[0]) === null || _c === void 0 ? void 0 : _c.message) || 'Invalid payload' });
            }
            const { id } = req.params;
            const { approver_ids, due_at } = parsed.data;
            const admin = (0, roles_1.isAdmin)(req);
            const letter = yield (0, db_1.queryOne)('SELECT department_id, created_by FROM letters WHERE id = ?', [id]);
            if (!letter)
                return res.status(404).json({ error: 'Letter not found.' });
            if (!(yield (0, letter_helpers_1.canAccessLetter)(userId, admin, letter)))
                return res.status(403).json({ error: 'Not authorized for this letter.' });
            for (const approverId of approver_ids) {
                yield (0, db_1.execute)('INSERT INTO approval_deadlines (id, letter_id, approver_id, due_at) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE due_at = VALUES(due_at), completed_at = NULL', [(0, uuid_1.uuidv4)(), id, approverId, due_at]);
            }
            yield (0, db_1.execute)('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata) VALUES (?, ?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), userId, 'SET_DEADLINE', 'LETTER', id, JSON.stringify({ approver_ids, due_at })]);
            res.json({ message: 'Deadline set successfully.' });
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.get('/letters/:id', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a;
        try {
            const { id } = req.params;
            if ((0, demo_store_1.isDemoMode)()) {
                const demoLetter = (0, demo_store_1.getDemoLetter)(id);
                if (!demoLetter)
                    return res.status(404).json({ error: 'Letter not found' });
                return res.json(demoLetter);
            }
            const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || '';
            const admin = (0, roles_1.isAdmin)(req);
            const optionalLetterColumns = yield (0, db_schema_1.pickExistingColumns)('letters', [
                'committee_id',
                'title',
                'job_reference',
                'letter_number',
                'rejection_reason',
                'approval_mode',
                'source_ip',
                'to_text',
                'cc_text',
                'subject',
                'signature_name',
                'signature_title',
                'template_key',
            ]);
            const letter = yield (0, db_1.queryOne)(`SELECT l.id, l.context, l.department_id, l.status, l.content, l.created_by, l.created_at, l.updated_at${optionalLetterColumns.length > 0 ? `, ${optionalLetterColumns.map((column) => `l.${column}`).join(', ')}` : ''}, d.name as dept_name
                 FROM letters l LEFT JOIN departments d ON l.department_id = d.id WHERE l.id = ?`, [id]);
            if (!letter)
                return res.status(404).json({ error: 'Letter not found' });
            if (!(yield (0, letter_helpers_1.canAccessLetter)(userId, admin, letter)))
                return res.status(403).json({ error: 'Not authorized for this letter.' });
            const enriched = yield (0, letters_1.getLetterDetail)(id, userId, admin);
            res.json(enriched);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.get('/letters/:id/audit-logs', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a;
        try {
            const { id } = req.params;
            if ((0, demo_store_1.isDemoMode)()) {
                return res.json([]);
            }
            const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || '';
            const admin = (0, roles_1.isAdmin)(req);
            const letter = yield (0, db_1.queryOne)('SELECT department_id, created_by FROM letters WHERE id = ?', [id]);
            if (!letter)
                return res.status(404).json({ error: 'Letter not found' });
            if (!(yield (0, letter_helpers_1.canAccessLetter)(userId, admin, letter)))
                return res.status(403).json({ error: 'Not authorized for this letter.' });
            const logs = yield (0, db_1.query)("SELECT * FROM audit_logs WHERE entity_type = 'LETTER' AND entity_id = ? ORDER BY created_at DESC", [id]);
            res.json(logs);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.post('/letters', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a, _b, _c, _d;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            if (typeof ((_b = req.body) === null || _b === void 0 ? void 0 : _b.content) !== 'string' || req.body.content.trim().length === 0) {
                return res.status(400).json({ error: 'content is required.' });
            }
            const parsed = letters_2.createOrUpdateLetterSchema.safeParse(req.body);
            if (!parsed.success) {
                return res.status(400).json({ error: ((_c = parsed.error.errors[0]) === null || _c === void 0 ? void 0 : _c.message) || 'Invalid payload' });
            }
            const { id, context, tag_ids, content, title, job_reference, to_text, cc_text, subject, signature_name, signature_title, template_key, department_id, committee_id } = parsed.data;
            if (!id && !context) {
                return res.status(400).json({ error: 'context is required for new letters.' });
            }
            const createContext = context !== null && context !== void 0 ? context : 'COMPANY';
            if ((0, demo_store_1.isDemoMode)()) {
                if (committee_id) {
                    return res.status(400).json({ error: 'Committee workflow is not available in demo mode.' });
                }
                const demoLetter = (0, demo_store_1.saveDemoLetter)({
                    id,
                    context: createContext,
                    content,
                    userId,
                    title: title !== null && title !== void 0 ? title : null,
                    job_reference: job_reference !== null && job_reference !== void 0 ? job_reference : null,
                    to_text: to_text !== null && to_text !== void 0 ? to_text : null,
                    cc_text: cc_text !== null && cc_text !== void 0 ? cc_text : null,
                    subject: subject !== null && subject !== void 0 ? subject : null,
                    signature_name: signature_name !== null && signature_name !== void 0 ? signature_name : null,
                    signature_title: signature_title !== null && signature_title !== void 0 ? signature_title : null,
                    template_key: template_key !== null && template_key !== void 0 ? template_key : null,
                    department_id: department_id !== null && department_id !== void 0 ? department_id : null,
                });
                return res.status(id ? 200 : 201).json(demoLetter);
            }
            const hasTitle = Object.prototype.hasOwnProperty.call(req.body, 'title');
            const hasJobReference = Object.prototype.hasOwnProperty.call(req.body, 'job_reference');
            const hasToText = Object.prototype.hasOwnProperty.call(req.body, 'to_text');
            const hasCcText = Object.prototype.hasOwnProperty.call(req.body, 'cc_text');
            const hasSubject = Object.prototype.hasOwnProperty.call(req.body, 'subject');
            const hasSignatureName = Object.prototype.hasOwnProperty.call(req.body, 'signature_name');
            const hasSignatureTitle = Object.prototype.hasOwnProperty.call(req.body, 'signature_title');
            const hasTemplateKey = Object.prototype.hasOwnProperty.call(req.body, 'template_key');
            const deptId = department_id === '' ? null : department_id !== null && department_id !== void 0 ? department_id : null;
            const committeeId = committee_id === '' ? null : committee_id !== null && committee_id !== void 0 ? committee_id : null;
            const source_ip = req.ip || '0.0.0.0';
            const letterColumns = yield (0, db_schema_1.pickExistingColumns)('letters', [
                'committee_id',
                'title',
                'job_reference',
                'source_ip',
                'to_text',
                'cc_text',
                'subject',
                'signature_name',
                'signature_title',
                'template_key',
            ]);
            const hasCommitteeColumn = letterColumns.includes('committee_id');
            const hasTitleColumn = letterColumns.includes('title');
            const hasJobReferenceColumn = letterColumns.includes('job_reference');
            const hasSourceIpColumn = letterColumns.includes('source_ip');
            const hasToTextColumn = letterColumns.includes('to_text');
            const hasCcTextColumn = letterColumns.includes('cc_text');
            const hasSubjectColumn = letterColumns.includes('subject');
            const hasSignatureNameColumn = letterColumns.includes('signature_name');
            const hasSignatureTitleColumn = letterColumns.includes('signature_title');
            const hasTemplateKeyColumn = letterColumns.includes('template_key');
            const hasUpdatedAtColumn = yield (0, db_schema_1.tableHasColumn)('letters', 'updated_at');
            const auditHasSourceIpColumn = yield (0, db_schema_1.tableHasColumn)('audit_logs', 'source_ip');
            if (id) {
                const currentLetter = yield (0, db_1.queryOne)('SELECT id, context, department_id, status, created_by FROM letters WHERE id = ?', [id]);
                if (!currentLetter)
                    return res.status(404).json({ error: 'Letter not found' });
                if (currentLetter.status !== 'DRAFT')
                    return res.status(400).json({ error: 'Only DRAFT letters can be edited.' });
                const canEdit = currentLetter.created_by === userId || (0, roles_1.isAdmin)(req);
                if (!canEdit)
                    return res.status(403).json({ error: 'Not authorized to edit this draft.' });
                const setClauses = ['department_id = ?', 'content = ?'];
                const updateParams = [deptId || currentLetter.department_id, content];
                if (hasCommitteeColumn) {
                    setClauses.push('committee_id = ?');
                    updateParams.push(committeeId);
                }
                if (hasUpdatedAtColumn) {
                    setClauses.push('updated_at = NOW()');
                }
                if (hasTitle && hasTitleColumn) {
                    setClauses.push('title = ?');
                    updateParams.push(title !== null && title !== void 0 ? title : null);
                }
                if (hasJobReference && hasJobReferenceColumn) {
                    setClauses.push('job_reference = ?');
                    updateParams.push(job_reference !== null && job_reference !== void 0 ? job_reference : null);
                }
                if (hasToText && hasToTextColumn) {
                    setClauses.push('to_text = ?');
                    updateParams.push(to_text !== null && to_text !== void 0 ? to_text : null);
                }
                if (hasCcText && hasCcTextColumn) {
                    setClauses.push('cc_text = ?');
                    updateParams.push(cc_text !== null && cc_text !== void 0 ? cc_text : null);
                }
                if (hasSubject && hasSubjectColumn) {
                    setClauses.push('subject = ?');
                    updateParams.push(subject !== null && subject !== void 0 ? subject : null);
                }
                if (hasSignatureName && hasSignatureNameColumn) {
                    setClauses.push('signature_name = ?');
                    updateParams.push(signature_name !== null && signature_name !== void 0 ? signature_name : null);
                }
                if (hasSignatureTitle && hasSignatureTitleColumn) {
                    setClauses.push('signature_title = ?');
                    updateParams.push(signature_title !== null && signature_title !== void 0 ? signature_title : null);
                }
                if (hasTemplateKey && hasTemplateKeyColumn) {
                    setClauses.push('template_key = ?');
                    updateParams.push(template_key !== null && template_key !== void 0 ? template_key : null);
                }
                updateParams.push(id);
                yield (0, db_1.execute)(`UPDATE letters SET ${setClauses.join(', ')} WHERE id = ?`, updateParams);
                const normalizedTags = (0, letter_utils_1.normalizeTagIds)(tag_ids);
                yield (0, db_1.execute)('DELETE FROM letter_tags WHERE letter_id = ?', [id]);
                for (const tagId of normalizedTags) {
                    yield (0, db_1.execute)('INSERT INTO letter_tags (letter_id, tag_id) VALUES (?, ?)', [id, tagId]);
                }
                const auditContext = context !== null && context !== void 0 ? context : currentLetter.context;
                if (auditHasSourceIpColumn) {
                    yield (0, db_1.execute)('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata, source_ip) VALUES (?, ?, ?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), userId, 'UPDATE', 'LETTER', id, JSON.stringify({ context: auditContext, department_id: deptId, content_length: content.length, source_ip }), source_ip]);
                }
                else {
                    yield (0, db_1.execute)('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata) VALUES (?, ?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), userId, 'UPDATE', 'LETTER', id, JSON.stringify({ context: auditContext, department_id: deptId, content_length: content.length, source_ip })]);
                }
                yield (0, version_manager_1.handleLetterVersionUpdate)(id, content, userId);
                const updated = yield (0, db_1.queryOne)('SELECT * FROM letters WHERE id = ?', [id]);
                return res.json(updated);
            }
            else {
                let resolvedDeptId = deptId;
                if (!resolvedDeptId) {
                    const deptRow = yield (0, db_1.queryOne)('SELECT id FROM departments WHERE context = ? ORDER BY created_at ASC LIMIT 1', [createContext]);
                    resolvedDeptId = (_d = deptRow === null || deptRow === void 0 ? void 0 : deptRow.id) !== null && _d !== void 0 ? _d : null;
                }
                if (!resolvedDeptId) {
                    return res.status(400).json({ error: 'department_id is required (no default department found).' });
                }
                const newId = (0, uuid_1.uuidv4)();
                const cols = ['id', 'context', 'department_id', 'content', 'created_by', 'status'];
                const vals = [newId, createContext, resolvedDeptId, content, userId, 'DRAFT'];
                if (hasCommitteeColumn) {
                    cols.push('committee_id');
                    vals.push(committeeId);
                }
                if (hasSourceIpColumn) {
                    cols.push('source_ip');
                    vals.push(source_ip);
                }
                if (hasTitle && hasTitleColumn) {
                    cols.push('title');
                    vals.push(title !== null && title !== void 0 ? title : null);
                }
                if (hasJobReference && hasJobReferenceColumn) {
                    cols.push('job_reference');
                    vals.push(job_reference !== null && job_reference !== void 0 ? job_reference : null);
                }
                if (hasToText && hasToTextColumn) {
                    cols.push('to_text');
                    vals.push(to_text !== null && to_text !== void 0 ? to_text : null);
                }
                if (hasCcText && hasCcTextColumn) {
                    cols.push('cc_text');
                    vals.push(cc_text !== null && cc_text !== void 0 ? cc_text : null);
                }
                if (hasSubject && hasSubjectColumn) {
                    cols.push('subject');
                    vals.push(subject !== null && subject !== void 0 ? subject : null);
                }
                if (hasSignatureName && hasSignatureNameColumn) {
                    cols.push('signature_name');
                    vals.push(signature_name !== null && signature_name !== void 0 ? signature_name : null);
                }
                if (hasSignatureTitle && hasSignatureTitleColumn) {
                    cols.push('signature_title');
                    vals.push(signature_title !== null && signature_title !== void 0 ? signature_title : null);
                }
                if (hasTemplateKey && hasTemplateKeyColumn) {
                    cols.push('template_key');
                    vals.push(template_key !== null && template_key !== void 0 ? template_key : null);
                }
                const placeholders = cols.map(() => '?').join(', ');
                yield (0, db_1.execute)(`INSERT INTO letters (${cols.join(', ')}) VALUES (${placeholders})`, vals);
                const normalizedTags = (0, letter_utils_1.normalizeTagIds)(tag_ids);
                for (const tagId of normalizedTags) {
                    yield (0, db_1.execute)('INSERT INTO letter_tags (letter_id, tag_id) VALUES (?, ?)', [newId, tagId]);
                }
                yield (0, version_manager_1.handleLetterVersionUpdate)(newId, content, userId);
                if (auditHasSourceIpColumn) {
                    yield (0, db_1.execute)('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata, source_ip) VALUES (?, ?, ?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), userId, 'CREATE', 'LETTER', newId, JSON.stringify({ context: createContext, department_id: resolvedDeptId, tag_count: normalizedTags.length, source_ip }), source_ip]);
                }
                else {
                    yield (0, db_1.execute)('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata) VALUES (?, ?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), userId, 'CREATE', 'LETTER', newId, JSON.stringify({ context: createContext, department_id: resolvedDeptId, tag_count: normalizedTags.length, source_ip })]);
                }
                const created = yield (0, db_1.queryOne)('SELECT * FROM letters WHERE id = ?', [newId]);
                res.status(201).json(created);
            }
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.post('/letters/:id/routing', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a, _b;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            const parsed = letters_2.routingSchema.safeParse(req.body);
            if (!parsed.success) {
                return res.status(400).json({ error: ((_b = parsed.error.errors[0]) === null || _b === void 0 ? void 0 : _b.message) || 'Invalid payload' });
            }
            const { id } = req.params;
            const source_ip = req.ip || '0.0.0.0';
            const tagIds = (0, letter_utils_1.normalizeTagIds)(parsed.data.tag_ids);
            const ccApproverIds = (0, letter_helpers_1.normalizeUuidList)(parsed.data.cc_approver_ids);
            const approvalMode = parsed.data.approval_mode === 'ANY' ? 'ANY' : 'ALL';
            const admin = (0, roles_1.isAdmin)(req);
            const letter = yield (0, db_1.queryOne)('SELECT id, status, committee_id, department_id, created_by FROM letters WHERE id = ?', [id]);
            if (!letter)
                return res.status(404).json({ error: 'Letter not found' });
            if (!(yield (0, letter_helpers_1.canAccessLetter)(userId, admin, letter)))
                return res.status(403).json({ error: 'Not authorized for this letter.' });
            if (letter.status !== 'DRAFT')
                return res.status(400).json({ error: 'Routing is allowed only for DRAFT letters.' });
            if (letter.committee_id)
                return res.status(400).json({ error: 'Committee letters use the committee workflow.' });
            let autoApprovers = [];
            if (tagIds.length > 0) {
                const ph = tagIds.map(() => '?').join(',');
                const defaults = yield (0, db_1.query)(`SELECT approver_id FROM tag_default_approvers WHERE tag_id IN (${ph})`, tagIds);
                autoApprovers = (0, letter_helpers_1.normalizeUuidList)(defaults.map((d) => d.approver_id));
            }
            const finalApprovers = (0, letter_helpers_1.normalizeUuidList)([...autoApprovers, ...ccApproverIds]);
            yield (0, db_1.execute)('DELETE FROM letter_tags WHERE letter_id = ?', [id]);
            for (const tagId of tagIds) {
                yield (0, db_1.execute)('INSERT INTO letter_tags (letter_id, tag_id) VALUES (?, ?)', [id, tagId]);
            }
            yield (0, db_1.execute)('DELETE FROM letter_approver_assignments WHERE letter_id = ?', [id]);
            for (const approverId of finalApprovers) {
                yield (0, db_1.execute)('INSERT INTO letter_approver_assignments (id, letter_id, approver_id, decision) VALUES (?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), id, approverId, 'PENDING']);
            }
            yield (0, db_1.execute)('UPDATE letters SET approval_mode = ?, updated_at = NOW() WHERE id = ?', [approvalMode, id]);
            yield (0, db_1.execute)('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata, source_ip) VALUES (?, ?, ?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), userId, 'ROUTE_APPROVAL', 'LETTER', id, JSON.stringify({
                    tag_ids: tagIds,
                    auto_approver_count: autoApprovers.length,
                    manual_approver_count: ccApproverIds.length,
                    total_approver_count: finalApprovers.length,
                    approval_mode: approvalMode,
                    source_ip
                }), source_ip]);
            res.json({ message: 'Approval routing updated.', assignments_count: finalApprovers.length, approval_mode: approvalMode });
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.post('/letters/:id/submit', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            const { id } = req.params;
            const source_ip = req.ip || '0.0.0.0';
            const admin = (0, roles_1.isAdmin)(req);
            const letter = yield (0, db_1.queryOne)('SELECT id, status, committee_id, department_id, created_by FROM letters WHERE id = ?', [id]);
            if (!letter)
                return res.status(404).json({ error: 'Letter not found' });
            if (!(yield (0, letter_helpers_1.canAccessLetter)(userId, admin, letter)))
                return res.status(403).json({ error: 'Not authorized for this letter.' });
            if (!(0, letter_state_1.canTransition)(letter.status, 'SUBMITTED'))
                return res.status(400).json({ error: 'Only DRAFT letters can be submitted.' });
            if (!letter.committee_id) {
                const assignments = yield (0, db_1.query)('SELECT id FROM letter_approver_assignments WHERE letter_id = ?', [id]);
                if (assignments.length === 0)
                    return res.status(400).json({ error: 'Cannot submit: no approvers assigned. Use routing first.' });
            }
            yield (0, db_1.execute)('UPDATE letters SET status = ?, updated_at = NOW() WHERE id = ?', ['SUBMITTED', id]);
            yield (0, db_1.execute)('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata, source_ip) VALUES (?, ?, ?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), userId, 'SUBMIT', 'LETTER', id, JSON.stringify({ submitted_by: userId, source_ip }), source_ip]);
            res.json({ message: 'Letter submitted for approval.' });
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.post('/letters/:id/approve', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a, _b, _c;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            if (!(0, roles_1.isApprover)(req) && !(0, roles_1.isAdmin)(req)) {
                return res.status(403).json({ error: 'User does not have permission to approve letters.' });
            }
            const parsed = letters_2.approveSchema.safeParse((_b = req.body) !== null && _b !== void 0 ? _b : {});
            if (!parsed.success) {
                return res.status(400).json({ error: ((_c = parsed.error.errors[0]) === null || _c === void 0 ? void 0 : _c.message) || 'Invalid payload' });
            }
            const { id } = req.params;
            const { comment } = parsed.data;
            const source_ip = req.ip || '0.0.0.0';
            const admin = (0, roles_1.isAdmin)(req);
            const letter = yield (0, db_1.queryOne)('SELECT * FROM letters WHERE id = ?', [id]);
            if (!letter)
                return res.status(404).json({ error: 'Letter not found' });
            if (!(yield (0, letter_helpers_1.canAccessLetter)(userId, admin, letter)))
                return res.status(403).json({ error: 'Not authorized for this letter.' });
            if (letter.committee_id)
                return res.status(403).json({ error: 'Letters assigned to a committee must be approved via the Committee Approval endpoint.' });
            if (!(0, letter_state_1.canTransition)(letter.status, 'APPROVED'))
                return res.status(400).json({ error: 'Letter must be SUBMITTED before approval.' });
            if (!admin) {
                const assignment = yield (0, db_1.queryOne)('SELECT id, decision FROM letter_approver_assignments WHERE letter_id = ? AND approver_id = ?', [id, userId]);
                if (!assignment)
                    return res.status(403).json({ error: 'User is not assigned as an approver for this letter.' });
                if (assignment.decision === 'APPROVED')
                    return res.status(400).json({ error: 'Approval already recorded.' });
                yield (0, db_1.execute)('UPDATE letter_approver_assignments SET decision = ?, decided_at = NOW(), comment = ?, source_ip = ?, updated_at = NOW() WHERE letter_id = ? AND approver_id = ?', ['APPROVED', comment !== null && comment !== void 0 ? comment : null, source_ip, id, userId]);
            }
            else {
                yield (0, db_1.execute)("UPDATE letter_approver_assignments SET decision = ?, decided_at = COALESCE(decided_at, NOW()), comment = COALESCE(comment, ?), source_ip = COALESCE(source_ip, ?), updated_at = NOW() WHERE letter_id = ? AND decision = 'PENDING'", ['APPROVED', comment !== null && comment !== void 0 ? comment : null, source_ip, id]);
            }
            yield (0, db_1.execute)('INSERT INTO approvals (id, letter_id, approver_id, comment, source_ip) VALUES (?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), id, userId, comment !== null && comment !== void 0 ? comment : null, source_ip]);
            const assignments = yield (0, db_1.query)('SELECT decision FROM letter_approver_assignments WHERE letter_id = ?', [id]);
            const approved = assignments.filter((a) => a.decision === 'APPROVED').length;
            const total = assignments.length;
            const quorumReached = admin || (total > 0 && approved === total);
            if (quorumReached) {
                yield (0, db_1.execute)('UPDATE letters SET status = ?, updated_at = NOW() WHERE id = ?', ['APPROVED', id]);
            }
            yield (0, db_1.execute)('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata, source_ip) VALUES (?, ?, ?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), userId, quorumReached ? 'APPROVE_QUORUM_SATISFIED' : 'APPROVE_PARTIAL', 'LETTER', id,
                JSON.stringify({ approver_id: userId, approved_count: approved, total_assignments: total, source_ip }), source_ip]);
            res.json({ message: quorumReached ? 'Letter approved successfully.' : 'Approval recorded; waiting for additional approvers.', approved_count: approved, total_assignments: total, status: quorumReached ? 'APPROVED' : 'SUBMITTED' });
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.post('/letters/:id/issue', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a, _b, _c;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            if (!(0, roles_1.isIssuer)(req) && !(0, roles_1.isAdmin)(req)) {
                return res.status(403).json({ error: 'User does not have permission to issue letters.' });
            }
            const parsed = letters_2.issueSchema.safeParse((_b = req.body) !== null && _b !== void 0 ? _b : {});
            if (!parsed.success) {
                return res.status(400).json({ error: ((_c = parsed.error.errors[0]) === null || _c === void 0 ? void 0 : _c.message) || 'Invalid payload' });
            }
            const { id } = req.params;
            const { channel, printer_id } = parsed.data;
            const source_ip = req.ip || '0.0.0.0';
            const admin = (0, roles_1.isAdmin)(req);
            const letter = yield (0, db_1.queryOne)('SELECT l.*, d.name as dept_name FROM letters l LEFT JOIN departments d ON l.department_id = d.id WHERE l.id = ?', [id]);
            if (!letter)
                return res.status(404).json({ error: 'Letter not found' });
            if (!(yield (0, letter_helpers_1.canAccessLetter)(userId, admin, letter)))
                return res.status(403).json({ error: 'Not authorized for this letter.' });
            if (!(0, letter_state_1.canTransition)(letter.status, 'ISSUED'))
                return res.status(400).json({ error: 'Letter must be APPROVED to issue.' });
            const tagRows = yield (0, db_1.query)('SELECT tag_id FROM letter_tags WHERE letter_id = ?', [id]);
            const tagIds = tagRows.map((t) => t.tag_id).sort();
            const result = yield (0, db_1.transaction)((conn) => __awaiter(void 0, void 0, void 0, function* () {
                const lockedLetter = yield (0, db_1.queryOneWithConn)(conn, 'SELECT id, status, content FROM letters WHERE id = ? FOR UPDATE', [id]);
                if (!lockedLetter)
                    throw new Error('Letter not found');
                if (!(0, letter_state_1.canTransition)(lockedLetter.status, 'ISSUED'))
                    throw new Error('Letter must be APPROVED to issue.');
                const versions = yield (0, db_1.queryWithConn)(conn, 'SELECT version_number FROM letter_versions WHERE letter_id = ? ORDER BY version_number DESC LIMIT 1', [id]);
                const nextVersion = (versions.length > 0) ? versions[0].version_number + 1 : 1;
                const contentHash = (0, letter_utils_1.buildContentHash)({
                    letterId: id,
                    versionNumber: nextVersion,
                    context: letter.context,
                    departmentId: letter.department_id,
                    tagIds,
                    content: lockedLetter.content
                });
                const verificationToken = (0, uuid_1.uuidv4)();
                const versionId = (0, uuid_1.uuidv4)();
                yield (0, db_1.executeWithConn)(conn, 'INSERT INTO letter_versions (id, letter_id, version_number, content, content_hash, verification_token, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)', [versionId, id, nextVersion, lockedLetter.content, contentHash, verificationToken, userId]);
                const seqRow = yield (0, db_1.queryOneWithConn)(conn, 'SELECT next_val FROM letter_number_seq WHERE id = ? FOR UPDATE', ['letter_number']);
                const letterNumber = (seqRow === null || seqRow === void 0 ? void 0 : seqRow.next_val) || 10001;
                yield (0, db_1.executeWithConn)(conn, 'UPDATE letter_number_seq SET next_val = next_val + 1 WHERE id = ?', ['letter_number']);
                yield (0, db_1.executeWithConn)(conn, 'UPDATE letters SET status = ?, letter_number = ?, updated_at = NOW() WHERE id = ?', ['ISSUED', letterNumber, id]);
                const issuanceId = (0, uuid_1.uuidv4)();
                const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
                const verifyUrl = `${clientUrl}/verify/${verificationToken}`;
                yield (0, db_1.executeWithConn)(conn, 'INSERT INTO issuances (id, letter_version_id, issued_by, channel, qr_payload, content_hash, pdf_status, print_count, max_prints, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [issuanceId, versionId, userId, channel || 'PRINT', verifyUrl, contentHash, 'PENDING', 0, 1, 'ACTIVE']);
                if (printer_id) {
                    yield (0, db_1.executeWithConn)(conn, 'INSERT INTO print_audits (id, issuance_id, printed_by, printer_id, status, source_ip) VALUES (?, ?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), issuanceId, userId, printer_id, 'SUCCESS', source_ip]);
                }
                yield (0, db_1.executeWithConn)(conn, 'INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata, source_ip) VALUES (?, ?, ?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), userId, 'ISSUE', 'LETTER', id,
                    JSON.stringify({ issued_by: userId, channel: channel || 'PRINT', content_hash: contentHash, letter_number: letterNumber, source_ip }), source_ip]);
                return { issuanceId, verificationToken, contentHash, letterNumber, verifyUrl, content: lockedLetter.content };
            }));
            let pdfOutput = '';
            try {
                pdfOutput = yield (0, letter_utils_1.generateIssuancePdf)({
                    context: letter.context,
                    departmentName: letter.dept_name,
                    content: result.content,
                    contentHash: result.contentHash,
                    verificationUrl: result.verifyUrl,
                    issuedAt: new Date(),
                    letterNumber: result.letterNumber
                });
                yield (0, db_1.execute)('UPDATE issuances SET pdf_status = ? WHERE id = ?', ['READY', result.issuanceId]);
            }
            catch (pdfErr) {
                console.error('PDF generation failed:', pdfErr);
            }
            res.json({
                message: 'Letter issued successfully.',
                issuance_id: result.issuanceId,
                verification_token: result.verificationToken,
                content_hash: result.contentHash,
                letter_number: result.letterNumber,
                pdf: pdfOutput || undefined
            });
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.post('/letters/:id/revoke', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a, _b;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            if (!(0, roles_1.isAdmin)(req))
                return res.status(403).json({ error: 'Admin role required to revoke.' });
            const { id } = req.params;
            const { reason } = (_b = req.body) !== null && _b !== void 0 ? _b : {};
            const source_ip = req.ip || '0.0.0.0';
            const letter = yield (0, db_1.queryOne)('SELECT status, department_id, created_by FROM letters WHERE id = ?', [id]);
            if (!letter)
                return res.status(404).json({ error: 'Letter not found' });
            if (letter.status !== 'ISSUED')
                return res.status(400).json({ error: 'Only ISSUED letters can be revoked.' });
            yield (0, db_1.execute)('UPDATE letters SET status = ?, revoked_at = NOW(), revoked_by = ?, revocation_reason = ?, updated_at = NOW() WHERE id = ?', ['REVOKED', userId, reason, id]);
            yield (0, db_1.execute)('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata, source_ip) VALUES (?, ?, ?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), userId, 'REVOKE', 'LETTER', id, JSON.stringify({ revoked_by: userId, reason, source_ip }), source_ip]);
            res.json({ message: 'Letter revoked.' });
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.post('/letters/:id/committee-approve', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a, _b;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            const { id } = req.params;
            const { comment } = (_b = req.body) !== null && _b !== void 0 ? _b : {};
            const source_ip = req.ip || '0.0.0.0';
            const admin = (0, roles_1.isAdmin)(req);
            const letter = yield (0, db_1.queryOne)('SELECT * FROM letters WHERE id = ?', [id]);
            if (!letter)
                return res.status(404).json({ error: 'Letter not found' });
            if (!(yield (0, letter_helpers_1.canAccessLetter)(userId, admin, letter)))
                return res.status(403).json({ error: 'Not authorized for this letter.' });
            if (letter.status !== 'DRAFT')
                return res.status(400).json({ error: 'Letter is not in DRAFT status' });
            if (!letter.committee_id)
                return res.status(400).json({ error: 'This letter is not assigned to a committee.' });
            if (!admin) {
                const member = yield (0, db_1.queryOne)('SELECT user_id FROM committee_members WHERE committee_id = ? AND user_id = ?', [letter.committee_id, userId]);
                if (!member)
                    return res.status(403).json({ error: 'User is not a member of the assigned committee.' });
            }
            yield (0, db_1.execute)('UPDATE letters SET status = ? WHERE id = ?', ['APPROVED', id]);
            yield (0, db_1.execute)('INSERT INTO committee_approvals (id, letter_id, committee_id, approver_id, metadata) VALUES (?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), id, letter.committee_id, userId, JSON.stringify({ comment, source_ip })]);
            yield (0, db_1.execute)('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata, source_ip) VALUES (?, ?, ?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), userId, 'COMMITTEE_APPROVE', 'LETTER', id, JSON.stringify({ committee_id: letter.committee_id, approver_id: userId, approval_role: admin ? 'ADMIN' : 'MEMBER', source_ip }), source_ip]);
            res.json({ message: 'Letter approved by Committee successfully' });
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.post('/letters/:id/reject', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a, _b, _c;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            if (!(0, roles_1.isApprover)(req) && !(0, roles_1.isAdmin)(req)) {
                return res.status(403).json({ error: 'User does not have permission to reject letters.' });
            }
            const parsed = letters_2.rejectSchema.safeParse((_b = req.body) !== null && _b !== void 0 ? _b : {});
            if (!parsed.success) {
                return res.status(400).json({ error: ((_c = parsed.error.errors[0]) === null || _c === void 0 ? void 0 : _c.message) || 'Invalid payload' });
            }
            const { id } = req.params;
            const { reason } = parsed.data;
            const source_ip = req.ip || '0.0.0.0';
            const admin = (0, roles_1.isAdmin)(req);
            const letter = yield (0, db_1.queryOne)('SELECT status, committee_id, department_id, created_by FROM letters WHERE id = ?', [id]);
            if (!letter)
                return res.status(404).json({ error: 'Letter not found' });
            if (!(yield (0, letter_helpers_1.canAccessLetter)(userId, admin, letter)))
                return res.status(403).json({ error: 'Not authorized for this letter.' });
            if (!(0, letter_state_1.canTransition)(letter.status, 'REJECTED'))
                return res.status(400).json({ error: 'Only SUBMITTED letters can be rejected.' });
            if (!letter.committee_id) {
                if (!admin) {
                    const assignment = yield (0, db_1.queryOne)('SELECT id FROM letter_approver_assignments WHERE letter_id = ? AND approver_id = ?', [id, userId]);
                    if (!assignment)
                        return res.status(403).json({ error: 'User is not assigned as an approver for this letter.' });
                }
                yield (0, db_1.execute)('UPDATE letter_approver_assignments SET decision = ?, decided_at = NOW(), comment = ?, source_ip = ?, updated_at = NOW() WHERE letter_id = ? AND approver_id = ?', ['REJECTED', reason, source_ip, id, userId]);
            }
            yield (0, db_1.execute)('UPDATE letters SET status = ?, rejected_at = NOW(), rejected_by = ?, rejection_reason = ?, updated_at = NOW() WHERE id = ?', ['REJECTED', userId, reason, id]);
            yield (0, db_1.execute)('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata, source_ip) VALUES (?, ?, ?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), userId, 'REJECT', 'LETTER', id, JSON.stringify({ rejected_by: userId, reason, source_ip }), source_ip]);
            res.json({ message: 'Letter rejected.' });
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.post('/letters/:id/print', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a, _b, _c;
        try {
            const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
            if (!userId)
                return res.status(401).json({ error: 'Unauthorized' });
            if (!(0, roles_1.isIssuer)(req) && !(0, roles_1.isAdmin)(req)) {
                return res.status(403).json({ error: 'User does not have permission to print letters.' });
            }
            const parsed = letters_2.printSchema.safeParse((_b = req.body) !== null && _b !== void 0 ? _b : {});
            if (!parsed.success) {
                return res.status(400).json({ error: ((_c = parsed.error.errors[0]) === null || _c === void 0 ? void 0 : _c.message) || 'Invalid payload' });
            }
            const { id } = req.params;
            const { printer_id } = parsed.data;
            const source_ip = req.ip || '0.0.0.0';
            const admin = (0, roles_1.isAdmin)(req);
            const issuance = yield (0, db_1.queryOne)(`SELECT i.id, i.print_count, i.max_prints FROM issuances i
                 INNER JOIN letter_versions lv ON i.letter_version_id = lv.id
                 WHERE lv.letter_id = ? ORDER BY i.issued_at DESC LIMIT 1`, [id]);
            if (!issuance)
                return res.status(404).json({ error: 'No issuance found for this letter.' });
            const letter = yield (0, db_1.queryOne)('SELECT department_id, created_by FROM letters WHERE id = ?', [id]);
            if (!letter)
                return res.status(404).json({ error: 'Letter not found.' });
            if (!(yield (0, letter_helpers_1.canAccessLetter)(userId, admin, letter)))
                return res.status(403).json({ error: 'Not authorized for this letter.' });
            if (issuance.print_count >= issuance.max_prints)
                return res.status(403).json({ error: 'Print limit reached. Request a reprint.' });
            yield (0, db_1.execute)('UPDATE issuances SET print_count = print_count + 1 WHERE id = ?', [issuance.id]);
            yield (0, db_1.execute)('INSERT INTO print_audits (id, issuance_id, printed_by, printer_id, status, source_ip) VALUES (?, ?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), issuance.id, userId, printer_id || 'DEFAULT', 'SUCCESS', source_ip]);
            yield (0, db_1.execute)('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata, source_ip) VALUES (?, ?, ?, ?, ?, ?, ?)', [(0, uuid_1.uuidv4)(), userId, 'PRINT', 'ISSUANCE', issuance.id, JSON.stringify({ printed_by: userId, printer_id: printer_id || 'DEFAULT' }), source_ip]);
            res.json({ message: 'Print recorded successfully.', print_count: issuance.print_count + 1 });
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    router.get('/letters/export', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a;
        try {
            const { status, department_id, context } = req.query;
            const admin = (0, roles_1.isAdmin)(req);
            const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || '';
            const conditions = [];
            const params = [];
            if (context) {
                conditions.push('l.context = ?');
                params.push(String(context));
            }
            if (status) {
                conditions.push('l.status = ?');
                params.push(String(status));
            }
            if (department_id) {
                conditions.push('l.department_id = ?');
                params.push(String(department_id));
            }
            if (!admin && userId) {
                const deptIds = yield (0, db_1.query)('SELECT department_id FROM user_departments WHERE user_id = ?', [userId]);
                if (deptIds.length > 0) {
                    const dph = deptIds.map(() => '?').join(',');
                    conditions.push(`(l.created_by = ? OR l.department_id IN (${dph}))`);
                    params.push(userId, ...deptIds.map((d) => d.department_id));
                }
                else {
                    conditions.push('l.created_by = ?');
                    params.push(userId);
                }
            }
            const where = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';
            const data = yield (0, db_1.query)(`SELECT l.id, l.context, l.status, l.title, l.job_reference, l.letter_number, l.created_at, l.updated_at, d.name as dept_name
                 FROM letters l LEFT JOIN departments d ON l.department_id = d.id ${where} ORDER BY l.created_at DESC`, params);
            const headers = ['ID', 'Context', 'Status', 'Title', 'Job Reference', 'Letter Number', 'Department', 'Created At'];
            const rows = data.map((l) => [l.id, l.context, l.status, l.title || '', l.job_reference || '', l.letter_number || '', l.dept_name || '', l.created_at]);
            const csv = [headers.join(','), ...rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))].join('\n');
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename=letters_export_${Date.now()}.csv`);
            res.send(csv);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    return router;
};
exports.lettersRoutes = lettersRoutes;
