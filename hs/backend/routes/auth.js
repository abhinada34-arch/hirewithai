const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const { getAll, insert } = require('../utils/db');

const router = express.Router();

/** @type {Map<string, { code: string, expiresAt: number }>} */
const otpByEmail = new Map();
/** @type {Map<string, number>} email (lowercase) -> expiry timestamp when registration is allowed */
const verifiedUntilByEmail = new Map();
/** @type {Map<string, number>} last send-otp time for simple cooldown */
const lastOtpSentAt = new Map();

const OTP_RESEND_COOLDOWN_MS = 60 * 1000;

function envTrim(v) {
  if (v == null || v === '') return '';
  const s = String(v).trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1).trim();
  }
  return s;
}

function getOtpTtlMs() {
  const m = parseInt(process.env.REGISTRATION_OTP_EXPIRY_MINUTES || '10', 10);
  const minutes = Number.isFinite(m) && m > 0 ? Math.min(60, m) : 10;
  return minutes * 60 * 1000;
}

function getVerifiedTtlMs() {
  return Math.max(getOtpTtlMs() * 3, 30 * 60 * 1000);
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function cleanupOtpMaps() {
  const now = Date.now();
  for (const [key, v] of otpByEmail.entries()) {
    if (v.expiresAt < now) otpByEmail.delete(key);
  }
  for (const [key, exp] of verifiedUntilByEmail.entries()) {
    if (exp < now) verifiedUntilByEmail.delete(key);
  }
}

function isEmailOtpVerified(email) {
  cleanupOtpMaps();
  const key = normalizeEmail(email);
  const exp = verifiedUntilByEmail.get(key);
  return Boolean(exp && exp > Date.now());
}

function clearEmailOtpVerification(email) {
  verifiedUntilByEmail.delete(normalizeEmail(email));
}

function getSmtpConfig() {
  const host = envTrim(process.env.SMTP_HOST);
  const port = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587;
  const user = envTrim(process.env.SMTP_USER);
  const pass = envTrim(process.env.SMTP_PASS);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const from = envTrim(process.env.SMTP_FROM) || user;
  if (!host || !user || !pass) return null;
  return { host, port, secure, auth: { user, pass }, from };
}

function createMailer() {
  const cfg = getSmtpConfig();
  if (!cfg) return null;
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: cfg.auth
  });
}

router.post('/send-otp', async (req, res) => {
  try {
    const emailRaw = req.body && req.body.email;
    const email = normalizeEmail(emailRaw);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Valid email is required' });
    }

    const users = getAll('users');
    if (users.find(u => normalizeEmail(u.email) === email)) {
      return res.status(400).json({ error: 'An account with this email already exists' });
    }

    const now = Date.now();
    const last = lastOtpSentAt.get(email) || 0;
    if (now - last < OTP_RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - last)) / 1000);
      return res.status(429).json({ error: `Please wait ${waitSec}s before requesting another code` });
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const otpTtlMs = getOtpTtlMs();
    const otpMinutes = Math.round(otpTtlMs / 60000);
    otpByEmail.set(email, { code, expiresAt: now + otpTtlMs });
    verifiedUntilByEmail.delete(email);
    lastOtpSentAt.set(email, now);

    const devOtpMode =
      process.env.AUTH_DEV_OTP === '1' ||
      process.env.AUTH_DEV_OTP === 'true';

    if (devOtpMode) {
      console.warn('[send-otp] AUTH_DEV_OTP is on — OTP is not emailed (development only).');
      return res.json({
        message: 'Development mode: use the code below (email was not sent).',
        devOtp: code,
        expiresInMinutes: otpMinutes
      });
    }

    const transporter = createMailer();
    if (!transporter) {
      return res.status(503).json({
        error: 'Email is not configured on the server',
        hint: 'Set SMTP_HOST, SMTP_USER, and SMTP_PASS in backend/.env, or set AUTH_DEV_OTP=1 for local development.',
        requiredEnv: ['SMTP_HOST', 'SMTP_PORT (optional, default 587)', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM (optional)', 'SMTP_SECURE (optional, true for port 465)']
      });
    }

    const from = getSmtpConfig().from;
    try {
      await transporter.sendMail({
        from,
        to: emailRaw.trim(),
        subject: 'Your HireSmart verification code',
        text: `Your verification code is: ${code}\n\nIt expires in ${otpMinutes} minutes. If you did not request this, you can ignore this email.`,
        html: `<p>Your verification code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${code}</p><p>This code expires in ${otpMinutes} minutes.</p>`
      });
    } catch (mailErr) {
      console.error('send-otp SMTP error:', mailErr.message || mailErr);
      otpByEmail.delete(email);
      lastOtpSentAt.delete(email);
      const isProd = process.env.NODE_ENV === 'production';
      return res.status(502).json({
        error: 'Could not send email (SMTP rejected the message or the connection failed).',
        hint: 'Use a Gmail App Password (not your normal password), confirm SMTP_USER/SMTP_PASS in .env, or set AUTH_DEV_OTP=1 for local testing.',
        ...(!isProd && { detail: mailErr.message || String(mailErr) })
      });
    }

    res.json(
      process.env.AUTH_E2E === '1'
        ? { message: 'OTP sent to your email', _e2eCode: code }
        : { message: 'OTP sent to your email' }
    );
  } catch (error) {
    console.error('send-otp error:', error);
    const isProd = process.env.NODE_ENV === 'production';
    res.status(500).json({
      error: 'Unexpected error while sending OTP.',
      ...(!isProd && { detail: error.message || String(error) })
    });
  }
});

router.post('/verify-otp', (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const otp = String(req.body.otp || '').trim();
    if (!email || !otp) {
      return res.status(400).json({ error: 'Email and OTP are required' });
    }

    cleanupOtpMaps();
    const entry = otpByEmail.get(email);
    if (!entry || entry.expiresAt < Date.now()) {
      return res.status(400).json({ error: 'Invalid or expired OTP. Request a new code.' });
    }
    if (entry.code !== otp) {
      return res.status(400).json({ error: 'OTP does not match' });
    }

    otpByEmail.delete(email);
    verifiedUntilByEmail.set(email, Date.now() + getVerifiedTtlMs());
    res.json({ message: 'Email verified' });
  } catch (error) {
    console.error('verify-otp error:', error);
    res.status(500).json({ error: 'Verification failed' });
  }
});

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    const users = getAll('users');
    if (users.find(u => normalizeEmail(u.email) === normalizeEmail(email))) {
      return res.status(400).json({ error: 'User already exists' });
    }

    if (!isEmailOtpVerified(email)) {
      return res.status(400).json({ error: 'Verify your email with the OTP before registering' });
    }
    clearEmailOtpVerification(email);

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = { id: Date.now().toString(), name, email: String(email).trim(), password: hashedPassword, role };
    insert('users', user);
    res.json({ message: 'User registered successfully' });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password, role: expectedRole } = req.body;
    const users = getAll('users');
    const user = users.find(u => normalizeEmail(u.email) === normalizeEmail(email));
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    if (expectedRole && user.role !== expectedRole) {
      return res.status(403).json({ error: `This account is registered as a ${user.role}. Use the ${user.role} portal to sign in.` });
    }
    const secret = process.env.JWT_SECRET || 'default_hiresmart_secret';
    const token = jwt.sign({ userId: user.id, email: user.email, name: user.name, role: user.role }, secret, { expiresIn: '24h' });
    res.json({ token });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

module.exports = router;