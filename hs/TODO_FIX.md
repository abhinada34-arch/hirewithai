# Fix: Dashboard "My Jobs Posted" card not updating after posting job

## Root Cause
- `post-job.html` has a broken `fetch()` call (missing comma after URL, missing `{`)
- This causes a JS SyntaxError, so the form submit handler never runs
- The job is never actually POSTed to the backend, so dashboard stats never update
- Same broken pattern exists in `screen-resumes.html` (2 places)
- `dashboard.html` hardcodes `https://hirewithai-bend.onrender.com` and doesn't import `config.js`

## Steps
- [ ] Fix broken fetch in `post-job.html`
- [ ] Fix broken fetch in `screen-resumes.html` (2 places)
- [ ] Add `config.js` import to `dashboard.html` and use `API_BASE_URL`
- [ ] Add `cache: 'no-store'` to dashboard stats fetch
- [ ] Test end-to-end

