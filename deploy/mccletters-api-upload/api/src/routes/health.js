"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.healthRoutes = void 0;
const express_1 = require("express");
const healthRoutes = () => {
    const router = (0, express_1.Router)();
    router.get('/health', (_req, res) => {
        res.json({ status: 'ok', timestamp: new Date().toISOString(), service: 'mcc-issuance-api' });
    });
    return router;
};
exports.healthRoutes = healthRoutes;
