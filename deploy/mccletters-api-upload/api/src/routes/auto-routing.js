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
exports.autoRoutingRoutes = void 0;
const express_1 = require("express");
const db_1 = require("../db");
const roles_1 = require("../auth/roles");
const autoRoutingRoutes = () => {
    const router = (0, express_1.Router)();
    router.get('/auto-routing-rules', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        try {
            if (!(0, roles_1.isAdmin)(req))
                return res.status(403).json({ error: 'Admin role required.' });
            const rows = yield (0, db_1.query)(`SELECT r.*, d.name as dept_name, t.name as tag_name
                 FROM auto_routing_rules r
                 LEFT JOIN departments d ON r.department_id = d.id
                 LEFT JOIN tags t ON r.tag_id = t.id
                 ORDER BY r.created_at DESC`);
            const data = rows.map((r) => (Object.assign(Object.assign({}, r), { departments: r.dept_name ? { name: r.dept_name } : null, tags: r.tag_name ? { name: r.tag_name } : null })));
            res.json(data);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    return router;
};
exports.autoRoutingRoutes = autoRoutingRoutes;
