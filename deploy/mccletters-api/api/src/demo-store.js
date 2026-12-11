"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.saveDemoLetter = exports.getDemoLetter = exports.listDemoLetters = exports.isDemoMode = void 0;
const uuid_1 = require("./uuid");
const demoLetters = new Map();
const nowIso = () => new Date().toISOString();
const isDemoMode = () => String(process.env.DEMO_MODE).toLowerCase() === 'true';
exports.isDemoMode = isDemoMode;
const listDemoLetters = (context) => {
    const letters = Array.from(demoLetters.values())
        .filter((letter) => !context || letter.context === context)
        .sort((left, right) => new Date(right.updated_at).getTime() - new Date(left.updated_at).getTime());
    return {
        data: letters,
        meta: {
            total: letters.length,
            page: 1,
            limit: 50,
            hasMore: false,
        },
    };
};
exports.listDemoLetters = listDemoLetters;
const getDemoLetter = (id) => { var _a; return (_a = demoLetters.get(id)) !== null && _a !== void 0 ? _a : null; };
exports.getDemoLetter = getDemoLetter;
const saveDemoLetter = (input) => {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _0, _1;
    const existing = input.id ? demoLetters.get(input.id) : null;
    const timestamp = nowIso();
    const letter = {
        id: (_a = existing === null || existing === void 0 ? void 0 : existing.id) !== null && _a !== void 0 ? _a : (0, uuid_1.uuidv4)(),
        context: input.context,
        department_id: (_c = (_b = input.department_id) !== null && _b !== void 0 ? _b : existing === null || existing === void 0 ? void 0 : existing.department_id) !== null && _c !== void 0 ? _c : 'demo-department',
        status: (_d = existing === null || existing === void 0 ? void 0 : existing.status) !== null && _d !== void 0 ? _d : 'DRAFT',
        content: input.content,
        created_by: (_e = existing === null || existing === void 0 ? void 0 : existing.created_by) !== null && _e !== void 0 ? _e : input.userId,
        created_at: (_f = existing === null || existing === void 0 ? void 0 : existing.created_at) !== null && _f !== void 0 ? _f : timestamp,
        updated_at: timestamp,
        title: (_h = (_g = input.title) !== null && _g !== void 0 ? _g : existing === null || existing === void 0 ? void 0 : existing.title) !== null && _h !== void 0 ? _h : null,
        job_reference: (_k = (_j = input.job_reference) !== null && _j !== void 0 ? _j : existing === null || existing === void 0 ? void 0 : existing.job_reference) !== null && _k !== void 0 ? _k : null,
        to_text: (_m = (_l = input.to_text) !== null && _l !== void 0 ? _l : existing === null || existing === void 0 ? void 0 : existing.to_text) !== null && _m !== void 0 ? _m : null,
        cc_text: (_p = (_o = input.cc_text) !== null && _o !== void 0 ? _o : existing === null || existing === void 0 ? void 0 : existing.cc_text) !== null && _p !== void 0 ? _p : null,
        subject: (_r = (_q = input.subject) !== null && _q !== void 0 ? _q : existing === null || existing === void 0 ? void 0 : existing.subject) !== null && _r !== void 0 ? _r : null,
        signature_name: (_t = (_s = input.signature_name) !== null && _s !== void 0 ? _s : existing === null || existing === void 0 ? void 0 : existing.signature_name) !== null && _t !== void 0 ? _t : null,
        signature_title: (_v = (_u = input.signature_title) !== null && _u !== void 0 ? _u : existing === null || existing === void 0 ? void 0 : existing.signature_title) !== null && _v !== void 0 ? _v : null,
        template_key: (_x = (_w = input.template_key) !== null && _w !== void 0 ? _w : existing === null || existing === void 0 ? void 0 : existing.template_key) !== null && _x !== void 0 ? _x : null,
        letter_tags: (_y = existing === null || existing === void 0 ? void 0 : existing.letter_tags) !== null && _y !== void 0 ? _y : [],
        letter_approver_assignments: (_z = existing === null || existing === void 0 ? void 0 : existing.letter_approver_assignments) !== null && _z !== void 0 ? _z : [],
        approval_summary: (_0 = existing === null || existing === void 0 ? void 0 : existing.approval_summary) !== null && _0 !== void 0 ? _0 : { pending: 0 },
        canApprove: (_1 = existing === null || existing === void 0 ? void 0 : existing.canApprove) !== null && _1 !== void 0 ? _1 : false,
    };
    demoLetters.set(letter.id, letter);
    return letter;
};
exports.saveDemoLetter = saveDemoLetter;
