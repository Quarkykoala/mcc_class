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
exports.pool = void 0;
exports.query = query;
exports.queryOne = queryOne;
exports.execute = execute;
exports.transaction = transaction;
exports.queryWithConn = queryWithConn;
exports.queryOneWithConn = queryOneWithConn;
exports.executeWithConn = executeWithConn;
const promise_1 = __importDefault(require("mysql2/promise"));
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = require("path");
dotenv_1.default.config({ path: (0, path_1.resolve)(__dirname, '../.env') });
const pool = promise_1.default.createPool({
    host: process.env.MYSQL_HOST || 'localhost',
    port: parseInt(process.env.MYSQL_PORT || '3306'),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'mcc_letters',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: 'utf8mb4',
});
exports.pool = pool;
function query(sql, params) {
    return __awaiter(this, void 0, void 0, function* () {
        try {
            const [rows] = yield pool.query(sql, params !== null && params !== void 0 ? params : []);
            return rows;
        }
        catch (err) {
            if (process.env.DEMO_MODE === 'true') {
                console.log(`🏗️ Demo mode mock for SQL: ${sql.substring(0, 50)}...`);
                // Basic mocking logic for Demo Mode
                if (sql.includes('FROM letters'))
                    return [];
                if (sql.includes('FROM departments'))
                    return [{ id: '1', name: 'Operations' }];
                if (sql.includes('FROM user_roles'))
                    return [{ role: 'ADMIN' }];
                return [];
            }
            throw err;
        }
    });
}
function queryOne(sql, params) {
    return __awaiter(this, void 0, void 0, function* () {
        try {
            const rows = yield query(sql, params);
            return rows.length > 0 ? rows[0] : null;
        }
        catch (err) {
            if (process.env.DEMO_MODE === 'true')
                return null;
            throw err;
        }
    });
}
function execute(sql, params) {
    return __awaiter(this, void 0, void 0, function* () {
        const [result] = yield pool.query(sql, params !== null && params !== void 0 ? params : []);
        return result;
    });
}
function transaction(fn) {
    return __awaiter(this, void 0, void 0, function* () {
        const conn = yield pool.getConnection();
        yield conn.beginTransaction();
        try {
            const result = yield fn(conn);
            yield conn.commit();
            return result;
        }
        catch (err) {
            yield conn.rollback();
            throw err;
        }
        finally {
            conn.release();
        }
    });
}
function queryWithConn(conn, sql, params) {
    return __awaiter(this, void 0, void 0, function* () {
        const [rows] = yield conn.query(sql, params !== null && params !== void 0 ? params : []);
        return rows;
    });
}
function queryOneWithConn(conn, sql, params) {
    return __awaiter(this, void 0, void 0, function* () {
        const rows = yield queryWithConn(conn, sql, params);
        return rows.length > 0 ? rows[0] : null;
    });
}
function executeWithConn(conn, sql, params) {
    return __awaiter(this, void 0, void 0, function* () {
        const [result] = yield conn.query(sql, params !== null && params !== void 0 ? params : []);
        return result;
    });
}
exports.default = { query, queryOne, execute, transaction, queryWithConn, queryOneWithConn, executeWithConn, pool };
