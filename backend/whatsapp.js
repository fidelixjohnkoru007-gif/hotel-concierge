const menu = 'Welcome to Hotel Concierge! Type 1 to Book a room, 2 to Check rooms, 3 to Talk to staff';

function getHotelReply(_message) {
  return menu;
}

async function sendWhatsApp(to, message) {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    throw new Error('WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID must be configured.');
  }
  const response = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'text',
        text: { preview_url: true, body: message }
      })
    }
  );
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error?.message || `WhatsApp send failed (${response.status}).`);
  }
  return result;
}

function verifyWebhook(req, res) {
  const valid = req.query['hub.mode'] === 'subscribe'
    && req.query['hub.verify_token'] === (process.env.VERIFY_TOKEN || 'hotel123');
  if (!valid) return res.sendStatus(403);
  return res.status(200).send(req.query['hub.challenge']);
}

function extractMessages(payload) {
  const messages = [];
  for (const entry of payload?.entry || []) {
    for (const change of entry.changes || []) {
      for (const message of change.value?.messages || []) {
        if (message.from) {
          messages.push({ from: message.from, body: message.text?.body || '' });
        }
      }
    }
  }
  return messages;
}

async function handleWebhook(payload) {
  for (const message of extractMessages(payload)) {
    try {
      await sendWhatsApp(message.from, getHotelReply(message.body));
    } catch (error) {
      console.error(`Could not process WhatsApp message from ${message.from}:`, error.message);
    }
  }
}

module.exports = { sendWhatsApp, verifyWebhook, handleWebhook, getHotelReply };
