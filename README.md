# HotelConcierge Pro

A luxury hotel admin dashboard plus a WhatsApp reservation concierge, Google Sheets storage, and Paystack payment links. The dashboard runs in demo mode with sample data immediately; the WhatsApp booking integration becomes live after its service credentials are configured.

## Run locally

1. Install Node.js 18 or newer.
2. From this project directory, install dependencies:

   ```sh
   npm install
   ```

3. Copy `backend/.env.example` to `backend/.env` and fill in the credentials described below.
4. Start the service:

   ```sh
   npm start
   ```

5. Open [http://localhost:3000/dashboard](http://localhost:3000/dashboard) for the admin dashboard. The root route and `/health` display `Bot is Running`; the public privacy policy is available at `/privacy`.

The frontend dashboard is usable without backend credentials. WhatsApp webhook replies require the Cloud API credentials described below.

## Configure integrations

### WhatsApp Cloud API

- Set `WHATSAPP_TOKEN` to a WhatsApp Cloud API access token and `WHATSAPP_PHONE_NUMBER_ID` to the sending phone number ID.
- Configure the Meta webhook callback as `https://YOUR_PUBLIC_HOST/webhook`, subscribe to the `messages` webhook field, and use `VERIFY_TOKEN` (default `hotel123`) as its verification token.
- For local webhook testing, expose port 3000 through a secure tunnel and use that public HTTPS URL in the Meta developer console.

### Twilio WhatsApp Sandbox

- Set the Sandbox's incoming-message webhook URL to `https://YOUR_PUBLIC_HOST/twilio-webhook` with the HTTP method set to `POST`.

### Google Sheets

- Create or select a Google spreadsheet and set its ID in `GOOGLE_SHEET_ID`.
- Create a Google Cloud service account with the Google Sheets API enabled. Share the spreadsheet with the service account's email address and grant Editor access.
- Put the service account JSON document on one line in `GOOGLE_SERVICE_ACCOUNT_JSON`. Keep this secret out of source control.
- The backend creates missing `Rooms`, `Bookings`, and `Chats` tabs. It adds the four starter room rates if the `Rooms` tab is empty.

### Paystack

- Set `PAYSTACK_SECRET` to your Paystack secret key. Never expose this key in frontend code.
- `PAYSTACK_CURRENCY` is optional and defaults to `NGN`.
- The bot collects a guest email after the requested reservation details because Paystack requires an email when initializing a transaction. The booking amount is the room's nightly rate multiplied by the number of nights, then converted to Paystack's minor units.
- A server-side verification endpoint is available at `POST /payments/verify` with JSON body `{"reference":"PAYSTACK_REFERENCE"}`. Successful verification marks the matching booking as paid in Sheets.

## Deploy free on Render

1. Push this project to a GitHub repository.
2. In Render, create a **New Blueprint Instance** and connect that repository; Render will read the root `render.yaml`. Alternatively, create a **New Web Service** manually.
3. For a manual service, use the project root as the root directory, `npm install` as the build command, and `npm start` as the start command. Render reads the `PORT` environment variable automatically.
4. Add the integration secrets from `backend/.env.example` in the Render service's **Environment** settings. The Blueprint prompts for values marked `sync: false`; add the Google service account JSON as a secret.
5. Deploy, then configure the WhatsApp webhook URL as `https://YOUR-RENDER-SERVICE.onrender.com/webhook`.
6. Open `https://YOUR-RENDER-SERVICE.onrender.com/dashboard` to use the dashboard.

Render's free web services may sleep when idle and can take a short time to wake. External provider limits and availability apply.

## Project layout

```text
backend/
  server.js
  whatsapp.js
  paystack.js
  sheets.js
  .env.example
frontend/
  index.html
  style.css
  app.js
render.yaml
```
# hotel-concierge
