const express = require('express');
const multer = require('multer');
const path = require('path');
const axios = require('axios');
const fs = require('fs');
const { extractPDF, extractDOCX } = require('../utils/fileParser');
const { getAll, insert } = require('../utils/db');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../uploads'));
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({ 
  storage, 
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf' || file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and DOCX files are allowed'));
    }
  }, 
  limits: { fileSize: 10 * 1024 * 1024 } 
});

router.use(authMiddleware());

router.get('/jobs', (req, res) => {
  try {
    const jobs = getAll('jobs');
    res.json(jobs);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch jobs' });
  }
});

router.post('/apply', upload.single('resume'), async (req, res) => {
  try {
    const { coverNote } = req.body;
    const jobId = String(req.body.jobId || '').trim();
    const job = getAll('jobs').find(j => String(j.id).trim() === jobId);
    if (!job) return res.status(404).json({ error: 'Job not found' });
    if (!req.file) return res.status(400).json({ error: 'Resume file is required' });

    const role = req.user.role;
    if (role === 'recruiter') {
      if (!job.allowRecruiterApplications) {
        return res.status(403).json({ error: 'This opening accepts applications from applicants only.' });
      }
      if (job.postedBy === req.user.userId) {
        return res.status(403).json({ error: 'You cannot apply to a job you posted.' });
      }
    } else if (role && role !== 'applicant') {
      return res.status(403).json({ error: 'Only applicants and recruiters (when allowed) may apply.' });
    }

    const buffer = fs.readFileSync(req.file.path);
    let resumeText = '';
    if (req.file.mimetype === 'application/pdf') {
      resumeText = await extractPDF(buffer);
    } else {
      resumeText = await extractDOCX(buffer);
    }
    const resumeFileName = req.file.filename;
    // File is kept in uploads/ directory — NOT deleted
    try {
      const aiEngineUrl = process.env.AI_ENGINE_URL || 'http://localhost:5002';
      const response = await axios.post(aiEngineUrl + '/score', { jd: job.description, resumes: [{ filename: req.file.originalname, text: resumeText }] });
      const score = response.data.results[0].score;
      const application = {
        id: Date.now().toString(),
        jobId,
        applicantId: req.user.userId,
        coverNote,
        resumeText,
        resumeFileName,
        score,
        status: 'Reviewed',
        appliedDate: new Date().toISOString()
      };
      insert('applications', application);
      res.json({ message: 'Application submitted successfully', score });
    } catch (aiError) {
      const application = {
        id: Date.now().toString(),
        jobId,
        applicantId: req.user.userId,
        coverNote,
        resumeText,
        resumeFileName,
        score: null,
        status: 'Pending',
        appliedDate: new Date().toISOString()
      };
      insert('applications', application);
      res.json({ message: 'Application submitted, score pending due to AI engine issue' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Application submission failed' });
  }
});

router.get('/applications', (req, res) => {
  try {
    const applications = getAll('applications').filter(a => a.applicantId === req.user.userId);
    const jobs = getAll('jobs');
    const result = applications.map(app => {
      const job = jobs.find(j => j.id === app.jobId);
      return { 
        ...app, 
        jobTitle: job ? job.title : 'Unknown', 
        department: job ? job.department : 'Unknown' 
      };
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch applications' });
  }
});

module.exports = router;