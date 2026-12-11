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
exports.listLetters = listLetters;
exports.getLetterDetail = getLetterDetail;
exports.listPendingApprovals = listPendingApprovals;
const db_1 = require("../db");
const db_schema_1 = require("../db-schema");
const letter_helpers_1 = require("../letters/letter-helpers");
function listLetters(params) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a;
        const optionalLetterColumns = yield (0, db_schema_1.pickExistingColumns)('letters', [
            'title',
            'job_reference',
            'letter_number',
            'rejection_reason',
            'approval_mode',
            'created_by',
            'department_id',
            'to_text',
            'cc_text',
            'subject',
            'signature_name',
            'signature_title',
            'template_key',
        ]);
        const { context, status, department_id, search, created_after, created_before, page = 1, limit = 50, userId, isAdmin = false } = params;
        const offset = (page - 1) * limit;
        const conditions = [];
        const qparams = [];
        if (context) {
            conditions.push('l.context = ?');
            qparams.push(String(context));
        }
        if (status) {
            conditions.push('l.status = ?');
            qparams.push(String(status));
        }
        if (department_id) {
            conditions.push('l.department_id = ?');
            qparams.push(String(department_id));
        }
        if (created_after) {
            conditions.push('l.created_at >= ?');
            qparams.push(String(created_after));
        }
        if (created_before) {
            conditions.push('l.created_at <= ?');
            qparams.push(String(created_before));
        }
        if (search) {
            const term = `%${String(search).toLowerCase()}%`;
            conditions.push('(LOWER(l.title) LIKE ? OR LOWER(l.job_reference) LIKE ?)');
            qparams.push(term, term);
        }
        if (!isAdmin && userId) {
            const deptIds = yield (0, letter_helpers_1.getUserDepartmentIds)(userId, false);
            if (deptIds && deptIds.length > 0) {
                const placeholders = deptIds.map(() => '?').join(',');
                conditions.push(`(l.created_by = ? OR l.department_id IN (${placeholders}))`);
                qparams.push(userId, ...deptIds);
            }
            else {
                conditions.push('l.created_by = ?');
                qparams.push(userId);
            }
        }
        const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        const countResult = yield (0, db_1.queryOne)(`SELECT COUNT(*) as cnt FROM letters l ${where}`, qparams);
        const total = (_a = countResult === null || countResult === void 0 ? void 0 : countResult.cnt) !== null && _a !== void 0 ? _a : 0;
        const letterSelect = [
            'l.id',
            'l.context',
            'l.status',
            'l.created_at',
            'l.updated_at',
            ...optionalLetterColumns.map((column) => `l.${column}`),
            'd.name as dept_name',
        ].join(', ');
        const rows = yield (0, db_1.query)(`SELECT ${letterSelect}
         FROM letters l LEFT JOIN departments d ON l.department_id = d.id ${where}
         ORDER BY l.created_at DESC LIMIT ? OFFSET ?`, [...qparams, limit, offset]);
        const ids = rows.map((r) => r.id);
        const { tagsByLetter, assignmentsByLetter } = yield (0, letter_helpers_1.loadLetterRelations)(ids);
        const letters = rows.map((r) => {
            const letter = Object.assign(Object.assign({}, r), { departments: { name: r.dept_name }, letter_tags: tagsByLetter.get(r.id) || [] });
            delete letter.dept_name;
            return (0, letter_helpers_1.enrichLetter)(letter, assignmentsByLetter.get(r.id) || [], userId, !!isAdmin);
        });
        return { data: letters, meta: { total, page, limit, hasMore: offset + limit < total } };
    });
}
function getLetterDetail(id, userId, isAdmin) {
    return __awaiter(this, void 0, void 0, function* () {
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
            return null;
        const { tagsByLetter, assignmentsByLetter } = yield (0, letter_helpers_1.loadLetterRelations)([id]);
        const enriched = Object.assign(Object.assign({}, letter), { departments: { name: letter.dept_name }, letter_tags: tagsByLetter.get(id) || [] });
        delete enriched.dept_name;
        return (0, letter_helpers_1.enrichLetter)(enriched, assignmentsByLetter.get(id) || [], userId, !!isAdmin);
    });
}
function listPendingApprovals(userId, isAdmin, context) {
    return __awaiter(this, void 0, void 0, function* () {
        const optionalLetterColumns = yield (0, db_schema_1.pickExistingColumns)('letters', [
            'title',
            'job_reference',
            'letter_number',
            'rejection_reason',
            'approval_mode',
            'created_by',
            'department_id',
            'to_text',
            'cc_text',
            'subject',
            'signature_name',
            'signature_title',
            'template_key',
        ]);
        const pendingAssignments = yield (0, db_1.query)('SELECT DISTINCT letter_id FROM letter_approver_assignments WHERE approver_id = ? AND decision = ?', [userId, 'PENDING']);
        const letterIds = pendingAssignments.map((a) => a.letter_id).filter(Boolean);
        if (letterIds.length === 0)
            return [];
        const placeholders = letterIds.map(() => '?').join(',');
        const letterSelect = [
            'l.id',
            'l.context',
            'l.status',
            'l.created_at',
            'l.updated_at',
            ...optionalLetterColumns.map((column) => `l.${column}`),
            'd.name as dept_name',
        ].join(', ');
        let sql = `SELECT ${letterSelect}
               FROM letters l LEFT JOIN departments d ON l.department_id = d.id
               WHERE l.id IN (${placeholders}) AND l.status = 'SUBMITTED'`;
        const params = [...letterIds];
        if (context) {
            sql += ' AND l.context = ?';
            params.push(context);
        }
        sql += ' ORDER BY l.created_at DESC';
        const rows = yield (0, db_1.query)(sql, params);
        const ids = rows.map((r) => r.id);
        const { tagsByLetter, assignmentsByLetter } = yield (0, letter_helpers_1.loadLetterRelations)(ids);
        return rows.map((r) => {
            const letter = Object.assign(Object.assign({}, r), { departments: { name: r.dept_name }, letter_tags: tagsByLetter.get(r.id) || [] });
            delete letter.dept_name;
            return (0, letter_helpers_1.enrichLetter)(letter, assignmentsByLetter.get(r.id) || [], userId, !!isAdmin);
        });
    });
}
