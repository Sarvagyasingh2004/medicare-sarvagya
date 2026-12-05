// Download a protected file (lab reports) through the API.
//
// Why not just <a href="http://localhost:4000/api/lab-bookings/1/report">?
// A plain link doesn't send our login token, so the API would answer 401.
// Instead we fetch the file with axios (the token is added automatically),
// turn it into a temporary in-browser URL and "click" a hidden link.
//
//   await downloadFile('/lab-bookings/1/report', 'Report.pdf');
import api, { getErrorMessage } from '../api/client';

const EXT = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg' };

// Content-Disposition: attachment; filename="MediCare-Report-1-Lipid-Profile.pdf"
function fileNameFrom(header) {
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(header || '');
  return match ? decodeURIComponent(match[1]) : null;
}

export async function downloadFile(path, fallbackName = 'download') {
  try {
    const res = await api.get(path, { responseType: 'blob' });
    const name = fileNameFrom(res.headers['content-disposition'])
      ?? `${fallbackName}.${EXT[res.data.type] ?? 'bin'}`;
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000); // free the memory
    return name;
  } catch (err) {
    // With responseType 'blob' an error body is a Blob too - read the JSON
    // inside so the user sees the real message ("Report is not ready yet").
    let message = getErrorMessage(err);
    const data = err.response?.data;
    if (data instanceof Blob) {
      try {
        message = JSON.parse(await data.text()).message || message;
      } catch {
        // not JSON - keep the general message
      }
    }
    throw new Error(message);
  }
}
