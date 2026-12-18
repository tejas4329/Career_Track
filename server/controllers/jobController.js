import mongoose from 'mongoose';
import CatalogJob from '../models/CatalogJob.js';
import LiveJob from '../models/LiveJob.js';
import Application from '../models/Application.js';
import Project from '../models/Project.js';
import DSAProblem from '../models/DSAProblem.js';
import User from '../models/User.js';
import { getDomain } from '../config/domains.js';
import { calculateSkillLevels } from '../services/skillCalculator.js';
import {
  calculateJobMatchScore,
  filterCatalogJobs,
  findDuplicateSavedApplication,
  saveCatalogJobForUser,
} from '../services/jobService.js';
import {
  getLiveJobsWithCache,
  inferSkillsFromJobTitle,
  saveLiveJobForUser,
} from '../services/liveJobService.js';
import {
  USER_RESOURCE_LIMITS,
  JOB_REPORT_RULES,
  checkUserResourceLimit,
} from '../config/limits.js';

// @desc    Get curated catalog jobs enriched with user matchScore and saved state
// @route   GET /api/jobs/catalog?domain=&search=&location=&level=&sort=&hideBroken=
// @access  Private
export const getCatalogJobs = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const requestedDomain = typeof req.query.domain === 'string' ? req.query.domain.trim() : '';
    const domainKey =
      requestedDomain === 'mern' || requestedDomain === 'data_analyst'
        ? requestedDomain
        : req.user.domain || (req.user.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern');

    const domainConfig = getDomain(domainKey);

    const [user, projects, dsaProblems, applications, catalogJobs] = await Promise.all([
      User.findById(userId).select('-password').lean(),
      Project.find({ userId }).lean(),
      DSAProblem.find({ userId }).lean(),
      Application.find({ userId }).lean(),
      CatalogJob.find({ domain: domainKey, active: true }).sort({ order: 1, _id: 1 }).lean(),
    ]);

    const calculatedSkills = calculateSkillLevels(
      user || req.user,
      projects,
      dsaProblems,
      user?.certifications || [],
      domainConfig
    );

    const enriched = catalogJobs.map((job) => {
      const { matchScore, matchedSkills, missingSkills } = calculateJobMatchScore(
        job.skills,
        calculatedSkills,
        domainConfig
      );
      const savedApp = findDuplicateSavedApplication(applications, job);

      const { reportedBy = [], ...publicJob } = job;
      const hasReported = reportedBy.some((uid) => String(uid) === String(userId));

      return {
        ...publicJob,
        hasReported,
        matchScore,
        matchedSkills,
        missingSkills,
        isSaved: Boolean(savedApp),
        savedApplicationId: savedApp ? savedApp._id : null,
      };
    });

    const filtered = filterCatalogJobs(enriched, {
      search: req.query.search,
      location: req.query.location,
      level: req.query.level,
      hideBroken: req.query.hideBroken === 'true',
    });

    const sortMode = req.query.sort === 'match' ? 'match' : 'order';
    if (sortMode === 'match') {
      filtered.sort((a, b) => (b.matchScore ?? -1) - (a.matchScore ?? -1) || a.order - b.order);
    }

    return res.json({
      success: true,
      domain: domainKey,
      count: filtered.length,
      data: filtered,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Save a curated catalog job to user's Applications (idempotent)
// @route   POST /api/jobs/catalog/:id/save
// @access  Private
export const saveCatalogJob = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid catalog job ID format',
      });
    }

    const catalogJob = await CatalogJob.findById(id).lean();
    if (!catalogJob) {
      return res.status(404).json({
        success: false,
        message: 'Catalog job not found',
      });
    }

    const limitErr = await checkUserResourceLimit(
      Application,
      req.user._id,
      USER_RESOURCE_LIMITS.applications,
      'job applications'
    );
    if (limitErr) {
      return res.status(limitErr.status).json({ success: false, message: limitErr.message });
    }

    const { application, created } = await saveCatalogJobForUser(req.user._id, catalogJob);

    return res.status(created ? 201 : 200).json({
      success: true,
      alreadySaved: !created,
      message: created ? 'Job saved to Applications' : 'Job is already saved in Applications',
      data: application,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Report a broken job link on a curated catalog entry
// @route   POST /api/jobs/catalog/:id/report-broken
// @access  Private
export const reportBrokenCatalogJob = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid catalog job ID format',
      });
    }

    let updatedJob = await CatalogJob.findOneAndUpdate(
      {
        _id: id,
        active: true,
        reportedBy: { $ne: userId },
        brokenReports: { $lt: JOB_REPORT_RULES.maxReportedByStored },
      },
      {
        $addToSet: { reportedBy: userId },
        $inc: { brokenReports: 1 },
        $set: { lastReportedAt: new Date() },
      },
      { returnDocument: 'after' }
    ).lean();

    if (!updatedJob) {
      const existing = await CatalogJob.findById(id)
        .select('_id active brokenReports isBroken lastReportedAt reportedBy')
        .lean();

      if (!existing || !existing.active) {
        return res.status(404).json({
          success: false,
          message: 'Catalog job not found',
        });
      }

      const alreadyReported = (existing.reportedBy || []).some(
        (uid) => String(uid) === String(userId)
      );
      if (alreadyReported) {
        return res.status(409).json({
          success: false,
          alreadyReported: true,
          message: 'You have already reported this job link.',
        });
      }

      return res.json({
        success: true,
        alreadyFlagged: true,
        message: 'This job link has already been flagged for review.',
        data: {
          _id: existing._id,
          brokenReports: existing.brokenReports,
          isBroken: existing.isBroken,
          hasReported: false,
          lastReportedAt: existing.lastReportedAt,
        },
      });
    }

    if (updatedJob.brokenReports >= JOB_REPORT_RULES.brokenThreshold && !updatedJob.isBroken) {
      const promoted = await CatalogJob.findOneAndUpdate(
        {
          _id: id,
          isBroken: false,
          brokenReports: { $gte: JOB_REPORT_RULES.brokenThreshold },
        },
        { $set: { isBroken: true } },
        { returnDocument: 'after' }
      ).lean();

      if (promoted) {
        updatedJob = promoted;
      } else {
        updatedJob.isBroken = true;
      }
    }

    return res.json({
      success: true,
      message: 'Broken link reported. Thank you for helping keep the catalog accurate.',
      data: {
        _id: updatedJob._id,
        brokenReports: updatedJob.brokenReports,
        isBroken: updatedJob.isBroken,
        hasReported: true,
        lastReportedAt: updatedJob.lastReportedAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get cached live job openings for user's domain (auto-refreshes if > 6h stale)
// @route   GET /api/jobs/live?domain=&search=&location=
// @access  Private
export const getLiveJobs = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const requestedDomain = typeof req.query.domain === 'string' ? req.query.domain.trim() : '';
    const domainKey =
      requestedDomain === 'mern' || requestedDomain === 'data_analyst'
        ? requestedDomain
        : req.user.domain || (req.user.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern');

    const domainConfig = getDomain(domainKey);
    const forceRefresh = req.query.refresh === 'true';

    const [cacheResult, user, projects, dsaProblems, applications] = await Promise.all([
      getLiveJobsWithCache(domainKey, { forceRefresh }),
      User.findById(userId).select('-password').lean(),
      Project.find({ userId }).lean(),
      DSAProblem.find({ userId }).lean(),
      Application.find({ userId }).lean(),
    ]);

    const calculatedSkills = calculateSkillLevels(
      user || req.user,
      projects,
      dsaProblems,
      user?.certifications || [],
      domainConfig
    );

    const searchLower =
      typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const locationLower =
      typeof req.query.location === 'string' ? req.query.location.trim().toLowerCase() : '';

    const enriched = (cacheResult.jobs || [])
      .filter((job) => {
        if (locationLower && !(job.location || '').toLowerCase().includes(locationLower)) {
          return false;
        }
        if (searchLower) {
          const hay = `${job.company} ${job.title} ${job.location}`.toLowerCase();
          if (!hay.includes(searchLower)) return false;
        }
        return true;
      })
      .map((job) => {
        const inferredSkills = inferSkillsFromJobTitle(job.title, domainConfig);
        const { matchScore, matchedSkills, missingSkills } = calculateJobMatchScore(
          inferredSkills,
          calculatedSkills,
          domainConfig
        );

        const externalKey = `${job.source}:${job.externalId}`;
        const savedApp =
          applications.find((a) => a.externalJobKey === externalKey) ||
          findDuplicateSavedApplication(applications, job);

        return {
          ...job,
          inferredSkills,
          matchScore,
          matchedSkills,
          missingSkills,
          isSaved: Boolean(savedApp),
          savedApplicationId: savedApp ? savedApp._id : null,
        };
      });

    return res.json({
      success: true,
      domain: domainKey,
      refreshed: cacheResult.refreshed,
      latestFetchedAt: cacheResult.latestFetchedAt,
      count: enriched.length,
      data: enriched,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Save a live job opening to user's Applications (idempotent)
// @route   POST /api/jobs/live/:id/save
// @access  Private
export const saveLiveJob = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid live job ID format',
      });
    }

    const liveJob = await LiveJob.findById(id).lean();
    if (!liveJob) {
      return res.status(404).json({
        success: false,
        message: 'Live job not found or expired',
      });
    }

    const limitErr = await checkUserResourceLimit(
      Application,
      req.user._id,
      USER_RESOURCE_LIMITS.applications,
      'job applications'
    );
    if (limitErr) {
      return res.status(limitErr.status).json({ success: false, message: limitErr.message });
    }

    const { application, created } = await saveLiveJobForUser(req.user._id, liveJob);

    return res.status(created ? 201 : 200).json({
      success: true,
      alreadySaved: !created,
      message: created ? 'Live job saved to Applications' : 'Job is already saved in Applications',
      data: application,
    });
  } catch (error) {
    next(error);
  }
};

