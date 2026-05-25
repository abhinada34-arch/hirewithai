const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const nodemailer = require('nodemailer');

function envTrim(v) {
  if (v == null || v === '') return '';
  const s = String(v).trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1).trim();
  }
  return s;
}

const host = envTrim(process.env.SMTP_HOST);
const port = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587;
const user = envTrim(process.env.SMTP_USER);
const pass = envTrim(process.env.SMTP_PASS);
const secure = process.env.SMTP_SECURE === 'true' || port === 465;
const from = envTrim(process.env.SMTP_FROM) || user;

if (!host || !user || !pass) {
  console.error('Missing SMTP env');
  process.exit(1);
}

const t = nodemailer.createTransport({ host, port, secure, auth: { user, pass } });
t.sendMail({
  from,
  to: user,
  subject: 'HireSmart SMTP test',
  text: 'ok'
})
  .then(() => {
    console.log('sendMail: ok');
    process.exit(0);
  })
  .catch((e) => {
    console.error('sendMail failed:', e.message);
    process.exit(1);
  });
