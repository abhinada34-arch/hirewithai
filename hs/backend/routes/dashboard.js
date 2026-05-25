const express = require('express');
const { getAll } = require('../utils/db');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

// GET /api/dashboard - protected, returns applicant dashboard data
router.get('/', authMiddleware(), (req, res) => {
  try {
    const applications = getAll('applications').filter(app => app.applicantId === req.user.userId);
    const jobs = getAll('jobs');
    const dashboardData = applications.map(app => {
      const job = jobs.find(j => j.id === app.jobId);
      return {
        id: app.id,
        jobTitle: job ? job.title : 'Unknown',
        department: job ? job.department : 'Unknown',
        appliedDate: app.appliedDate,
        status: app.status,
        score: app.score,
        resumeFileName: app.resumeFileName || null
      };
    });
    res.json(dashboardData);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch dashboard' });
  }
});

module.exports = router;