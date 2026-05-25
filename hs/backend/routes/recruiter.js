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

router.use(authMiddleware('recruiter'));

router.get('/jobs', (req, res) => {
  try {
    const jobs = getAll('jobs');
    res.json(jobs);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch jobs' });
  }
});

router.post('/jobs', (req, res) => {
  try {
    const { title, department, description, skills, experience, deadline, allowRecruiterApplications } = req.body;
    const job = { 
      id: Date.now().toString(), 
      title, 
      department, 
      description, 
      skills: skills.split(',').map(s => s.trim()), 
      experience, 
      deadline, 
      datePosted: new Date().toISOString(),
      postedBy: req.user.userId,
      allowRecruiterApplications: Boolean(
        allowRecruiterApplications === true ||
        allowRecruiterApplications === 'true' ||
        allowRecruiterApplications === 1 ||
        allowRecruiterApplications === '1'
      )
    };
    insert('jobs', job);
    res.json({ message: 'Job posted successfully', jobId: job.id });
  } catch (error) {
    res.status(500).json({ error: 'Failed to post job' });
  }
});

router.post('/screen', upload.array('resumes', 20), async (req, res) => {
  try {
    const { jd, jobId } = req.body;
    let jobDescription = jd;
    if (jobId) {
      const job = getAll('jobs').find(j => j.id === jobId);
      if (job) jobDescription = job.description;
    }
    if (!jobDescription || !String(jobDescription).trim()) {
      return res.status(400).json({ error: 'Job description is required. Select a job or paste a job description (jd).' });
    }
    if (!req.files || !req.files.length) {
      return res.status(400).json({ error: 'Upload at least one resume (PDF or DOCX).' });
    }
    const resumes = [];
    for (const file of req.files) {
      const buffer = fs.readFileSync(file.path);
      let text = '';
      if (file.mimetype === 'application/pdf') {
        text = await extractPDF(buffer);
      } else {
        text = await extractDOCX(buffer);
      }
      resumes.push({ filename: file.originalname, text });
      fs.unlinkSync(file.path); // Delete after processing
    }
    const aiEngineUrl = process.env.AI_ENGINE_URL || 'http://localhost:5002';
    const response = await axios.post(aiEngineUrl + '/score', { jd: jobDescription, resumes });
    res.json(response.data);
  } catch (error) {
    res.status(500).json({ error: 'Screening failed' });
  }
});

router.get('/stats', (req, res) => {
  try {
    const jobs = getAll('jobs');
    const applications = getAll('applications');
    const myJobs = jobs.filter(j => j.postedBy === req.user.userId).length;
    const liveJobs = jobs.filter(j => {
      const deadline = new Date(j.deadline);
      return !isNaN(deadline) && deadline >= new Date();
    }).length;
    const totalApplications = applications.length;
    const avgMatchScore = applications.length ? applications.reduce((sum, a) => sum + (a.score || 0), 0) / applications.length : 0;
    const highMatches = applications.filter(a => (a.score || 0) >= 75).length;
    res.json({ myJobs, liveJobs, totalApplications, avgMatchScore: avgMatchScore.toFixed(2), highMatches });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

router.get('/applications', (req, res) => {
  try {
    const applications = getAll('applications');
    const jobs = getAll('jobs');
    const result = applications.map(app => {
      const job = jobs.find(j => j.id === app.jobId);
      return {
        ...app,
        jobTitle: job ? job.title : 'Unknown',
        postedBy: job ? job.postedBy : null
      };
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch applications' });
  }
});

router.get('/users', (req, res) => {
  try {
    const users = getAll('users').filter(u => u.role === 'recruiter').map(u => ({ id: u.id, name: u.name || u.email.split('@')[0] }));
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

router.post('/screen-job/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    const job = getAll('jobs').find(j => j.id === jobId);
    if (!job) return res.status(404).json({ error: 'Job not found' });

    const applications = getAll('applications').filter(a => a.jobId === jobId);
    if (!applications.length) return res.json({ results: [] });

    const resumes = [];
    const appMap = [];

    for (const app of applications) {
      let text = app.resumeText || '';
      // Fallback: read from persisted file if resumeText is empty
      if (!text && app.resumeFileName) {
        const filePath = path.join(__dirname, '../uploads', app.resumeFileName);
        if (fs.existsSync(filePath)) {
          const buffer = fs.readFileSync(filePath);
          const ext = path.extname(app.resumeFileName).toLowerCase();
          if (ext === '.pdf') text = await extractPDF(buffer);
          else if (ext === '.docx') text = await extractDOCX(buffer);
        }
      }
      if (text.trim()) {
        resumes.push({ filename: app.resumeFileName || `applicant-${app.applicantId}`, text });
        appMap.push(app);
      }
    }

    if (!resumes.length) return res.json({ results: [] });

    const aiEngineUrl = process.env.AI_ENGINE_URL || 'http://localhost:5002';
    const response = await axios.post(aiEngineUrl + '/score', { jd: job.description, resumes });
    const aiResults = response.data.results || [];

    const enrichedResults = aiResults.map((r, i) => {
      const app = appMap[i];
      return {
        ...r,
        applicantId: app.applicantId,
        applicationId: app.id,
        appliedDate: app.appliedDate,
        status: app.status,
        resumeFileName: app.resumeFileName
      };
    });

    res.json({ results: enrichedResults });
  } catch (error) {
    console.error('Screen-job error:', error.message);
    res.status(500).json({ error: 'Screening failed' });
  }
});
router.post('/screen-custom', upload.array('resumes', 20), async (req, res) => {
  try {
    const { jobDescription, qualifications } = req.body;

    const jd = (jobDescription || '').toString().trim();
    const qualificationText = (qualifications || '').toString().trim();

    if (!jd) {
      return res.status(400).json({
        error: 'Job description is required.'
      });
    }

    if (!req.files || !req.files.length) {
      return res.status(400).json({
        error: 'Upload at least one resume (PDF or DOCX).'
      });
    }

    const resumes = [];

    for (const file of req.files) {
      try {
        const buffer = fs.readFileSync(file.path);
        let text = '';

        if (file.mimetype === 'application/pdf') {
          text = await extractPDF(buffer);
        } else if (
          file.mimetype ===
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        ) {
          text = await extractDOCX(buffer);
        }

        resumes.push({
          filename: file.originalname,
          text: text || ''
        });

        // cleanup uploaded temp file
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      } catch (fileError) {
        console.error('Resume parsing failed:', file.originalname, fileError);
      }
    }

    if (!resumes.length) {
      return res.json({ results: [] });
    }

    const fullJd = qualificationText
      ? `${jd}\n\nRequired Qualifications: ${qualificationText}`
      : jd;

    const aiEngineUrl =
      process.env.AI_ENGINE_URL || 'http://localhost:5002';

    console.log('Sending resumes to AI engine...');
    console.log('AI URL:', aiEngineUrl);
    console.log('Resume count:', resumes.length);

    const response = await axios.post(
      `${aiEngineUrl}/score`,
      {
        jd: fullJd,
        resumes
      },
      {
        timeout: 30000
      }
    );

    console.log('AI response:', response.data);

    const aiResults =
      response.data.results ||
      response.data ||
      [];

    const qualificationList = qualificationText
      .split(',')
      .map(q => q.trim())
      .filter(Boolean);

    const formattedResults = aiResults.map((r, index) => {
      let score = 0;

      // handle different AI response formats
      if (typeof r.score === 'number') {
        score = r.score;
      } else if (typeof r.similarity_score === 'number') {
        score =
          r.similarity_score <= 1
            ? Math.round(r.similarity_score * 100)
            : Math.round(r.similarity_score);
      } else if (typeof r.similarity === 'number') {
        score =
          r.similarity <= 1
            ? Math.round(r.similarity * 100)
            : Math.round(r.similarity);
      }

      score = Math.max(0, Math.min(100, score));

      const resumeText =
        resumes[index]?.text?.toLowerCase() || '';

      const matchedKeywords = qualificationList.filter(q =>
        resumeText.includes(q.toLowerCase())
      );

      const missingKeywords = qualificationList.filter(
        q => !resumeText.includes(q.toLowerCase())
      );

      return {
        filename:
          r.filename ||
          resumes[index]?.filename ||
          `resume-${index + 1}`,

        score,

        category:
          score >= 75
            ? 'High'
            : score >= 50
            ? 'Medium'
            : 'Low',

        matchedKeywords,
        missingKeywords
      };
    });

    formattedResults.sort((a, b) => b.score - a.score);

    res.json({
      results: formattedResults
    });
  } catch (error) {
    console.error(
      'Screen-custom error:',
      error.response?.data || error.message
    );

    res.status(500).json({
      error: 'Screening failed',
      details: error.message
    });
  }
});
module.exports = router;