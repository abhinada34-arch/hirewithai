const express = require('express');
const { getAll, insert } = require('../utils/db');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

// GET /api/jobs - protected, returns list of jobs
router.get('/', authMiddleware(), (req, res) => {
  try {
    const jobs = getAll('jobs');
    res.json(jobs);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch jobs' });
  }
});

// POST /api/jobs - protected, submit job application
router.post('/apply', authMiddleware(), (req, res) => {
  try {
    const { jobId } = req.body;
    const job = getAll('jobs').find(j => j.id === jobId);
    if (!job) return res.status(404).json({ error: 'Job not found' });

    const application = {
      id: Date.now().toString(),
      jobId,
      applicantId: req.user.userId,
      status: 'Pending',
      appliedDate: new Date().toISOString()
    };
    insert('applications', application);
    res.json({ message: 'Application submitted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to submit application' });
  }
});

module.exports = router;