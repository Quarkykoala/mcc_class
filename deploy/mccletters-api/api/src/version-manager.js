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
exports.handleLetterVersionUpdate = void 0;
const crypto_1 = __importDefault(require("crypto"));
const db_1 = require("./db");
const uuid_1 = require("./uuid");
const handleLetterVersionUpdate = (letterId, content, createdBy) => __awaiter(void 0, void 0, void 0, function* () {
    // 1. Get current max version
    const latest = yield (0, db_1.queryOne)('SELECT version_number FROM letter_versions WHERE letter_id = ? ORDER BY version_number DESC LIMIT 1', [letterId]);
    const currentVersion = latest ? latest.version_number : 0;
    const nextVersion = currentVersion + 1;
    // 2. Calculate Hash
    const contentHash = crypto_1.default.createHash('sha256').update(content).digest('hex');
    // 3. Insert new version
    const versionId = (0, uuid_1.uuidv4)();
    yield (0, db_1.execute)('INSERT INTO letter_versions (id, letter_id, version_number, content, content_hash, created_by) VALUES (?, ?, ?, ?, ?, ?)', [versionId, letterId, nextVersion, content, contentHash, createdBy]);
    return { version: nextVersion, hash: contentHash };
});
exports.handleLetterVersionUpdate = handleLetterVersionUpdate;
