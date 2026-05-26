/**
 * Smoke tests for auth + static (run while backend is up: npm start).
 * Usage: node scripts/auth-smoke.mjs
 *
 * Full OTP → register → login chain runs only if the server has AUTH_E2E=1
 * (send-otp then returns _e2eCode in JSON — dev/test only; never enable in production).
 */
const base = process.env.AUTH_SMOKE_URL || 'https://hirewithai-bend.onrender.com';

async function req(method, path, body) {
  const r = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await r.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { _raw: text.slice(0, 200) };
  }
  return { status: r.status, json };
}

async function main() {
  const results = [];

  const idx = await fetch(`${base}/`);
  results.push(['GET /', idx.status, idx.status === 200 ? 'ok' : 'fail (restart backend after pulling server.js)']);

  const idxFile = await fetch(`${base}/index.html`);
  results.push(['GET /index.html', idxFile.status, idxFile.status === 200 ? 'ok' : 'fail']);

  const r1 = await req('POST', '/api/auth/register', {
    name: 'Smoke',
    email: `smoke_${Date.now()}@example.com`,
    password: 'password12',
    role: 'applicant'
  });
  results.push(['register without OTP → 400', r1.status, r1.status === 400 ? 'ok' : JSON.stringify(r1.json)]);

  const r2 = await req('POST', 'https://hirewithai-bend.onrender.com/api/auth/login', {
    email: 'definitely_not_a_user_zz@example.com',
    password: 'wrong',
    role: 'applicant'
  });
  results.push(['login bad creds → 401', r2.status, r2.status === 401 ? 'ok' : JSON.stringify(r2.json)]);

  const otpEmail = `smoke_otp_${Date.now()}@example.com`;
  const r3 = await req('POST', '/api/auth/send-otp', { email: otpEmail });
  const otpOk = r3.status === 200;
  results.push(['send-otp new email', r3.status, otpOk ? (r3.json._e2eCode ? 'ok+E2E code' : 'ok (no _e2eCode)') : JSON.stringify(r3.json)]);

  if (otpOk && r3.json._e2eCode) {
    const code = String(r3.json._e2eCode);
    const v = await req('POST', '/api/auth/verify-otp', { email: otpEmail, otp: code });
    results.push(['verify-otp', v.status, v.status === 200 ? 'ok' : JSON.stringify(v.json)]);

    const pw = 'TestPass!234';
    const reg = await req('POST', '/api/auth/register', {
      name: 'E2E User',
      email: otpEmail,
      password: pw,
      role: 'applicant'
    });
    results.push(['register after verify', reg.status, reg.status === 200 ? 'ok' : JSON.stringify(reg.json)]);

    const login = await req('POST', 'https://hirewithai-bend.onrender.com/api/auth/login', {
      email: otpEmail,
      password: pw,
      role: 'applicant'
    });
    results.push(['login new user', login.status, login.status === 200 && login.json.token ? 'ok' : JSON.stringify(login.json)]);

    const dup = await req('POST', '/api/auth/register', {
      name: 'X',
      email: otpEmail,
      password: pw,
      role: 'applicant'
    });
    results.push(['duplicate register → 400', dup.status, dup.status === 400 ? 'ok' : JSON.stringify(dup.json)]);
  } else if (otpOk) {
    results.push(['full chain', '—', 'Set AUTH_E2E=1 in backend .env + restart to auto-test verify→register→login']);
  }

  console.table(results.map(([a, b, c]) => ({ test: a, status: b, detail: typeof c === 'string' ? c : JSON.stringify(c) })));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
