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
exports.loadLetterRelations = exports.enrichLetter = exports.normalizeUuidList = exports.canAccessLetter = exports.getUserDepartmentIds = void 0;
const db_1 = require("../db");
const getUserDepartmentIds = (userId, isAdmin) => __awaiter(void 0, void 0, void 0, function* () {
    if (isAdmin)
        return null;
    const rows = yield (0, db_1.query)('SELECT department_id FROM user_departments WHERE user_id = ?', [userId]);
    return rows.map((r) => r.department_id).filter(Boolean);
});
exports.getUserDepartmentIds = getUserDepartmentIds;
const canAccessLetter = (userId, isAdmin, letter) => __awaiter(void 0, void 0, void 0, function* () {
    if (isAdmin)
        return true;
    if (letter.created_by && letter.created_by === userId)
        return true;
    const deptIds = yield (0, exports.getUserDepartmentIds)(userId, isAdmin);
    return Array.isArray(deptIds) && deptIds.includes(letter.department_id || '');
});
exports.canAccessLetter = canAccessLetter;
const normalizeUuidList = (values) => {
    if (!Array.isArray(values))
        return [];
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return Array.from(new Set(values.filter((value) => typeof value === 'string' && uuidRegex.test(value))));
};
exports.normalizeUuidList = normalizeUuidList;
const enrichLetter = (letter, assignments, currentUserId, isAdmin = false) => {
    const approvedCount = assignments.filter((a) => a.decision === 'APPROVED').length;
    const rejectedCount = assignments.filter((a) => a.decision === 'REJECTED').length;
    const pendingCount = assignments.filter((a) => a.decision === 'PENDING').length;
    const canApproveFlag = letter.status === 'SUBMITTED' && (isAdmin || assignments.some((a) => a.approver_id === currentUserId && a.decision === 'PENDING'));
    return Object.assign(Object.assign({}, letter), { letter_approver_assignments: assignments, approval_summary: { total: assignments.length, approved: approvedCount, rejected: rejectedCount, pending: pendingCount }, canApprove: canApproveFlag });
};
exports.enrichLetter = enrichLetter;
const loadLetterRelations = (letterIds) => __awaiter(void 0, void 0, void 0, function* () {
    if (letterIds.length === 0)
        return { tagsByLetter: new Map(), assignmentsByLetter: new Map() };
    const placeholders = letterIds.map(() => '?').join(',');
    const tags = yield (0, db_1.query)(`SELECT lt.letter_id, lt.tag_id, t.name as tag_name
         FROM letter_tags lt LEFT JOIN tags t ON lt.tag_id = t.id
         WHERE lt.letter_id IN (${placeholders})`, letterIds);
    const assignments = yield (0, db_1.query)(`SELECT id, letter_id, approver_id, decision, decided_at, comment
         FROM letter_approver_assignments
         WHERE letter_id IN (${placeholders})`, letterIds);
    const tagsByLetter = new Map();
    for (const tag of tags) {
        const arr = tagsByLetter.get(tag.letter_id) || [];
        arr.push({ tag_id: tag.tag_id, tags: { name: tag.tag_name } });
        tagsByLetter.set(tag.letter_id, arr);
    }
    const assignmentsByLetter = new Map();
    for (const a of assignments) {
        const arr = assignmentsByLetter.get(a.letter_id) || [];
        arr.push(a);
        assignmentsByLetter.set(a.letter_id, arr);
    }
    return { tagsByLetter, assignmentsByLetter };
});
exports.loadLetterRelations = loadLetterRelations;
