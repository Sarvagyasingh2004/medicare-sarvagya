import fs from 'node:fs';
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

export async function uploadReport(req, res) {
  try {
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
