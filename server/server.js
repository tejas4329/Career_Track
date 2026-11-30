import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import connectDB from './config/db.js';

import authRoutes from './routes/authRoutes.js';
import dsaRoutes from './routes/dsaRoutes.js';
import catalogRoutes from './routes/catalogRoutes.js';
import jobRoutes from './routes/jobRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import applicationRoutes from './routes/applicationRoutes.js';
import profileRoutes from './routes/profileRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import goalRoutes from './routes/goalRoutes.js';
import skillRoutes from './routes/skillRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import activityRoutes from './routes/activityRoutes.js';
import readinessRoutes from './routes/readinessRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import questionRoutes from './routes/questionRoutes.js';
import quizRoutes from './routes/quizRoutes.js';
import interviewRoutes from './routes/interviewRoutes.js';
import mockRoutes from './routes/mockRoutes.js';

import { initSnapshotCron } from './services/snapshotService.js';
import { initDemoResetCron } from './services/seedService.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';

import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();

// Connect to MongoDB database
connectDB();

const app = express();

const normalizeOrigin = (url) =>
  typeof url === 'string' ? url.trim().replace(/\/+$/, '') : '';
const isProduction = process.env.NODE_ENV === 'production';

if (isProduction) {
  app.set('trust proxy', 1);
}

// Allowed origins for CORS
const clientOrigin = normalizeOrigin(process.env.CLIENT_URL);
const allowedOrigins = isProduction
  ? [clientOrigin].filter(Boolean)
  : [clientOrigin, 'http://localhost:5173'].filter(Boolean);

// Enable strict CORS with credentials support
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) {
        return callback(null, true);
      }
      if (allowedOrigins.includes(normalizeOrigin(origin))) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);

// Body parser middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Cookie parser middleware
app.use(cookieParser());

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', success: true, message: 'CareerTrack API running smoothly' });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/dsa', dsaRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/goals', goalRoutes);
app.use('/api/skills', skillRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/readiness', readinessRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/quizzes', quizRoutes);
app.use('/api/interview', interviewRoutes);
app.use('/api/mocks', mockRoutes);

// Initialize daily snapshot scheduler (00:05 everyday)
initSnapshotCron();

// Initialize daily demo user reset job (00:00 UTC everyday)
initDemoResetCron();

// Custom Error Handling Middlewares
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(
    `[CareerTrack Server]: Running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`
  );
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(
      `[CareerTrack Server]: Port ${PORT} is already in use.\n` +
      `  → Stop the other process or set a different PORT in your .env file.`
    );
    process.exit(1);
  } else {
    throw err;
  }
});
