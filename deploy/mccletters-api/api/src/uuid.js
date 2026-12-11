"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.uuidv4 = void 0;
const crypto_1 = require("crypto");
const uuidv4 = () => (0, crypto_1.randomUUID)();
exports.uuidv4 = uuidv4;
