import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';

import connectDB from './config/db.js';
import { validateEnv } from './config/env.js';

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
import meRoutes from './routes/meRoutes.js';
import resumeRoutes from './routes/resumeRoutes.js';

import { initSnapshotCron } from './services/snapshotService.js';
import { initDemoResetCron } from './services/seedService.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';
import { authLimiter, apiLimiter } from './middleware/rateLimiters.js';
import { createShutdownController, registerProcessHandlers } from './utils/shutdown.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();

// Fail fast if critical environment variables are missing or weak in production
try {
  validateEnv(process.env);
} catch (err) {
  console.error(`[Startup Config Error]: ${err.message}`);
  process.exit(1);
}

const normalizeOrigin = (url) =>
  typeof url === 'string' ? url.trim().replace(/\/+$/, '') : '';
const isProduction = process.env.NODE_ENV === 'production';

export function createApp({ isShuttingDown = () => false } = {}) {
  const app = express();

  app.set('etag', false);

  if (isProduction) {
    app.set('trust proxy', 1);
  }

  // Security headers
  app.use(helmet());

  // Prevent browser and intermediary caching for all /api responses (including pre-route errors)
  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Reject new incoming requests once graceful/fatal shutdown has started
  app.use((req, res, next) => {
    if (typeof isShuttingDown === 'function' && isShuttingDown()) {
      res.setHeader('Connection', 'close');
      return res.status(503).json({
        success: false,
        status: 'shutting_down',
        message: 'Server is shutting down',
      });
    }
    return next();
  });

  // Allowed origins strictly from CLIENT_URL (allowing localhost dev port when non-prod)
  const clientOrigins = String(process.env.CLIENT_URL || '')
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);
  const allowedOrigins = isProduction
    ? clientOrigins
    : Array.from(new Set([...clientOrigins, 'http://localhost:5173']));

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          return callback(null, true);
        }
        if (allowedOrigins.includes(normalizeOrigin(origin))) {
          return callback(null, true);
        }
        const corsErr = new Error('CORS origin not allowed');
        corsErr.statusCode = 403;
        return callback(corsErr);
      },
      credentials: true,
    })
  );

  // Allow up to 3mb for /api/resumes PDF uploads and 200kb for /api/profile avatar uploads; enforce 100kb everywhere else
  app.use('/api/resumes', express.json({ limit: '3mb' }));
  app.use('/api/profile', express.json({ limit: '200kb' }));
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));
  app.use(cookieParser());
  app.use(mongoSanitize());

  // Rate limits (strict on auth login/register, looser across API)
  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/register', authLimiter);
  app.use('/api', apiLimiter);

  // Health check verifying DB connection readiness
  app.get('/api/health', (req, res) => {
    const dbConnected = mongoose.connection.readyState === 1;
    res.status(dbConnected ? 200 : 503).json({
      status: dbConnected ? 'ok' : 'degraded',
      success: dbConnected,
      db: dbConnected ? 'connected' : 'disconnected',
      message: dbConnected
        ? 'CareerTrack API running smoothly'
        : 'Database connection unavailable',
    });
  });

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/me', meRoutes);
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
  app.use('/api/resumes', resumeRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

if (process.env.NODE_ENV !== 'test') {
  const shutdownController = createShutdownController({
    isDbConnected: () => mongoose.connection.readyState !== 0,
    closeDb: () => mongoose.connection.close(false),
  });
  registerProcessHandlers(process, shutdownController);

  const PORT = process.env.PORT || 5000;

  try {
    await connectDB();

    if (!shutdownController.isShuttingDown()) {
      const app = createApp({
        isShuttingDown: () => shutdownController.isShuttingDown(),
      });

      shutdownController.addTask(initSnapshotCron());
      shutdownController.addTask(initDemoResetCron());

      if (!shutdownController.isShuttingDown()) {
        const server = app.listen(PORT, () => {
          console.log(
            `[CareerTrack Server]: Running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`
          );
        });
        shutdownController.setServer(server);

        server.on('error', (err) => {
          if (err.code === 'EADDRINUSE') {
            console.error(
              `[CareerTrack Server]: Port ${PORT} is already in use.\n` +
              `  → Stop the other process or set a different PORT in your .env file.`
            );
            shutdownController.shutdown('EADDRINUSE', 1);
          } else {
            console.error('[CareerTrack Server Error]:', err);
            shutdownController.shutdown('serverError', 1);
          }
        });
      }
    }
  } catch (err) {
    console.error('[Startup Error]:', err);
    await shutdownController.shutdown('startupError', 1);
  }
}
