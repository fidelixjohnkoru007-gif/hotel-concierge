const { google } = require('googleapis');

const roomDefaults = [
  ['Standard Room', 45000],
  ['Deluxe Room', 75000],
  ['Executive Suite', 120000],
  ['Presidential Suite', 250000]
];

const tabHeaders = {
  Rooms: ['Room', 'Price'],
  Bookings: ['Booking ID', 'Phone', 'Room', 'Check-in', 'Check-out', 'Full Name', 'Age', 'Gender', 'Country', 'Email', 'Amount', 'Status', 'Payment Reference', 'Created At'],
  Chats: ['Phone', 'Step', 'Data', 'Updated At']
};

let sheetsClient;
let setupPromise;

function getSheets() {
  if (!sheetsClient) {
    if (!process.env.GOOGLE_SHEET_ID) {
      throw new Error('GOOGLE_SHEET_ID is not configured.');
    }
    if (!process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
      throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON is not configured.');
    }

    let credentials;
    try {
      credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
    } catch {
      throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON must contain valid service-account JSON.');
    }

    const auth = new google.auth.GoogleAuth({
      credentials,
      scopes: ['https://www.googleapis.com/auth/spreadsheets']
    });
    sheetsClient = google.sheets({ version: 'v4', auth });
  }
  return sheetsClient;
}

async function ensureSetup() {
  if (!setupPromise) {
    setupPromise = (async () => {
      const sheets = getSheets();
      const spreadsheetId = process.env.GOOGLE_SHEET_ID;
      const metadata = await sheets.spreadsheets.get({ spreadsheetId });
      const existing = new Set((metadata.data.sheets || []).map(sheet => sheet.properties.title));
      const requests = Object.keys(tabHeaders)
        .filter(title => !existing.has(title))
        .map(title => ({ addSheet: { properties: { title } } }));

      if (requests.length) {
        await sheets.spreadsheets.batchUpdate({ spreadsheetId, requestBody: { requests } });
      }

      for (const [tab, headers] of Object.entries(tabHeaders)) {
        const response = await sheets.spreadsheets.values.get({ spreadsheetId, range: `${tab}!A:Z` });
        const values = response.data.values || [];
        if (!values.length) {
          const initialRows = tab === 'Rooms' ? [headers, ...roomDefaults] : [headers];
          await sheets.spreadsheets.values.update({
            spreadsheetId,
            range: `${tab}!A1`,
            valueInputOption: 'RAW',
            requestBody: { values: initialRows }
          });
        } else if (values[0][0] !== headers[0]) {
          await sheets.spreadsheets.values.update({
            spreadsheetId,
            range: `${tab}!A1`,
            valueInputOption: 'RAW',
            requestBody: { values: [headers] }
          });
        }
      }
    })().catch(error => {
      setupPromise = undefined;
      throw new Error(`Google Sheets setup failed: ${error.message}`);
    });
  }
  return setupPromise;
}

async function readTab(tab) {
  await ensureSetup();
  const response = await getSheets().spreadsheets.values.get({
    spreadsheetId: process.env.GOOGLE_SHEET_ID,
    range: `${tab}!A:Z`
  });
  return response.data.values || [];
}

async function getRooms() {
  const rows = await readTab('Rooms');
  return rows.slice(1).filter(row => row[0]).map(row => ({
    name: row[0],
    price: Number(row[1]) || 0
  }));
}

async function saveBooking(booking) {
  await ensureSetup();
  const row = [
    booking.id,
    booking.phone,
    booking.room,
    booking.checkIn,
    booking.checkOut,
    booking.fullName,
    booking.age,
    booking.gender,
    booking.country,
    booking.email,
    booking.amount,
    booking.status || 'Pending payment',
    booking.paymentReference || '',
    booking.createdAt || new Date().toISOString()
  ];
  await getSheets().spreadsheets.values.append({
    spreadsheetId: process.env.GOOGLE_SHEET_ID,
    range: 'Bookings!A:N',
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: [row] }
  });
}

async function updateBookingPayment(reference, status, bookingId) {
  const rows = await readTab('Bookings');
  const bookingIndex = rows.slice(1).findIndex(row => (
    (reference && row[12] === reference) || (bookingId && row[0] === bookingId)
  ));
  if (bookingIndex < 0) {
    throw new Error(`No booking was found for payment reference ${reference}.`);
  }

  const rowNumber = bookingIndex + 2;
  await getSheets().spreadsheets.values.update({
    spreadsheetId: process.env.GOOGLE_SHEET_ID,
    range: `Bookings!L${rowNumber}:M${rowNumber}`,
    valueInputOption: 'RAW',
    requestBody: { values: [[status, reference]] }
  });
}

async function getBookingsByPhone(phone) {
  const rows = await readTab('Bookings');
  return rows.slice(1)
    .filter(row => row[1] === phone)
    .map(row => ({
      id: row[0],
      room: row[2],
      checkIn: row[3],
      checkOut: row[4],
      status: row[11] || 'Pending payment',
      reference: row[12] || ''
    }));
}

async function getChatStep(phone) {
  const rows = await readTab('Chats');
  const row = rows.slice(1).find(item => item[0] === phone);
  if (!row) return { step: 'menu', data: {} };

  let data = {};
  if (row[2]) {
    try {
      data = JSON.parse(row[2]);
    } catch {
      throw new Error(`Saved chat state for ${phone} contains invalid JSON.`);
    }
  }
  return { step: row[1] || 'menu', data };
}

async function updateChatStep(phone, step, data = {}) {
  await ensureSetup();
  const sheets = getSheets();
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  const rows = await readTab('Chats');
  const existingIndex = rows.slice(1).findIndex(row => row[0] === phone);
  const values = [[phone, step, JSON.stringify(data), new Date().toISOString()]];

  if (existingIndex >= 0) {
    const rowNumber = existingIndex + 2;
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `Chats!A${rowNumber}:D${rowNumber}`,
      valueInputOption: 'RAW',
      requestBody: { values }
    });
  } else {
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: 'Chats!A:D',
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values }
    });
  }
}

module.exports = { ensureSetup, getRooms, saveBooking, updateBookingPayment, getBookingsByPhone, getChatStep, updateChatStep };
