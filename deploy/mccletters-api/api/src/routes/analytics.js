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
exports.analyticsRoutes = void 0;
const express_1 = require("express");
const db_1 = require("../db");
const analyticsRoutes = () => {
    const router = (0, express_1.Router)();
    router.get('/analytics/summary', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        try {
            const { context, department_id } = req.query;
            const conditions = [];
            const params = [];
            if (context) {
                conditions.push('context = ?');
                params.push(String(context));
            }
            if (department_id) {
                conditions.push('department_id = ?');
                params.push(String(department_id));
            }
            const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
            const letters = yield (0, db_1.query)(`SELECT status, department_id, created_at, context FROM letters ${where}`, params);
            const statusCounts = {};
            const deptCounts = {};
            for (const l of letters) {
                statusCounts[l.status] = (statusCounts[l.status] || 0) + 1;
                if (l.department_id)
                    deptCounts[l.department_id] = (deptCounts[l.department_id] || 0) + 1;
            }
            const departments = yield (0, db_1.query)('SELECT id, name FROM departments');
            const deptMap = new Map(departments.map((d) => [d.id, d.name]));
            const deptSummary = Object.entries(deptCounts).map(([id, count]) => ({
                department_id: id,
                department_name: deptMap.get(id) || 'Unknown',
                count
            }));
            res.json({ total_letters: letters.length, by_status: statusCounts, by_department: deptSummary, avg_approval_time_hours: 0 });
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    return router;
};
exports.analyticsRoutes = analyticsRoutes;
