"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.canTransition = void 0;
const transitions = {
    DRAFT: ['SUBMITTED'],
    SUBMITTED: ['APPROVED', 'REJECTED'],
    APPROVED: ['ISSUED'],
    REJECTED: [],
    ISSUED: ['REVOKED'],
    REVOKED: [],
};
const canTransition = (from, to) => {
    var _a, _b;
    return (_b = (_a = transitions[from]) === null || _a === void 0 ? void 0 : _a.includes(to)) !== null && _b !== void 0 ? _b : false;
};
exports.canTransition = canTransition;
