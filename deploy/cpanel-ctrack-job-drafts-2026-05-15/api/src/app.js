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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.app = void 0;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = require("path");
const auth_routes_1 = __importDefault(require("./auth-routes"));
const auth_middleware_1 = require("./auth-middleware");
const public_1 = require("./routes/public");
const approvals_1 = require("./routes/approvals");
const letters_1 = require("./routes/letters");
const reprints_1 = require("./routes/reprints");
const acknowledgements_1 = require("./routes/acknowledgements");
const email_links_1 = require("./routes/email-links");
const audit_1 = require("./routes/audit");
const committees_1 = require("./routes/committees");
const tags_admin_1 = require("./routes/tags-admin");
const analytics_1 = require("./routes/analytics");
const attachments_1 = require("./routes/attachments");
const auto_routing_1 = require("./routes/auto-routing");
const health_1 = require("./routes/health");
const ctrack_jobs_1 = require("./routes/ctrack-jobs");
const ctrack_auth_1 = require("./ctrack-auth");
dotenv_1.default.config({ path: (0, path_1.resolve)(__dirname, '../.env') });
const app = (0, express_1.default)();
exports.app = app;
const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
const allowedOrigins = process.env.CLIENT_URL
    ? (process.env.NODE_ENV === 'production'
        ? [process.env.CLIENT_URL]
        : [process.env.CLIENT_URL, 'http://localhost:5173', 'http://127.0.0.1:5173'])
    : '*';
app.set('trust proxy', true);
const corsOptions = {
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-verify-key', 'ngrok-skip-browser-warning']
};
app.use((0, cors_1.default)(corsOptions));
app.options('*', (0, cors_1.default)(corsOptions));
app.use(express_1.default.urlencoded({ extended: true, limit: '64kb' }));
app.use(express_1.default.json({ limit: '12mb' }));
const ctrackHandoffHandler = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const session = yield (0, ctrack_auth_1.authenticateCTrackPost)((_a = req.body) !== null && _a !== void 0 ? _a : {});
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send((0, ctrack_auth_1.renderCTrackHandoffPage)(session));
    }
    catch (err) {
        next(err);
    }
});
app.post('/', ctrackHandoffHandler);
app.post('/api/ctrack/handoff', ctrackHandoffHandler);
app.get('/', (_req, res) => {
    res.send(`API is running. Use <a href="${clientUrl}">${clientUrl}</a> for the web app.`);
});
// Public routes
app.use((0, public_1.publicRoutes)());
app.use((0, health_1.healthRoutes)());
// Auth routes before middleware
app.use('/api', auth_routes_1.default);
// Authenticated routes
app.use((0, auth_middleware_1.authMiddleware)());
app.use('/api', (0, approvals_1.approvalsRoutes)());
app.use('/api', (0, letters_1.lettersRoutes)());
app.use('/api', (0, reprints_1.reprintsRoutes)());
app.use('/api', (0, acknowledgements_1.acknowledgementsRoutes)());
app.use('/api', (0, email_links_1.emailLinksRoutes)());
app.use('/api', (0, audit_1.auditRoutes)());
app.use('/api', (0, committees_1.committeesRoutes)());
app.use('/api', (0, tags_admin_1.tagsAdminRoutes)());
app.use('/api', (0, analytics_1.analyticsRoutes)());
app.use('/api', (0, attachments_1.attachmentsRoutes)());
app.use('/api', (0, auto_routing_1.autoRoutingRoutes)());
app.use('/api', (0, ctrack_jobs_1.ctrackJobsRoutes)());
app.use((err, req, res, _next) => {
    console.error('🔥 Global error caught:', err);
    res.status(500).json({ error: err.message || 'Internal Server Error' });
});
