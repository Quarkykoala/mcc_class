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
exports.initDatabase = initDatabase;
const promise_1 = __importDefault(require("mysql2/promise"));
const dotenv_1 = __importDefault(require("dotenv"));
const fs_1 = require("fs");
const path_1 = require("path");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const uuid_1 = require("./uuid");
dotenv_1.default.config({ path: (0, path_1.resolve)(__dirname, '../.env') });
function initDatabase() {
    return __awaiter(this, void 0, void 0, function* () {
        const host = process.env.MYSQL_HOST || 'localhost';
        const port = parseInt(process.env.MYSQL_PORT || '3306');
        const user = process.env.MYSQL_USER || 'root';
        const password = process.env.MYSQL_PASSWORD || '';
        const database = process.env.MYSQL_DATABASE || 'mcc_letters';
        console.log(`🔌 Connecting to MySQL at ${host}:${port}...`);
        // First connect without database to create it if needed
        const connection = yield promise_1.default.createConnection({
            host,
            port,
            user,
            password,
            multipleStatements: true,
        });
        try {
            // Create database if not exists
            console.log(`📦 Creating database '${database}' if not exists...`);
            yield connection.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
            // Use the database
            yield connection.query(`USE \`${database}\``);
            // Read and execute schema
            console.log('📋 Loading schema from mysql/schema.sql...');
            const schemaPath = (0, path_1.resolve)(__dirname, '../../../mysql/schema.sql');
            const schema = (0, fs_1.readFileSync)(schemaPath, 'utf-8');
            // Split by delimiter and execute each statement
            const statements = schema.split(';').filter(s => s.trim());
            for (const statement of statements) {
                if (statement.trim()) {
                    try {
                        yield connection.execute(statement);
                    }
                    catch (err) {
                        // Ignore duplicate key errors for existing tables
                        if (!err.message.includes('Duplicate key name') && !err.message.includes('already exists')) {
                            console.warn('  ⚠️ Statement warning:', err.message);
                        }
                    }
                }
            }
            console.log('✅ Database initialized successfully!');
            // Insert seed data if needed
            const [tables] = yield connection.execute('SHOW TABLES');
            if (Array.isArray(tables) && tables.length > 0) {
                console.log(`📊 Database has ${tables.length} tables.`);
            }
            const [departments] = yield connection.execute('SELECT id FROM departments LIMIT 1');
            let defaultDeptId = null;
            if (Array.isArray(departments) && departments.length === 0) {
                defaultDeptId = (0, uuid_1.uuidv4)();
                yield connection.execute('INSERT INTO departments (id, name, context) VALUES (?, ?, ?)', [
                    defaultDeptId,
                    'Operations',
                    'COMPANY'
                ]);
                console.log('✅ Seeded default department (Operations, COMPANY).');
            }
            else if (Array.isArray(departments) && departments.length > 0) {
                defaultDeptId = departments[0].id;
            }
            const [users] = yield connection.execute('SELECT id FROM users LIMIT 1');
            if (Array.isArray(users) && users.length === 0) {
                const demoEmail = process.env.DEMO_ADMIN_EMAIL || 'admin@mcc.local';
                const demoPassword = process.env.DEMO_ADMIN_PASSWORD || 'admin123';
                const demoUserId = (0, uuid_1.uuidv4)();
                const passwordHash = yield bcryptjs_1.default.hash(demoPassword, 10);
                yield connection.execute('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)', [
                    demoUserId,
                    demoEmail,
                    passwordHash
                ]);
                yield connection.execute('INSERT INTO user_roles (user_id, role) VALUES (?, ?), (?, ?), (?, ?)', [
                    demoUserId, 'ADMIN', demoUserId, 'APPROVER', demoUserId, 'ISSUER'
                ]);
                if (defaultDeptId) {
                    yield connection.execute('INSERT INTO user_departments (user_id, department_id) VALUES (?, ?)', [
                        demoUserId, defaultDeptId
                    ]);
                }
                console.log(`✅ Seeded demo admin user (${demoEmail}).`);
            }
        }
        catch (err) {
            if (err.code === 'ECONNREFUSED') {
                console.error('❌ Cannot connect to MySQL. Is it running?');
            }
            else if (err.code === 'ER_ACCESS_DENIED_ERROR') {
                console.error('❌ Access denied. Check MYSQL_USER and MYSQL_PASSWORD');
            }
            else {
                console.error('❌ Database initialization failed:', err.message);
            }
            process.exit(1);
        }
        finally {
            yield connection.end();
        }
    });
}
// Run if called directly
if (require.main === module) {
    initDatabase()
        .then(() => {
        console.log('✨ Done!');
        process.exit(0);
    })
        .catch(() => process.exit(1));
}
