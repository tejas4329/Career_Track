import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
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

import { initSnapshotCron } from './services/snapshotService.js';
import { initDemoResetCron } from './services/seedService.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';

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
const isTest = process.env.NODE_ENV === 'test';

export function createApp() {
  const app = express();

  if (isProduction) {
    app.set('trust proxy', 1);
  }

  // Security headers
  app.use(helmet());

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

  // Body parsers with strict 100kb limit + NoSQL operator sanitization
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));
  app.use(cookieParser());
  app.use(mongoSanitize());

  // Rate limits (strict on auth login/register, looser across API)
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => isTest,
    message: {
      success: false,
      message: 'Too many authentication attempts. Please try again later.',
    },
  });

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 400,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => isTest || req.path === '/health',
    message: {
      success: false,
      message: 'Too many requests. Please slow down and try again.',
    },
  });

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

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

if (process.env.NODE_ENV !== 'test') {
  await connectDB();

  const app = createApp();
  const snapshotTask = initSnapshotCron();
  const demoResetTask = initDemoResetCron();

  const PORT = process.env.PORT || 5000;
  const server = app.listen(PORT, () => {
    console.log(
      `[CareerTrack Server]: Running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`
    );
  });

  let shuttingDown = false;
  const shutdown = async (signal, exitCode = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[CareerTrack Server]: ${signal} received. Shutting down gracefully...`);

    try {
      snapshotTask?.stop?.();
      demoResetTask?.stop?.();
    } catch {
      // ignore cron stop errors
    }

    await new Promise((resolve) => {
      server.close(() => resolve());
      setTimeout(resolve, 5000).unref();
    });

    try {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close(false);
      }
    } catch (err) {
      console.error('[Shutdown DB Error]:', err.message);
    }

    process.exit(exitCode);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM', 0));
  process.on('SIGINT', () => shutdown('SIGINT', 0));
  process.on('unhandledRejection', (reason) => {
    console.error('[Unhandled Rejection]:', reason);
  });
  process.on('uncaughtException', (err) => {
    console.error('[Uncaught Exception]:', err);
    shutdown('uncaughtException', 1);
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
}
