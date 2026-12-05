// File upload settings for lab reports (multer).
//
// Reports are medical data, so they are NOT served as public static files.
// They are only downloadable through GET /api/lab-bookings/:id/report,
// which checks that the logged-in user is allowed to see that report.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { AppError } from '../utils/AppError.js';

export const REPORTS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads/reports');
fs.mkdirSync(REPORTS_DIR, { recursive: true });

const ALLOWED = {
  'application/pdf': '.pdf',
  'image/png': '.png',
  'image/jpeg': '.jpg',
};
export const MAX_REPORT_SIZE_MB = 5;

export const reportUpload = multer({
  storage: multer.diskStorage({
    destination: REPORTS_DIR,
    // Never use the uploaded file name (it could contain "../" or clash):
    // generate our own random name, keep only a safe extension.
    filename: (req, file, cb) => {
      const name = `lab-${req.params.id}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ALLOWED[file.mimetype]}`;
      cb(null, name);
    },
  }),
  limits: { fileSize: MAX_REPORT_SIZE_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED[file.mimetype]) cb(null, true);
    else cb(AppError.badRequest('Report must be a PDF, PNG or JPG file'));
  },
}).single('report'); // form field name: "report"

// '/uploads/reports/lab-5-123.pdf' -> absolute path inside REPORTS_DIR.
// path.basename() strips any folders, so a bad value can't escape the folder.
export function reportFilePath(reportUrl) {
  return path.join(REPORTS_DIR, path.basename(reportUrl));
}
