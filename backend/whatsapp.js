const { randomUUID } = require('crypto');
const {
  getRooms,
  saveBooking,
  updateBookingPayment,
  getBookingsByPhone,
  getChatStep,
  updateChatStep
} = require('./sheets');
const { createPaymentLink } = require('./paystack');

const menu = 'Welcome to HotelConcierge Pro! How may we help?\n\n1. Browse Rooms\n2. Make Reservation\n3. My Reservations\n4. Cancel';

async function sendWhatsApp(to, message) {
  if (!process.env.WHATSAPP_TOKEN || !process.env.PHONE_NUMBER_ID) {
    throw new Error('WHATSAPP_TOKEN and PHONE_NUMBER_ID must be configured.');
  }
  const response = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(process.env.PHONE_NUMBER_ID)}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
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
  for (const entry of payload.entry || []) {
    for (const change of entry.changes || []) {
      for (const message of change.value?.messages || []) {
        if (message.from && message.type === 'text') {
          messages.push({ from: message.from, text: message.text?.body?.trim() || '' });
        }
      }
    }
  }
  return messages;
}

function formatRooms(rooms) {
  if (!rooms.length) return 'No rooms are available right now. Please contact our team.';
  return `Our rooms and nightly rates:\n${rooms.map((room, index) => `${index + 1}. ${room.name} — ₦${room.price.toLocaleString()}`).join('\n')}\n\nReply 2 to make a reservation.`;
}

async function handleMessage({ from, text }) {
  const normalized = text.toLowerCase().trim();
  if (normalized === 'human') {
    await sendWhatsApp(from, 'A human will attend to you');
    return;
  }
  if (/^(hi|hello|hey|menu|start)$/i.test(normalized)) {
    await updateChatStep(from, 'menu', {});
    await sendWhatsApp(from, menu);
    return;
  }

  const chat = await getChatStep(from);
  if (normalized === '4' || normalized === 'cancel') {
    await updateChatStep(from, 'menu', {});
    await sendWhatsApp(from, 'Your current reservation has been cancelled. Send Hi to see the menu.');
    return;
  }

  if (chat.step === 'menu') {
    if (normalized === '1') {
      await sendWhatsApp(from, formatRooms(await getRooms()));
    } else if (normalized === '2') {
      const rooms = await getRooms();
      await updateChatStep(from, 'room', {});
      await sendWhatsApp(from, `Which room would you like?\n${rooms.map((room, index) => `${index + 1}. ${room.name} — ₦${room.price.toLocaleString()}`).join('\n')}\n\nReply with a room number or name.`);
    } else if (normalized === '3') {
      const bookings = await getBookingsByPhone(from);
      const summary = bookings.length
        ? bookings.map(booking => `${booking.id}: ${booking.room}, ${booking.checkIn} to ${booking.checkOut} — ${booking.status}`).join('\n')
        : 'We could not find any reservations for this number.';
      await sendWhatsApp(from, `${summary}\n\nSend Hi to return to the menu.`);
    } else {
      await sendWhatsApp(from, `Please reply with 1, 2, 3, or 4.\n\n${menu}`);
    }
    return;
  }

  const data = { ...chat.data };
  switch (chat.step) {
    case 'room': {
      const rooms = await getRooms();
      const index = Number.parseInt(normalized, 10);
      const room = Number.isInteger(index) && String(index) === normalized
        ? rooms[index - 1]
        : rooms.find(item => item.name.toLowerCase() === normalized);
      if (!room) {
        await sendWhatsApp(from, 'Please enter a room number from the list or its exact name.');
        return;
      }
      data.room = room.name;
      data.amount = room.price;
      await updateChatStep(from, 'checkIn', data);
      await sendWhatsApp(from, 'What is your check-in date? Please use YYYY-MM-DD.');
      return;
    }
    case 'checkIn': {
      const date = new Date(`${text}T00:00:00Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text) {
        await sendWhatsApp(from, 'Please enter a valid check-in date in YYYY-MM-DD format.');
        return;
      }
      data.checkIn = text;
      await updateChatStep(from, 'checkOut', data);
      await sendWhatsApp(from, 'What is your check-out date? Please use YYYY-MM-DD.');
      return;
    }
    case 'checkOut': {
      const date = new Date(`${text}T00:00:00Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text || text <= data.checkIn) {
        await sendWhatsApp(from, 'Please enter a valid check-out date after your check-in date (YYYY-MM-DD).');
        return;
      }
      data.checkOut = text;
      await updateChatStep(from, 'fullName', data);
      await sendWhatsApp(from, 'What is your full name?');
      return;
    }
    case 'fullName':
      if (text.length < 2) {
        await sendWhatsApp(from, 'Please enter your full name.');
        return;
      }
      data.fullName = text;
      await updateChatStep(from, 'age', data);
      await sendWhatsApp(from, 'What is your age?');
      return;
    case 'age': {
      const age = Number(text);
      if (!Number.isInteger(age) || age <= 0 || age > 120) {
        await sendWhatsApp(from, 'Please enter a valid age as a number.');
        return;
      }
      data.age = age;
      await updateChatStep(from, 'gender', data);
      await sendWhatsApp(from, 'What is your gender?');
      return;
    }
    case 'gender':
      data.gender = text;
      await updateChatStep(from, 'country', data);
      await sendWhatsApp(from, 'Which country are you from?');
      return;
    case 'country':
      data.country = text;
      await updateChatStep(from, 'email', data);
      await sendWhatsApp(from, 'What email address should we use for your Paystack payment receipt?');
      return;
    case 'email': {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
        await sendWhatsApp(from, 'Please enter a valid email address for your payment receipt.');
        return;
      }
      data.email = text;
      const booking = {
        id: randomUUID(),
        phone: from,
        ...data,
        amount: Number(data.amount) * ((Date.parse(`${data.checkOut}T00:00:00Z`) - Date.parse(`${data.checkIn}T00:00:00Z`)) / 86400000),
        status: 'Pending payment',
        createdAt: new Date().toISOString()
      };
      await saveBooking(booking);
      await updateChatStep(from, 'menu', {});

      try {
        const payment = await createPaymentLink({
          email: booking.email,
          amount: booking.amount,
          bookingId: booking.id,
          phone: from
        });
        await updateBookingPayment(payment.reference, booking.status, booking.id);
        await sendWhatsApp(from, `Thank you, ${booking.fullName}! Your ${booking.room} reservation request is saved.\n\nPlease complete payment of ₦${Number(booking.amount).toLocaleString()} here:\n${payment.authorizationUrl}\n\nReference: ${payment.reference}`);
      } catch (error) {
        console.error('Could not create Paystack payment link:', error.message);
        await sendWhatsApp(from, `Your reservation request is saved, but we could not create its payment link. Please send "human" for assistance. Error: ${error.message}`);
      }
      return;
    }
    default:
      await updateChatStep(from, 'menu', {});
      await sendWhatsApp(from, menu);
  }
}

async function handleWebhook(payload) {
  for (const message of extractMessages(payload)) {
    try {
      await handleMessage(message);
    } catch (error) {
      console.error(`Could not process WhatsApp message from ${message.from}:`, error.message);
      await sendWhatsApp(message.from, 'Sorry, we could not process that just now. Please try again or send "human" for assistance.')
        .catch(sendError => console.error('Could not send WhatsApp error reply:', sendError.message));
    }
  }
}

module.exports = { sendWhatsApp, verifyWebhook, handleWebhook };
