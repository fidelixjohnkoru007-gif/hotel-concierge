const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const { handleWebhook, verifyWebhook, getHotelReply } = require('./whatsapp');
const { verifyTransaction } = require('./paystack');
const { updateBookingPayment } = require('./sheets');

const app = express();
const port = Number(process.env.PORT) || 3000;
const frontendDir = path.join(__dirname, '..', 'frontend');

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.get('/', (_req, res) => {
  res.type('text').send('Bot is Running');
});

app.get('/dashboard', (_req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

app.use(express.static(frontendDir));

app.get('/health', (_req, res) => {
  res.type('text').send('Bot is Running');
});

app.get('/privacy', (_req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Privacy Policy | HotelConcierge AI</title>
</head>
<body>
  <main>
    <h1>HotelConcierge AI Privacy Policy</h1>
    <p>We collect your WhatsApp phone number and message content only to provide hotel concierge replies. We do not sell this data.</p>
    <p>To request deletion of your data, contact <a href="mailto:support@hotelconcierge.pro">support@hotelconcierge.pro</a>.</p>
  </main>
</body>
</html>`);
});

app.get('/webhook', verifyWebhook);

function summarizeWebhookPayload(payload) {
  const entries = Array.isArray(payload?.entry) ? payload.entry : [];
  const changes = entries.flatMap(entry => (
    Array.isArray(entry?.changes) ? entry.changes : []
  ));
  return {
    isWhatsAppBusinessAccount: payload?.object === 'whatsapp_business_account',
    entryCount: entries.length,
    changeCount: changes.length,
    messageCount: changes.reduce((count, change) => (
      count + (Array.isArray(change?.value?.messages) ? change.value.messages.length : 0)
    ), 0),
    statusCount: changes.reduce((count, change) => (
      count + (Array.isArray(change?.value?.statuses) ? change.value.statuses.length : 0)
    ), 0)
  };
}

app.post('/webhook', async (req, res) => {
  console.log('Received POST /webhook', JSON.stringify(summarizeWebhookPayload(req.body)));
  try {
    await handleWebhook(req.body);
  } catch (error) {
    console.error('WhatsApp webhook processing failed:', error.message);
  }
  return res.sendStatus(200);
});

function escapeXml(value) {
  return value.replace(/[<>&'"]/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;'
  })[character]);
}

app.post('/twilio-webhook', (req, res) => {
  const from = typeof req.body?.From === 'string' ? req.body.From : '';
  const body = typeof req.body?.Body === 'string' ? req.body.Body : '';
  console.log('Twilio message', {
    fromPresent: Boolean(from),
    bodyLength: body.length
  });
  const reply = getHotelReply(body);
  const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(reply)}</Message></Response>`;
  return res.type('text/xml').send(twiml);
});

app.post('/payments/verify', async (req, res) => {
  const reference = typeof req.body?.reference === 'string' ? req.body.reference.trim() : '';
  if (!reference) {
    return res.status(400).json({ error: 'A payment reference is required.' });
  }

  try {
    const transaction = await verifyTransaction(reference);
    if (transaction.status === 'success') {
      await updateBookingPayment(transaction.reference, 'Paid');
    }
    return res.json({
      status: transaction.status,
      reference: transaction.reference,
      amount: transaction.amount,
      currency: transaction.currency
    });
  } catch (error) {
    console.error('Payment verification failed:', error.message);
    return res.status(error.statusCode || 502).json({ error: error.message });
  }
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

app.listen(port, () => {
  console.log(`HotelConcierge Pro is running on port ${port}`);
});
