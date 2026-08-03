/*
Server: simple Express app handling Google OAuth2 and appending rows to Google Sheets.
Run:
  cd server
  npm install
  cp .env.example .env (fill values)
  npm run dev

Endpoints:
  GET /auth/google -> redirect to Google sign-in
  GET /oauth2callback -> OAuth callback
  GET /auth/status -> returns { signedIn: true/false }
  POST /append -> { barcode, description, metadata } appends a row to the configured sheet
*/

require('dotenv').config();
const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
const { google } = require('googleapis');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({ origin: true, credentials: true }));
app.use(bodyParser.json());
app.use(cookieParser());
app.set('trust proxy', 1);
app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret',
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false }
}));

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  (process.env.BASE_URL || `http://localhost:${PORT}`) + '/oauth2callback'
);

const SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets'
];

app.get('/auth/google', (req, res) => {
  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: SCOPES
  });
  res.redirect(authUrl);
});

app.get('/oauth2callback', async (req, res) => {
  const code = req.query.code;
  if (!code) return res.status(400).send('Missing code');
  try {
    const { tokens } = await oauth2Client.getToken(code);
    req.session.tokens = tokens;
    // redirect to client app (assumes client runs on http://localhost:3000)
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000';
    res.redirect(clientUrl);
  } catch (err) {
    console.error('Error exchanging code:', err);
    res.status(500).send('Authentication error');
  }
});

app.get('/auth/status', (req, res) => {
  res.json({ signedIn: !!req.session.tokens });
});

app.post('/append', async (req, res) => {
  if (!req.session.tokens) return res.status(401).json({ error: 'not_authenticated' });
  const { barcode, description, metadata } = req.body || {};
  const sheetId = process.env.SHEET_ID || req.body.sheetId;
  if (!sheetId) return res.status(400).json({ error: 'missing_sheet_id' });

  const oAuthClient = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  oAuthClient.setCredentials(req.session.tokens);

  const sheets = google.sheets({ version: 'v4', auth: oAuthClient });

  const row = [ new Date().toISOString(), barcode || '', description || '', JSON.stringify(metadata || {}) ];

  try {
    await sheets.spreadsheets.values.append({
      spreadsheetId: sheetId,
      range: 'Sheet1!A1',
      valueInputOption: 'RAW',
      requestBody: { values: [row] }
    });
    res.json({ ok: true });
  } catch (err) {
    console.error('Sheets API error', err);
    res.status(500).json({ error: 'sheets_error', details: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
