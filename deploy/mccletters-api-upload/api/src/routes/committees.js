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
exports.committeesRoutes = void 0;
const express_1 = require("express");
const db_1 = require("../db");
const committeesRoutes = () => {
    const router = (0, express_1.Router)();
    router.get('/committees', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        try {
            const context = typeof req.query.context === 'string' ? req.query.context : null;
            const conditions = [];
            const params = [];
            if (context) {
                conditions.push('context = ?');
                params.push(String(context));
            }
            const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
            const data = yield (0, db_1.query)(`SELECT * FROM committees ${where}`, params);
            res.json(data);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    }));
    return router;
};
exports.committeesRoutes = committeesRoutes;
