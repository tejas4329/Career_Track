import mongoose from 'mongoose';
import CatalogProblem from '../models/CatalogProblem.js';
import DSAProblem from '../models/DSAProblem.js';
import { logActivity } from '../utils/createActivity.js';
import {
  capitalizeDifficulty,
  getActiveSheetForDomain,
  mergeCatalogWithProgress,
  normalizeProgressStatus,
} from '../services/catalogService.js';

// @desc    Get catalog problems merged with authenticated user's progress
// @route   GET /api/catalog?sheet=&topic=&difficulty=
// @access  Private
export const getCatalog = async (req, res, next) => {
  try {
    const domainKey =
      req.user.domain ||
      (req.user.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern');
    const requestedSheet =
      typeof req.query.sheet === 'string' ? req.query.sheet.trim().toLowerCase() : '';
    const activeSheet = requestedSheet || getActiveSheetForDomain(domainKey);

    const query = {};
    if (activeSheet) {
      query.sheet = activeSheet;
    }
    if (typeof req.query.topic === 'string' && req.query.topic.trim()) {
      query.topic = req.query.topic.trim();
    }
    if (typeof req.query.difficulty === 'string' && req.query.difficulty.trim()) {
      query.difficulty = req.query.difficulty.trim().toLowerCase();
    }

    const catalogItems = await CatalogProblem.find(query)
      .sort({ order: 1, _id: 1 })
      .lean();

    const catalogIds = catalogItems.map((item) => item._id);
    const userProblems =
      catalogIds.length > 0
        ? await DSAProblem.find({
            userId: req.user._id,
            catalogId: { $in: catalogIds },
          }).lean()
        : [];

    const merged = mergeCatalogWithProgress(catalogItems, userProblems);

    return res.json({
      success: true,
      sheet: activeSheet,
      domain: domainKey,
      count: merged.length,
      data: merged,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update or create user's progress for a catalog problem
// @route   PATCH /api/catalog/:id/progress
// @access  Private
export const updateCatalogProgress = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid catalog problem ID format',
      });
    }

    const catalogProblem = await CatalogProblem.findById(id).lean();
    if (!catalogProblem) {
      return res.status(404).json({
        success: false,
        message: 'Catalog problem not found',
      });
    }

    const { status, solvedDate, notes } = req.body;
    let normalizedStatus = null;

    if (status !== undefined) {
      normalizedStatus = normalizeProgressStatus(status);
      if (!normalizedStatus) {
        return res.status(400).json({
          success: false,
          message: 'Invalid status. Must be one of: Not Started, Attempted, Solved, Revisit',
        });
      }
    }

    const existing = await DSAProblem.findOne({
      userId: req.user._id,
      catalogId: catalogProblem._id,
    });

    const wasSolved = existing?.status === 'Solved';
    let savedProgress;

    if (existing) {
      if (normalizedStatus) {
        existing.status = normalizedStatus;
      }
      if (notes !== undefined) {
        existing.notes = String(notes);
      }
      if (solvedDate !== undefined) {
        existing.solvedDate = solvedDate ? new Date(solvedDate) : null;
      } else if (normalizedStatus === 'Solved' && !existing.solvedDate) {
        existing.solvedDate = new Date();
      } else if (normalizedStatus === 'Not Started') {
        existing.solvedDate = null;
      }

      savedProgress = await existing.save();
    } else {
      const finalStatus = normalizedStatus || 'Not Started';
      const finalSolvedDate =
        solvedDate !== undefined
          ? solvedDate
            ? new Date(solvedDate)
            : null
          : finalStatus === 'Solved'
          ? new Date()
          : null;

      savedProgress = await DSAProblem.create({
        userId: req.user._id,
        catalogId: catalogProblem._id,
        problemName: catalogProblem.title,
        platform: catalogProblem.platform || 'LeetCode',
        problemUrl: catalogProblem.url || '',
        type: catalogProblem.domain === 'data_analyst' ? 'sql' : 'dsa',
        topic: catalogProblem.topic,
        difficulty: capitalizeDifficulty(catalogProblem.difficulty),
        status: finalStatus,
        solvedDate: finalSolvedDate,
        notes: notes !== undefined ? String(notes) : '',
      });
    }

    if (!wasSolved && savedProgress.status === 'Solved') {
      await logActivity(
        req.user._id,
        'problem',
        'completed',
        `Solved ${catalogProblem.title} (${capitalizeDifficulty(catalogProblem.difficulty)})`
      );
    }

    const mergedItem = mergeCatalogWithProgress([catalogProblem], [savedProgress])[0];

    return res.json({
      success: true,
      message: 'Catalog progress updated successfully',
      data: mergedItem,
    });
  } catch (error) {
    next(error);
  }
};

