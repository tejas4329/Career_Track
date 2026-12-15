import mongoose from 'mongoose';
import DSAProblem from '../models/DSAProblem.js';
import { logActivity } from '../utils/createActivity.js';
import { USER_RESOURCE_LIMITS, checkUserResourceLimit } from '../config/limits.js';

const escapeRegex = (s = '') => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// @desc    Get all DSA problems for the authenticated user
// @route   GET /api/dsa
// @access  Private
export const getDSAProblems = async (req, res, next) => {
  try {
    const { search, topic, difficulty, status, sort, type, customOnly } = req.query;

    const query = { userId: req.user._id };
    const andConditions = [];

    if (customOnly === 'true') {
      andConditions.push({
        $or: [{ catalogId: null }, { catalogId: { $exists: false } }],
      });
    }

    if (type) {
      query.type = type;
    }

    if (topic) {
      query.topic = topic;
    }

    if (difficulty) {
      query.difficulty = difficulty;
    }

    if (status) {
      query.status = status;
    }

    if (search) {
      const safeSearch = escapeRegex(search);
      andConditions.push({
        $or: [
          { problemName: { $regex: safeSearch, $options: 'i' } },
          { notes: { $regex: safeSearch, $options: 'i' } },
          { platform: { $regex: safeSearch, $options: 'i' } },
        ],
      });
    }

    if (andConditions.length > 0) {
      query.$and = andConditions;
    }

    let sortOption = { createdAt: -1 };
    if (sort === 'oldest') {
      sortOption = { createdAt: 1 };
    } else if (sort === 'solvedDate') {
      sortOption = { solvedDate: -1 };
    } else if (sort === 'name') {
      sortOption = { problemName: 1 };
    }

    const problems = await DSAProblem.find(query).sort(sortOption);

    return res.json({
      success: true,
      count: problems.length,
      data: problems,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new DSA problem
// @route   POST /api/dsa
// @access  Private
export const createDSAProblem = async (req, res, next) => {
  try {
    const { problemName, platform, problemUrl, topic, difficulty, status, solvedDate, notes, type } = req.body;

    if (!problemName || !topic || !difficulty) {
      return res.status(400).json({
        success: false,
        message: 'Problem name, topic, and difficulty are required fields',
      });
    }

    const limitErr = await checkUserResourceLimit(
      DSAProblem,
      req.user._id,
      USER_RESOURCE_LIMITS.dsaProblems,
      'DSA/SQL problems'
    );
    if (limitErr) {
      return res.status(limitErr.status).json({ success: false, message: limitErr.message });
    }

    const problem = await DSAProblem.create({
      userId: req.user._id,
      problemName,
      type: type || 'dsa',
      platform: platform || 'LeetCode',
      problemUrl: problemUrl || '',
      topic,
      difficulty,
      status: status || 'Solved',
      solvedDate: solvedDate || Date.now(),
      notes: notes || '',
    });

    // Log Activity
    const actMsg = problem.status === 'Solved'
      ? `Solved ${problemName} (${difficulty})`
      : `Added problem: ${problemName} (${topic})`;
    await logActivity(req.user._id, 'problem', 'created', actMsg);

    return res.status(201).json({
      success: true,
      message: 'DSA problem added successfully',
      data: problem,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single DSA problem by ID
// @route   GET /api/dsa/:id
// @access  Private
export const getDSAProblemById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid DSA problem ID format',
      });
    }

    const problem = await DSAProblem.findOne({ _id: id, userId: req.user._id });

    if (!problem) {
      return res.status(404).json({
        success: false,
        message: 'DSA problem not found',
      });
    }

    return res.json({
      success: true,
      data: problem,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a DSA problem
// @route   PUT /api/dsa/:id
// @access  Private
export const updateDSAProblem = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid DSA problem ID format',
      });
    }

    const problem = await DSAProblem.findOne({ _id: id, userId: req.user._id });

    if (!problem) {
      return res.status(404).json({
        success: false,
        message: 'DSA problem not found or unauthorized',
      });
    }

    const { problemName, platform, problemUrl, topic, difficulty, status, solvedDate, notes, type } = req.body;
    const oldStatus = problem.status;

    if (problemName) problem.problemName = problemName;
    if (type) problem.type = type;
    if (platform) problem.platform = platform;
    if (problemUrl !== undefined) problem.problemUrl = problemUrl;
    if (topic) problem.topic = topic;
    if (difficulty) problem.difficulty = difficulty;
    if (status) problem.status = status;
    if (solvedDate !== undefined) {
      problem.solvedDate = solvedDate ? new Date(solvedDate) : null;
    }
    if (notes !== undefined) problem.notes = notes;

    const updatedProblem = await problem.save();

    if (oldStatus !== 'Solved' && updatedProblem.status === 'Solved') {
      await logActivity(
        req.user._id,
        'problem',
        'completed',
        `Solved ${updatedProblem.problemName} (${updatedProblem.difficulty})`
      );
    }

    return res.json({
      success: true,
      message: 'DSA problem updated successfully',
      data: updatedProblem,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a DSA problem
// @route   DELETE /api/dsa/:id
// @access  Private
export const deleteDSAProblem = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid DSA problem ID format',
      });
    }

    const problem = await DSAProblem.findOneAndDelete({ _id: id, userId: req.user._id });

    if (!problem) {
      return res.status(404).json({
        success: false,
        message: 'DSA problem not found or unauthorized',
      });
    }

    return res.json({
      success: true,
      message: 'DSA problem deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};
