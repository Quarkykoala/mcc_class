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
exports.pickExistingColumns = exports.tableHasColumn = exports.getTableColumns = void 0;
const db_1 = require("./db");
const tableColumnCache = new Map();
const getTableColumns = (tableName) => __awaiter(void 0, void 0, void 0, function* () {
    const cached = tableColumnCache.get(tableName);
    if (cached) {
        return cached;
    }
    const rows = yield (0, db_1.query)(`SELECT COLUMN_NAME
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`, [tableName]);
    const columns = new Set(rows.map((row) => row.COLUMN_NAME));
    tableColumnCache.set(tableName, columns);
    return columns;
});
exports.getTableColumns = getTableColumns;
const tableHasColumn = (tableName, columnName) => __awaiter(void 0, void 0, void 0, function* () {
    const columns = yield (0, exports.getTableColumns)(tableName);
    return columns.has(columnName);
});
exports.tableHasColumn = tableHasColumn;
const pickExistingColumns = (tableName, columnNames) => __awaiter(void 0, void 0, void 0, function* () {
    const columns = yield (0, exports.getTableColumns)(tableName);
    return columnNames.filter((columnName) => columns.has(columnName));
});
exports.pickExistingColumns = pickExistingColumns;
