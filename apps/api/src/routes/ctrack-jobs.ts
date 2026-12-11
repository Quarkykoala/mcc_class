import { Router } from 'express';
import mysql from 'mysql2/promise';
import { getCTrackDbConfig, normalizeDbSuffix } from '../ctrack-auth';

type CompanyRow = {
    companyid: number;
    companycode: string;
    companyname: string;
    databasename: string;
};

type ImportJobRow = {
    JobNumber: string;
    forwjobno: string;
    Importer: string;
    Consignor: string;
    Invoiceno: string;
    Invoicedate: string;
    beno: string;
    bedate: string;
    PortofOrigin: string;
    Country: string;
    productdesc: string;
    hblhawbno: string;
    mblmawbno: string;
    vesselflightno: string;
    voyageno: string;
};

type ExportJobRow = {
    JobNumber: string;
    forwjobno: string;
    Exporter: string;
    consignee: string;
    Invoiceno: string;
    Invoicedate: string;
    SBNumber: string;
    SBDate: string;
    PortofDestination: string;
    prodectdesc: string;
    blno: string;
    VesselFlightno: string;
    Voyage: string;
};

const masterDatabase = () => process.env.CTRACK_MASTER_DATABASE || 'trakitso_mccdata';
const companyDatabase = (suffix: string) => `trakitso_${normalizeDbSuffix(suffix)}`;
const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const jobReferenceFor = (jobNumber: string, forwJobNo: string) => text(jobNumber) || text(forwJobNo);

const withCTrackConnection = async <T>(database: string, callback: (conn: mysql.Connection) => Promise<T>) => {
    const conn = await mysql.createConnection(getCTrackDbConfig(database));
    try {
        return await callback(conn);
    } finally {
        await conn.end();
    }
};

const normalizeImportJob = (row: ImportJobRow) => {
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

const normalizeExportJob = (row: ExportJobRow) => {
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

export const ctrackJobsRoutes = () => {
    const router = Router();

    router.get('/ctrack/companies', async (_req, res, next) => {
        try {
            const companies = await withCTrackConnection(masterDatabase(), async (conn) => {
                const [rows] = await conn.execute<(CompanyRow & mysql.RowDataPacket)[]>(
                    `SELECT companyid, companycode, companyname, databasename
                     FROM companydetails
                     WHERE isactive = 1
                     ORDER BY companyname ASC
                     LIMIT 500`
                );
                return rows.map((row) => ({
                    id: row.companyid,
                    companycode: row.companycode,
                    companyname: row.companyname,
                    databasename: row.databasename,
                }));
            });
            res.json(companies);
        } catch (err) {
            next(err);
        }
    });

    router.get('/ctrack/jobs/lookup', async (req, res, next) => {
        try {
            const databasename = String(req.query.databasename || '');
            const jobType = String(req.query.jobType || '');
            const jobNumber = String(req.query.jobNumber || '').trim();

            if (!databasename || !jobNumber || !['Import', 'Export'].includes(jobType)) {
                return res.status(400).json({ error: 'databasename, jobType, and jobNumber are required.' });
            }

            const job = await withCTrackConnection(companyDatabase(databasename), async (conn) => {
                if (jobType === 'Import') {
                    const [rows] = await conn.execute<(ImportJobRow & mysql.RowDataPacket)[]>(
                        `SELECT JobNumber, forwjobno, Importer, Consignor, Invoiceno, Invoicedate,
                                beno, bedate, PortofOrigin, Country, productdesc, hblhawbno,
                                mblmawbno, vesselflightno, voyageno
                         FROM importmcc
                         WHERE JobNumber = ? OR forwjobno = ?
                         ORDER BY id DESC
                         LIMIT 1`,
                        [jobNumber, jobNumber]
                    );
                    return rows[0] ? normalizeImportJob(rows[0]) : null;
                }

                const [rows] = await conn.execute<(ExportJobRow & mysql.RowDataPacket)[]>(
                    `SELECT JobNumber, forwjobno, Exporter, consignee, Invoiceno, Invoicedate,
                            SBNumber, SBDate, PortofDestination, prodectdesc, blno,
                            VesselFlightno, Voyage
                     FROM mccjobno1
                     WHERE JobNumber = ? OR forwjobno = ?
                     ORDER BY id DESC
                     LIMIT 1`,
                    [jobNumber, jobNumber]
                );
                return rows[0] ? normalizeExportJob(rows[0]) : null;
            });

            if (!job) {
                return res.status(404).json({ error: 'No CTrack job found for that company and job number.' });
            }

            return res.json(job);
        } catch (err) {
            next(err);
        }
    });

    return router;
};
