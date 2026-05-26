(function () {
  const w = typeof window !== 'undefined' ? window : null;
  if (!w) return;

  const override = typeof w.__HIRESMART_API_BASE__ === 'string' && w.__HIRESMART_API_BASE__.trim();
  if (override) {
    w.API_BASE_URL = override.replace(/\/$/, '');
    return;
  }

  const loc = w.location;
  if (loc.protocol === 'file:') {
    w.API_BASE_URL = 'https://hirewithai-bend.onrender.com';
    return;
  }

  // VS Code Live Server (and similar) only serve static files; POST /api/* returns 405.
  // The Express app listens on PORT (default 5001) — see backend/server.js and .env.
  const staticDevPorts = ['5500', '5501'];
  if (staticDevPorts.includes(loc.port)) {
    w.API_BASE_URL = `http://${loc.hostname}:5001`;
    return;
  }

  w.API_BASE_URL = `${loc.protocol}//${loc.host}`;
})();
const API_BASE_URL = window.API_BASE_URL;
