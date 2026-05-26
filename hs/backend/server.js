const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const { getAll, insert } = require('./utils/db');

const authRoutes = require('./routes/auth');
const jobsRoutes = require('./routes/jobs');
const dashboardRoutes = require('./routes/dashboard');
const recruiterRoutes = require('./routes/recruiter');
const applicantRoutes = require('./routes/applicant');

const frontendRoot = path.join(__dirname, '..', 'frontend');

const app = express();

app.use(cors({
  origin: true,
  credentials: true
}));
app.use(express.json());

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }
  next(err);
});

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/api/auth', authRoutes);
app.use('/api/jobs', jobsRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/recruiter', recruiterRoutes);
app.use('/api/applicant', applicantRoutes);

const indexHtml = path.join(frontendRoot, 'index.html');
app.get('/', (_req, res) => res.sendFile(indexHtml));
app.get('/index.html', (_req, res) => res.sendFile(indexHtml));
app.use(express.static(frontendRoot));

// Seed dummy data if not exists
const users = getAll('users');
if (users.length === 0) {
  const bcrypt = require('bcryptjs');
  const hashed1 = bcrypt.hashSync('password', 10);
  const hashed2 = bcrypt.hashSync('password', 10);
  insert('users', { id: '1', name: 'John Doe', email: 'john@example.com', password: hashed1, role: 'applicant' });
  insert('users', { id: '2', name: 'Jane Smith', email: 'jane@example.com', password: hashed2, role: 'applicant' });
}

const jobs = getAll('jobs');
if (jobs.length === 0) {
  insert('jobs', { id: '1', title: 'Software Engineer', department: 'Engineering', description: 'Develop software', skills: ['Node.js', 'React'], experience: '2 years', deadline: '2024-12-31' });
  insert('jobs', { id: '2', title: 'Data Analyst', department: 'Analytics', description: 'Analyze data', skills: ['Python', 'SQL'], experience: '1 year', deadline: '2024-11-30' });
}

const PORT = process.env.PORT || 5001;

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
});