const API_BASE = 'https://api.paystack.co';

function getSecret() {
  if (!process.env.PAYSTACK_SECRET) {
    throw new Error('PAYSTACK_SECRET is not configured.');
  }
  return process.env.PAYSTACK_SECRET;
}

async function paystackRequest(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${getSecret()}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const body = await response.json();
  if (!response.ok || !body.status) {
    const error = new Error(body.message || `Paystack request failed (${response.status}).`);
    error.statusCode = response.status || 502;
    throw error;
  }
  return body.data;
}

async function createPaymentLink({ email, amount, bookingId, phone }) {
  if (!email || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
    throw new Error('A valid guest email and positive amount are required for payment.');
  }

  const data = await paystackRequest('/transaction/initialize', {
    method: 'POST',
    body: JSON.stringify({
      email,
      amount: Math.round(Number(amount) * 100),
      currency: process.env.PAYSTACK_CURRENCY || 'NGN',
      reference: `hotel_${bookingId}`,
      metadata: { bookingId, phone }
    })
  });
  return { authorizationUrl: data.authorization_url, reference: data.reference };
}

async function verifyTransaction(reference) {
  if (!reference || !/^[a-zA-Z0-9_-]+$/.test(reference)) {
    const error = new Error('Invalid payment reference.');
    error.statusCode = 400;
    throw error;
  }
  return paystackRequest(`/transaction/verify/${encodeURIComponent(reference)}`);
}

module.exports = { createPaymentLink, verifyTransaction };
