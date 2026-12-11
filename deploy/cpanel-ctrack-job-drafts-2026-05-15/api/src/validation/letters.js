"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deadlineSchema = exports.demoCleanupSchema = exports.emailLinkSchema = exports.acknowledgeSchema = exports.reprintSchema = exports.printSchema = exports.issueSchema = exports.rejectSchema = exports.approveSchema = exports.routingSchema = exports.createOrUpdateLetterSchema = void 0;
const zod_1 = require("zod");
const shared_constants_1 = require("../shared-constants");
const uuid = zod_1.z.string().uuid();
const uuidOrEmpty = zod_1.z.union([uuid, zod_1.z.literal('')]).optional().nullable();
exports.createOrUpdateLetterSchema = zod_1.z.object({
    id: uuid.optional(),
    context: zod_1.z.string().min(1).optional(),
    tag_ids: zod_1.z.array(zod_1.z.string()).optional(),
    content: zod_1.z.string().min(1),
    title: zod_1.z.string().optional().nullable(),
    job_reference: zod_1.z.string().optional().nullable(),
    to_text: zod_1.z.string().optional().nullable(),
    cc_text: zod_1.z.string().optional().nullable(),
    subject: zod_1.z.string().optional().nullable(),
    signature_name: zod_1.z.string().optional().nullable(),
    signature_title: zod_1.z.string().optional().nullable(),
    template_key: zod_1.z.string().optional().nullable(),
    source_metadata: zod_1.z.record(zod_1.z.unknown()).optional(),
    department_id: uuidOrEmpty,
    committee_id: uuidOrEmpty,
});
exports.routingSchema = zod_1.z.object({
    tag_ids: zod_1.z.array(zod_1.z.string()).optional(),
    cc_approver_ids: zod_1.z.array(zod_1.z.string()).optional(),
    approval_mode: zod_1.z.enum(shared_constants_1.APPROVAL_MODES).optional(),
});
exports.approveSchema = zod_1.z.object({
    comment: zod_1.z.string().optional().nullable(),
});
exports.rejectSchema = zod_1.z.object({
    reason: zod_1.z.string().min(1),
});
exports.issueSchema = zod_1.z.object({
    channel: zod_1.z.string().optional(),
    printer_id: zod_1.z.string().optional(),
});
exports.printSchema = zod_1.z.object({
    printer_id: zod_1.z.string().optional(),
});
exports.reprintSchema = zod_1.z.object({
    reason: zod_1.z.string().min(1),
});
exports.acknowledgeSchema = zod_1.z.object({
    letter_id: uuid,
    job_reference: zod_1.z.string().optional().nullable(),
    file_url: zod_1.z.string().min(1),
});
exports.emailLinkSchema = zod_1.z.object({
    letter_id: uuid.optional().nullable(),
    job_reference: zod_1.z.string().optional().nullable(),
    sender: zod_1.z.string().optional().nullable(),
    subject: zod_1.z.string().optional().nullable(),
    body_excerpt: zod_1.z.string().optional().nullable(),
    received_at: zod_1.z.string().optional().nullable(),
});
exports.demoCleanupSchema = zod_1.z.object({
    dry_run: zod_1.z.boolean().optional(),
});
exports.deadlineSchema = zod_1.z.object({
    approver_ids: zod_1.z.array(uuid).min(1),
    due_at: zod_1.z.string().min(1),
});
