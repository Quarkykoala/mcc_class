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
exports.verifyApproverRole = verifyApproverRole;
const db_1 = require("./db");
function verifyApproverRole(userId) {
    return __awaiter(this, void 0, void 0, function* () {
        if (!userId)
            return false;
        try {
            const userRoles = yield (0, db_1.query)('SELECT role FROM user_roles WHERE user_id = ?', [userId]);
            if (!userRoles || userRoles.length === 0) {
                return false;
            }
            const allowedRoles = ['APPROVER', 'ADMIN'];
            return userRoles.some((r) => allowedRoles.includes(r.role));
        }
        catch (error) {
            console.error('Error fetching user roles:', error);
            return false;
        }
    });
}
