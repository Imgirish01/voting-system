const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const errorHandler = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth.routes');
const adminRoutes = require('./routes/admin.routes');
const voterRoutes = require('./routes/voter.routes');
const candidateRoutes = require('./routes/candidate.routes');
const electionRoutes = require('./routes/election.routes');
const authController = require('./controllers/auth.controller');
const databaseController = require('./controllers/database.controller');
const db = require('./config/database');

const app = express();

// Middleware
const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  process.env.CLIENT_URL,
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // allow requests with no origin (like mobile apps, curl)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, true); // Dev flexible
    },
    credentials: true,
  })
);

app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health Check & Live Database Telemetry (supports both /api/health and /health)
app.get(['/api/health', '/health'], async (req, res) => {
  try {
    const dbStatus = await db.getDatabaseStatus();
    res.json({
      status: 'ONLINE',
      service: 'E-Voters API Portal',
      database: dbStatus,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.json({
      status: 'ONLINE',
      service: 'E-Voters API Portal',
      database: { engine: 'FALLBACK', connected: false, error: err.message },
      timestamp: new Date().toISOString(),
    });
  }
});

// Public lightweight database status endpoint
app.get(['/api/database/status', '/database/status'], databaseController.getStatus);

// Mount Routes (support both /api/* and direct routes for Vercel rewrites)
app.use(['/api/auth', '/auth'], authRoutes);
app.get(['/api/voters/list', '/voters/list'], authController.listVoters);
app.post(['/api/voters/create', '/voters/create'], authController.createVoter);
app.post(['/api/candidates/create', '/candidates/create'], authController.createQuickCandidate);
app.use(['/api/admin', '/admin'], adminRoutes);
app.use(['/api/voters', '/api/voter', '/voters', '/voter'], voterRoutes);
app.use(['/api/candidates', '/api/candidate', '/candidates', '/candidate'], candidateRoutes);
app.use(['/api/elections', '/api/election', '/elections', '/election'], electionRoutes);

// 404 handler
app.use((req, res, next) => {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// Centralized Error Handler
app.use(errorHandler);

module.exports = app;

