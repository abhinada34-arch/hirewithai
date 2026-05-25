ackend# HireSmart - AI-Based Resume Screening System

A complete full-stack web application for automated resume screening with separate portals for recruiters and job applicants.

## Features

- **Recruiter Portal**: Post jobs, screen resumes with AI-powered matching (upload OR existing applicants)
- **Applicant Portal**: Register, apply to jobs, upload resumes, track application status
- **AI Engine**: TF-IDF + Cosine Similarity with keyword extraction and matching
- **Dual Screening Modes**: Upload resumes manually OR screen already-submitted applicants
- **Keyword Analysis**: See matched and missing keywords per candidate
- **File Processing**: PDF and DOCX text extraction
- **Authentication**: JWT-based role-specific access
- **Data Storage**: JSON file-based storage

## Tech Stack

- Frontend: HTML, CSS, Vanilla JavaScript
- Backend: Node.js + Express.js
- AI Engine: Python + Flask + scikit-learn
- File Parsing: pdf-parse, mammoth
- Auth: JWT, bcrypt

## Quick Start

### Option 1: One-Click Startup (Windows)
Double-click `start_services.bat` in the project root. This will:
1. Check and install dependencies
2. Start AI Engine on port 5002
3. Start Backend Server on port 5001
4. Open the screening page in your browser

### Option 2: Manual Startup

**Step 1 — Start the AI Engine (Port 5002):**
```bash
cd hs/ai_engine
pip install -r requirements.txt
python app.py
```

**Step 2 — Start the Backend Server (Port 5001):**
Open a **new terminal** and run:
```bash
cd hs/backend
npm install
node server.js
```

**Step 3 — Open Frontend:**
Open `hs/frontend/recruiter/screen-resumes.html` in your browser.

> **Important**: Both services must run simultaneously. The AI Engine (port 5002) handles resume scoring, and the Backend (port 5001) serves the API.

## Environment Variables

Create `hs/backend/.env` with:
```
PORT=5001
JWT_SECRET=hiresmart_jwt_secret_key_2024
AI_ENGINE_URL=http://localhost:5002
```

## Default Accounts

- **Recruiter**: Log in via `hs/frontend/recruiter/login.html`

## API Endpoints

### Auth
- POST /api/auth/register
- POST /api/auth/login

### Recruiter (JWT required)
- GET /api/recruiter/jobs
- POST /api/recruiter/jobs
- POST /api/recruiter/screen — Upload & screen resumes
- POST /api/recruiter/screen-job/:jobId — Screen existing applicants for a job
- GET /api/recruiter/stats
- GET /api/recruiter/applications

### Applicant (JWT required)
- GET /api/applicant/jobs
- POST /api/applicant/apply
- GET /api/applicant/applications

### Dashboard
- GET /api/dashboard

## AI Engine
- POST /score (expects `{jd, resumes: [{filename, text}]}`)
- GET /health

## File Structure

```
hs/
├── frontend/
│   ├── index.html
│   ├── recruiter/
│   │   ├── login.html
│   │   ├── register.html
│   │   ├── dashboard.html
│   │   ├── post-job.html
│   │   ├── screen-resumes.html
│   │   ├── my-jobs.html
│   │   ├── live-jobs.html
│   │   └── recruiter.css
│   ├── applicant/
│   │   ├── login.html
│   │   ├── register.html
│   │   ├── dashboard.html
│   │   ├── apply.html
│   │   └── applicant.css
│   └── shared/
│       ├── config.js
│       └── landing.css
├── backend/
│   ├── server.js
│   ├── routes/
│   ├── middleware/
│   ├── utils/
│   ├── data/
│   ├── uploads/
│   └── package.json
├── ai_engine/
│   ├── app.py
│   ├── scorer.py
│   ├── extractor.py
│   └── requirements.txt
└── README.md
```

## License

MIT

