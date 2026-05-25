# NLP Resume Screening Implementation TODO

## Step 1: Fix AI Engine Port
- [x] Edit `hs/ai_engine/app.py` — Change port from 8000 to 5002

## Step 2: Enhance NLP Scorer with Keyword Matching
- [x] Edit `hs/ai_engine/scorer.py` — Add keyword extraction & matching, return matched/missing keywords

## Step 3: Add "Screen Existing Applicants" Backend Endpoint
- [x] Edit `hs/backend/routes/recruiter.js` — Add POST /screen-job/:jobId, enhance POST /screen

## Step 4: Update Frontend with Dual-Mode Screening
- [x] Edit `hs/frontend/recruiter/screen-resumes.html` — Add Mode A/B toggle, show keyword results
- [x] Edit `hs/frontend/recruiter/recruiter.css` — Add mode-tab and keyword-tag styles

## Step 5: Optional Dashboard Quick Link
- [ ] Edit `hs/frontend/recruiter/dashboard.html` — Add "Screen Resumes" link per job

## Step 6: Testing & Validation
- [x] Install AI engine dependencies
- [x] Start AI engine on port 5002
- [x] Backend server already running on port 5001
- [x] Test AI engine: clean keyword extraction verified

---

## Implementation Summary

### Files Modified:
1. `hs/ai_engine/app.py` — Fixed Flask port to 5002
2. `hs/ai_engine/scorer.py` — Enhanced with TF-IDF keyword extraction, stopword filtering, matched/missing keyword lists
3. `hs/backend/routes/recruiter.js` — Added `POST /screen-job/:jobId` for screening existing applicants; enhanced `POST /screen` to return keyword results
4. `hs/frontend/recruiter/screen-resumes.html` — Dual-mode toggle (upload vs existing applicants), keyword columns in results table, CSV export with keywords
5. `hs/frontend/recruiter/recruiter.css` — Added mode-tab and keyword-tag styles

### How It Works:
- **Mode A (Upload Resumes)**: Recruiter uploads PDF/DOCX files → backend extracts text → AI engine scores + extracts keywords → returns ranked results with matched/missing keyword tags
- **Mode B (Screen Existing Applicants)**: Recruiter selects a posted job → backend fetches all applications for that job → sends resume texts to AI engine → returns enriched results with applicant metadata

### Running the System:
```bash
# Terminal 1: AI Engine
cd hs/ai_engine && python app.py

# Terminal 2: Backend (if not already running)
cd hs/backend && node server.js

# Frontend: Open in browser
hs/frontend/recruiter/screen-resumes.html
```

