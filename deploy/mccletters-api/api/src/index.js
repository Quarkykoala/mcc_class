"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = require("path");
const app_1 = require("./app");
dotenv_1.default.config({ path: (0, path_1.resolve)(__dirname, '../.env') });
const port = process.env.PORT || 3000;
if (require.main === module) {
    app_1.app.listen(port, () => {
        console.log(`API server running on http://localhost:${port}`);
    });
}
exports.default = app_1.app;
