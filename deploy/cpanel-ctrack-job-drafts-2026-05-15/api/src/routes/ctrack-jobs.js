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
exports.ctrackJobsRoutes = void 0;
const express_1 = require("express");
const promise_1 = __importDefault(require("mysql2/promise"));
const ctrack_auth_1 = require("../ctrack-auth");
const masterDatabase = () => process.env.CTRACK_MASTER_DATABASE || 'trakitso_mccdata';
const companyDatabase = (suffix) => `trakitso_${(0, ctrack_auth_1.normalizeDbSuffix)(suffix)}`;
const text = (value) => typeof value === 'string' ? value.trim() : '';
const jobReferenceFor = (jobNumber, forwJobNo) => text(jobNumber) || text(forwJobNo);
const withCTrackConnection = (database, callback) => __awaiter(void 0, void 0, void 0, function* () {
    const conn = yield promise_1.default.createConnection((0, ctrack_auth_1.getCTrackDbConfig)(database));
    try {
        return yield callback(conn);
    }
    finally {
        yield conn.end();
    }
});
const normalizeImportJob = (row) => {
    const jobReference = jobReferenceFor(row.JobNumber, row.forwjobno);
    const importer = text(row.Importer);
    const consignor = text(row.Consignor);
    const invoice = text(row.Invoiceno);
    const beNumber = text(row.beno);
    return {
        job_reference: jobReference,
        title: jobReference ? `Import job ${jobReference}` : 'Import job letter',
        subject: jobReference ? `Import job ${jobReference}` : 'Import job',
        to_text: importer,
        content: [
            'Dear Sir/Madam,',
            '',
            `This letter is regarding import job ${jobReference || '-'}.`,
            importer ? `Importer: ${importer}` : '',
            consignor ? `Consignor: ${consignor}` : '',
            invoice ? `Invoice No.: ${invoice}${text(row.Invoicedate) ? ` dated ${text(row.Invoicedate)}` : ''}` : '',
            beNumber ? `Bill of Entry: ${beNumber}${text(row.bedate) ? ` dated ${text(row.bedate)}` : ''}` : '',
            text(row.PortofOrigin) ? `Port of Origin: ${text(row.PortofOrigin)}` : '',
            text(row.Country) ? `Country: ${text(row.Country)}` : '',
            text(row.productdesc) ? `Product: ${text(row.productdesc)}` : '',
            text(row.hblhawbno) ? `HBL/HAWB: ${text(row.hblhawbno)}` : '',
            text(row.mblmawbno) ? `MBL/MAWB: ${text(row.mblmawbno)}` : '',
            text(row.vesselflightno) ? `Vessel/Flight: ${text(row.vesselflightno)}${text(row.voyageno) ? ` / ${text(row.voyageno)}` : ''}` : '',
            '',
            'Kindly do the needful.',
        ].filter((line) => line.length > 0).join('\n'),
        source: {
            type: 'Import',
            party_name: importer,
            counterparty_name: consignor,
        },
    };
};
const normalizeExportJob = (row) => {
    const jobReference = jobReferenceFor(row.JobNumber, row.forwjobno);
    const exporter = text(row.Exporter);
    const consignee = text(row.consignee);
    const invoice = text(row.Invoiceno);
    const sbNumber = text(row.SBNumber);
    return {
        job_reference: jobReference,
        title: jobReference ? `Export job ${jobReference}` : 'Export job letter',
        subject: jobReference ? `Export job ${jobReference}` : 'Export job',
        to_text: exporter,
        content: [
            'Dear Sir/Madam,',
            '',
            `This letter is regarding export job ${jobReference || '-'}.`,
            exporter ? `Exporter: ${exporter}` : '',
            consignee ? `Consignee: ${consignee}` : '',
            invoice ? `Invoice No.: ${invoice}${text(row.Invoicedate) ? ` dated ${text(row.Invoicedate)}` : ''}` : '',
            sbNumber ? `Shipping Bill: ${sbNumber}${text(row.SBDate) ? ` dated ${text(row.SBDate)}` : ''}` : '',
            text(row.PortofDestination) ? `Port of Destination: ${text(row.PortofDestination)}` : '',
            text(row.prodectdesc) ? `Product: ${text(row.prodectdesc)}` : '',
            text(row.blno) ? `BL No.: ${text(row.blno)}` : '',
            text(row.VesselFlightno) ? `Vessel/Flight: ${text(row.VesselFlightno)}${text(row.Voyage) ? ` / ${text(row.Voyage)}` : ''}` : '',
            '',
            'Kindly do the needful.',
        ].filter((line) => line.length > 0).join('\n'),
        source: {
            type: 'Export',
            party_name: exporter,
            counterparty_name: consignee,
        },
    };
};
const ctrackJobsRoutes = () => {
    const router = (0, express_1.Router)();
    router.get('/ctrack/companies', (_req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
        try {
            const companies = yield withCTrackConnection(masterDatabase(), (conn) => __awaiter(void 0, void 0, void 0, function* () {
                const [rows] = yield conn.execute(`SELECT companyid, companycode, companyname, databasename
                     FROM companydetails
                     WHERE isactive = 1
                     ORDER BY companyname ASC
                     LIMIT 500`);
                return rows.map((row) => ({
                    id: row.companyid,
                    companycode: row.companycode,
                    companyname: row.companyname,
                    databasename: row.databasename,
                }));
            }));
            res.json(companies);
        }
        catch (err) {
            next(err);
        }
    }));
    router.get('/ctrack/jobs/lookup', (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
        try {
            const databasename = String(req.query.databasename || '');
            const jobType = String(req.query.jobType || '');
            const jobNumber = String(req.query.jobNumber || '').trim();
            if (!databasename || !jobNumber || !['Import', 'Export'].includes(jobType)) {
                return res.status(400).json({ error: 'databasename, jobType, and jobNumber are required.' });
            }
            const job = yield withCTrackConnection(companyDatabase(databasename), (conn) => __awaiter(void 0, void 0, void 0, function* () {
                if (jobType === 'Import') {
                    const [rows] = yield conn.execute(`SELECT JobNumber, forwjobno, Importer, Consignor, Invoiceno, Invoicedate,
                                beno, bedate, PortofOrigin, Country, productdesc, hblhawbno,
                                mblmawbno, vesselflightno, voyageno
                         FROM importmcc
                         WHERE JobNumber = ? OR forwjobno = ?
                         ORDER BY id DESC
                         LIMIT 1`, [jobNumber, jobNumber]);
                    return rows[0] ? normalizeImportJob(rows[0]) : null;
                }
                const [rows] = yield conn.execute(`SELECT JobNumber, forwjobno, Exporter, consignee, Invoiceno, Invoicedate,
                            SBNumber, SBDate, PortofDestination, prodectdesc, blno,
                            VesselFlightno, Voyage
                     FROM mccjobno1
                     WHERE JobNumber = ? OR forwjobno = ?
                     ORDER BY id DESC
                     LIMIT 1`, [jobNumber, jobNumber]);
                return rows[0] ? normalizeExportJob(rows[0]) : null;
            }));
            if (!job) {
                return res.status(404).json({ error: 'No CTrack job found for that company and job number.' });
            }
            return res.json(job);
        }
        catch (err) {
            next(err);
        }
    }));
    return router;
};
exports.ctrackJobsRoutes = ctrackJobsRoutes;
