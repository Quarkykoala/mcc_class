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
exports.getDepartments = getDepartments;
exports.getTags = getTags;
exports.clearMasterListCache = clearMasterListCache;
const db_1 = require("../db");
const ttl_cache_1 = require("../cache/ttl-cache");
const cache = new ttl_cache_1.TtlCache(30000);
const buildKey = (prefix, context) => `${prefix}:${context !== null && context !== void 0 ? context : 'all'}`;
function getDepartments(context) {
    return __awaiter(this, void 0, void 0, function* () {
        const key = buildKey('departments', context);
        const cached = cache.get(key);
        if (cached)
            return cached;
        const conditions = [];
        const params = [];
        if (context) {
            conditions.push('context = ?');
            params.push(String(context));
        }
        const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        const rows = yield (0, db_1.query)(`SELECT * FROM departments ${where}`, params);
        cache.set(key, rows);
        return rows;
    });
}
function getTags(context) {
    return __awaiter(this, void 0, void 0, function* () {
        const key = buildKey('tags', context);
        const cached = cache.get(key);
        if (cached)
            return cached;
        const conditions = [];
        const params = [];
        if (context) {
            conditions.push('context = ?');
            params.push(String(context));
        }
        const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        const rows = yield (0, db_1.query)(`SELECT * FROM tags ${where}`, params);
        cache.set(key, rows);
        return rows;
    });
}
function clearMasterListCache() {
    cache.clear();
}
