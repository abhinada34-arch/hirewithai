# Resume Upload Rebuild Plan

## Current State:
- `apply.html` has a basic `<input type="file">` for resume upload
- `applicant.js` backend uses multer to save file temporarily to `../uploads/`, extracts text, then **deletes it** via `fs.unlinkSync()`
- `applications.json` stores `resumeText` but **no file reference** — the uploaded file is permanently lost

## Target State:
- Clean, rebuilt file upload UI with validation feedback
- Uploaded files are **persisted** in `uploads/` directory
- Each application record stores the filename so it can be retrieved later
- Applicants can view/download their uploaded resume from the dashboard

## Steps:
1. [x] Edit `hs/frontend/applicant/apply.html` — Remove old file input, rebuild styled upload area with file info display
2. [x] Edit `hs/backend/routes/applicant.js` — Stop deleting file after processing, store `resumeFileName` in application record
3. [x] Edit `hs/backend/server.js` — Serve uploads folder statically
4. [x] Edit `hs/frontend/applicant/dashboard.html` — Add "View Resume" link in applications table
5. [x] Ensure `uploads/` directory exists

## Implementation Complete
- Files are now persisted in `hs/backend/uploads/`
- Each application record stores `resumeFileName` for retrieval
- Applicant dashboard shows "View Resume" links for downloaded files

