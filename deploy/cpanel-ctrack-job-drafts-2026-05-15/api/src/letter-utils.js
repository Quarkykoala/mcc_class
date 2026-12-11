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
exports.generateIssuancePdf = exports.buildVerificationResponse = exports.buildContentHash = exports.normalizeTagIds = void 0;
const crypto_1 = __importDefault(require("crypto"));
const jspdf_1 = require("jspdf");
const qrcode_1 = __importDefault(require("qrcode"));
const normalizeTagIds = (tagIds) => {
    if (!Array.isArray(tagIds))
        return [];
    const cleaned = tagIds.filter((id) => typeof id === 'string' && id.trim().length > 0);
    return Array.from(new Set(cleaned)).sort();
};
exports.normalizeTagIds = normalizeTagIds;
const buildContentHash = ({ letterId, versionNumber, context, departmentId, tagIds, content }) => {
    const payload = {
        letter_id: letterId,
        version: versionNumber,
        context,
        department_id: departmentId,
        tag_ids: tagIds,
        content
    };
    return crypto_1.default.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
};
exports.buildContentHash = buildContentHash;
const latestApproval = (items) => {
    var _a;
    if (!items || items.length === 0)
        return null;
    return items.reduce((latest, current) => {
        if (!latest)
            return current;
        const latestTime = latest.approved_at ? Date.parse(latest.approved_at) : 0;
        const currentTime = current.approved_at ? Date.parse(current.approved_at) : 0;
        return currentTime >= latestTime ? current : latest;
    }, (_a = items[0]) !== null && _a !== void 0 ? _a : null);
};
const buildVerificationResponse = (record) => {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p;
    const letter = record.letters;
    const issuances = (_a = record.issuances) !== null && _a !== void 0 ? _a : [];
    const approvals = (_b = record.approvals) !== null && _b !== void 0 ? _b : [];
    const committeeApprovals = (_c = record.committee_approvals) !== null && _c !== void 0 ? _c : [];
    const issuance = issuances.length > 0 ? issuances[0] : null;
    if (letter.status === 'REVOKED') {
        return {
            valid: false,
            status: 'revoked',
            message: 'Document has been revoked.',
            document_details: {
                id: null,
                context: letter.context,
                department: (_d = letter.departments) === null || _d === void 0 ? void 0 : _d.name,
                status: letter.status,
                issued_at: (_e = issuance === null || issuance === void 0 ? void 0 : issuance.issued_at) !== null && _e !== void 0 ? _e : null,
                issued_by: (_f = issuance === null || issuance === void 0 ? void 0 : issuance.issued_by) !== null && _f !== void 0 ? _f : null,
                letter_number: (_g = letter.letter_number) !== null && _g !== void 0 ? _g : null,
                approved_by: null,
                approved_at: null,
                approved_via: null,
                committee_id: null,
                issuance_exists: false,
                version_number: record.version_number
            }
        };
    }
    const latestCommittee = latestApproval(committeeApprovals);
    const latestDirect = latestApproval(approvals);
    const latestCommitteeTime = (latestCommittee === null || latestCommittee === void 0 ? void 0 : latestCommittee.approved_at) ? Date.parse(latestCommittee.approved_at) : -1;
    const latestDirectTime = (latestDirect === null || latestDirect === void 0 ? void 0 : latestDirect.approved_at) ? Date.parse(latestDirect.approved_at) : -1;
    const useCommittee = latestCommittee && latestCommitteeTime >= latestDirectTime;
    const selectedApproval = useCommittee ? latestCommittee : latestDirect;
    return {
        valid: true,
        status: 'valid',
        document_details: {
            id: null,
            context: letter.context,
            department: (_h = letter.departments) === null || _h === void 0 ? void 0 : _h.name,
            status: letter.status,
            issued_at: (_j = issuance === null || issuance === void 0 ? void 0 : issuance.issued_at) !== null && _j !== void 0 ? _j : null,
            issued_by: (_k = issuance === null || issuance === void 0 ? void 0 : issuance.issued_by) !== null && _k !== void 0 ? _k : null,
            letter_number: (_l = letter.letter_number) !== null && _l !== void 0 ? _l : null,
            approved_by: (_m = selectedApproval === null || selectedApproval === void 0 ? void 0 : selectedApproval.approver_id) !== null && _m !== void 0 ? _m : null,
            approved_at: (_o = selectedApproval === null || selectedApproval === void 0 ? void 0 : selectedApproval.approved_at) !== null && _o !== void 0 ? _o : null,
            approved_via: selectedApproval
                ? (useCommittee ? 'COMMITTEE' : 'APPROVER')
                : null,
            committee_id: useCommittee ? (_p = selectedApproval === null || selectedApproval === void 0 ? void 0 : selectedApproval.committee_id) !== null && _p !== void 0 ? _p : null : null,
            issuance_exists: issuances.length > 0,
            version_number: record.version_number,
            approval_count: approvals.length,
            approvals: approvals.map((approval) => {
                var _a, _b;
                return ({
                    approver_id: (_a = approval.approver_id) !== null && _a !== void 0 ? _a : null,
                    approved_at: (_b = approval.approved_at) !== null && _b !== void 0 ? _b : null
                });
            }),
            committee_approval_count: committeeApprovals.length,
            committee_approvals: committeeApprovals.map((approval) => {
                var _a, _b, _c;
                return ({
                    approver_id: (_a = approval.approver_id) !== null && _a !== void 0 ? _a : null,
                    committee_id: (_b = approval.committee_id) !== null && _b !== void 0 ? _b : null,
                    approved_at: (_c = approval.approved_at) !== null && _c !== void 0 ? _c : null
                });
            })
        }
    };
};
exports.buildVerificationResponse = buildVerificationResponse;
const generateIssuancePdf = (_a) => __awaiter(void 0, [_a], void 0, function* ({ context, departmentName, content, contentHash, verificationUrl, issuedAt, letterNumber }) {
    const doc = new jspdf_1.jsPDF();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('Evidence-Backed Letter', 20, 20);
    if (letterNumber) {
        doc.setFontSize(12);
        doc.text(`Ref #${letterNumber}`, 150, 20);
    }
    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text(`Context: ${context}`, 20, 30);
    doc.text(`Department: ${departmentName}`, 20, 38);
    doc.text(`Issued: ${issuedAt.toISOString()}`, 20, 46);
    doc.text(`Hash: ${contentHash}`, 20, 54);
    doc.text('Content:', 20, 66);
    doc.text(doc.splitTextToSize(content, 170), 20, 74);
    const qrDataUrl = yield qrcode_1.default.toDataURL(verificationUrl, { width: 160, margin: 1 });
    doc.addImage(qrDataUrl, 'PNG', 150, 25, 40, 40);
    return doc.output('datauristring');
});
exports.generateIssuancePdf = generateIssuancePdf;
