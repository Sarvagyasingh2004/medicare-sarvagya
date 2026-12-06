import fs from 'node:fs';
import { AppError } from '../../utils/AppError.js';
import * as service from './lab.service.js';
import { sendSuccess } from '../../utils/response.js';

// ---- catalogue
export async function listTests(req, res) {
  const { labTests, meta } = await service.listLabTests(req.user, req.validated.query);
  sendSuccess(res, { data: labTests, meta });
}
export async function createTest(req, res) {
  const test = await service.createLabTest(req.validated.body);
  sendSuccess(res, { status: 201, message: `${test.name} added`, data: test });
}
export async function updateTest(req, res) {
  const test = await service.updateLabTest(req.validated.params.id, req.validated.body);
  sendSuccess(res, { message: `${test.name} updated`, data: test });
}

// ---- bookings
export async function book(req, res) {
  const booking = await service.createBooking(req.user, req.validated.body);
  sendSuccess(res, {
    status: 201,
    message: `${booking.test.name} booked for ${booking.bookingDate} (booking #${booking.id})`,
    data: booking,
  });
}
export async function listBookings(req, res) {
  const { bookings, meta } = await service.listBookings(req.user, req.validated.query);
  sendSuccess(res, { data: bookings, meta });
}
export async function getBooking(req, res) {
  sendSuccess(res, { data: await service.getBooking(req.validated.params.id, req.user) });
}
export async function updateStatus(req, res) {
  const booking = await service.updateBookingStatus(req.validated.params.id, req.user, req.validated.body);
  sendSuccess(res, { message: `Status updated to ${booking.status}`, data: booking });
}

// The first bytes of a file ("magic number") tell what it really is.
// The browser's declared type can be faked, these bytes can't.
const SIGNATURES = {
  'application/pdf': [0x25, 0x50, 0x44, 0x46],        // %PDF
  'image/png': [0x89, 0x50, 0x4e, 0x47],              // .PNG
  'image/jpeg': [0xff, 0xd8, 0xff],
};

async function assertRealFileType(file) {
  const handle = await fs.promises.open(file.path, 'r');
  try {
    const { buffer } = await handle.read(Buffer.alloc(8), 0, 8, 0);
    const expected = SIGNATURES[file.mimetype] ?? [];
    if (!expected.length || !expected.every((byte, i) => buffer[i] === byte)) {
      throw AppError.badRequest('File content does not match its type - upload a real PDF, PNG or JPG');
    }
  } finally {
    await handle.close();
  }
}

export async function uploadReport(req, res) {
  try {
    if (req.file) await assertRealFileType(req.file); // "no file" is reported by the service
    const booking = await service.attachReport(req.validated.params.id, req.user, req.file);
    sendSuccess(res, { message: 'Report uploaded. Status: REPORT_READY', data: booking });
  } catch (err) {
    // The file is already on disk if the booking check failed - remove it
    if (req.file) fs.promises.unlink(req.file.path).catch(() => {});
    throw err;
  }
}

export async function downloadReport(req, res) {
  const { filePath, downloadName } = await service.getReportFile(req.validated.params.id, req.user);
  res.download(filePath, downloadName); // sets Content-Disposition: attachment
}
