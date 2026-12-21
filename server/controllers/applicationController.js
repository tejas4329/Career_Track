import mongoose from 'mongoose';
import Application from '../models/Application.js';
import Resume from '../models/Resume.js';
import { logActivity } from '../utils/createActivity.js';
import { USER_RESOURCE_LIMITS, checkUserResourceLimit } from '../config/limits.js';

const escapeRegex = (s = '') => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// @desc    Get all applications for the authenticated user
// @route   GET /api/applications
// @access  Private
export const getApplications = async (req, res, next) => {
  try {
    const { search, status, sort } = req.query;

    let query = { userId: req.user._id };

    if (status) {
      query.status = status;
    }

    if (search) {
      const safeSearch = escapeRegex(search);
      query.$or = [
        { company: { $regex: safeSearch, $options: 'i' } },
        { role: { $regex: safeSearch, $options: 'i' } },
        { location: { $regex: safeSearch, $options: 'i' } },
        { notes: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    let sortOption = { dateApplied: -1 };
    if (sort === 'oldest') {
      sortOption = { dateApplied: 1 };
    } else if (sort === 'company') {
      sortOption = { company: 1 };
    }

    const applications = await Application.find(query).sort(sortOption);

    return res.json({
      success: true,
      count: applications.length,
      data: applications,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new application
// @route   POST /api/applications
// @access  Private
export const createApplication = async (req, res, next) => {
  try {
    const { company, role, jobUrl, location, dateApplied, status, notes, resumeId } = req.body;

    if (!company || !role) {
      return res.status(400).json({
        success: false,
        message: 'Company name and job role are required fields',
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

    let linkedResumeId = null;
    let linkedResumeTitle = '';
    if (resumeId) {
      if (!mongoose.Types.ObjectId.isValid(resumeId)) {
        return res.status(400).json({ success: false, message: 'Invalid resume ID format' });
      }
      const resumeDoc = await Resume.findOne({ _id: resumeId, userId: req.user._id })
        .select('title')
        .lean();
      if (!resumeDoc) {
        return res.status(404).json({ success: false, message: 'Linked resume not found' });
      }
      linkedResumeId = resumeDoc._id;
      linkedResumeTitle = resumeDoc.title;
    }

    const initialStatus = status || 'Applied';
    let initialDateApplied = null;
    if (initialStatus !== 'Saved') {
      initialDateApplied = dateApplied || Date.now();
    }

    const application = await Application.create({
      userId: req.user._id,
      company,
      role,
      jobUrl: jobUrl || '',
      location: location || '',
      dateApplied: initialDateApplied,
      status: initialStatus,
      notes: notes || '',
      resumeId: linkedResumeId,
      resumeTitle: linkedResumeTitle,
      interviewRounds: [],
    });

    await logActivity(
      req.user._id,
      'application',
      'created',
      initialStatus === 'Saved'
        ? `Saved job: ${company} for ${role}`
        : `Applied to ${company} for ${role}`
    );

    return res.status(201).json({
      success: true,
      message: 'Job application created successfully',
      data: application,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get application by ID
// @route   GET /api/applications/:id
// @access  Private
export const getApplicationById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid application ID format',
      });
    }

    const application = await Application.findOne({ _id: id, userId: req.user._id });

    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found',
      });
    }

    return res.json({
      success: true,
      data: application,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update an application
// @route   PUT /api/applications/:id
// @access  Private
export const updateApplication = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid application ID format',
      });
    }

    const application = await Application.findOne({ _id: id, userId: req.user._id });

    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found or unauthorized',
      });
    }

    const { company, role, jobUrl, location, dateApplied, status, notes, resumeId } = req.body;

    const prevStatus = application.status;
    if (company) application.company = company;
    if (role) application.role = role;
    if (jobUrl !== undefined) application.jobUrl = jobUrl;
    if (location !== undefined) application.location = location;
    if (notes !== undefined) application.notes = notes;
    if (resumeId !== undefined) {
      if (!resumeId) {
        application.resumeId = null;
        application.resumeTitle = '';
      } else {
        if (!mongoose.Types.ObjectId.isValid(resumeId)) {
          return res.status(400).json({ success: false, message: 'Invalid resume ID format' });
        }
        const resumeDoc = await Resume.findOne({ _id: resumeId, userId: req.user._id })
          .select('title')
          .lean();
        if (!resumeDoc) {
          return res.status(404).json({ success: false, message: 'Linked resume not found' });
        }
        application.resumeId = resumeDoc._id;
        application.resumeTitle = resumeDoc.title;
      }
    }

    if (status) {
      application.status = status;
      // Moving from Saved to Applied (or later) sets dateApplied
      if (prevStatus === 'Saved' && status !== 'Saved' && !application.dateApplied) {
        application.dateApplied = dateApplied || Date.now();
      } else if (status === 'Saved') {
        application.dateApplied = null;
      }
    }

    if (dateApplied !== undefined) {
      if (application.status !== 'Saved') {
        application.dateApplied = dateApplied;
      } else {
        application.dateApplied = null;
      }
    }

    const updatedApplication = await application.save();

    if (status && status !== prevStatus) {
      await logActivity(
        req.user._id,
        'application',
        'updated',
        `Moved ${application.company} to ${status} stage`
      );
    }

    return res.json({
      success: true,
      message: 'Application updated successfully',
      data: updatedApplication,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete an application
// @route   DELETE /api/applications/:id
// @access  Private
export const deleteApplication = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid application ID format',
      });
    }

    const application = await Application.findOneAndDelete({ _id: id, userId: req.user._id });

    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found or unauthorized',
      });
    }

    return res.json({
      success: true,
      message: 'Application deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

// =========================================
// EMBEDDED INTERVIEW ROUND CONTROLLERS
// =========================================

// @desc    Add an interview round to an application
// @route   POST /api/applications/:id/rounds
// @access  Private
export const addInterviewRound = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid application ID format',
      });
    }

    const application = await Application.findOne({ _id: id, userId: req.user._id });

    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found or unauthorized',
      });
    }

    if ((application.interviewRounds || []).length >= USER_RESOURCE_LIMITS.roundsPerApplication) {
      return res.status(400).json({
        success: false,
        message: `Limit reached: you can store up to ${USER_RESOURCE_LIMITS.roundsPerApplication} rounds per application.`,
      });
    }

    const { roundName, roundType, date, status, notes } = req.body;

    if (!roundName) {
      return res.status(400).json({
        success: false,
        message: 'Round name is required',
      });
    }

    const newRound = {
      roundName,
      roundType: roundType || 'Technical',
      date: date || Date.now(),
      status: status || 'Upcoming',
      notes: notes || '',
    };

    application.interviewRounds.push(newRound);
    await application.save();

    await logActivity(
      req.user._id,
      'round',
      'created',
      `Added interview round "${roundName}" for ${application.company}`
    );

    return res.status(201).json({
      success: true,
      message: 'Interview round added successfully',
      data: application,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update an interview round in an application
// @route   PUT /api/applications/:id/rounds/:roundId
// @access  Private
export const updateInterviewRound = async (req, res, next) => {
  try {
    const { id, roundId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(roundId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ID format',
      });
    }

    const application = await Application.findOne({ _id: id, userId: req.user._id });

    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found or unauthorized',
      });
    }

    const round = application.interviewRounds.id(roundId);
    if (!round) {
      return res.status(404).json({
        success: false,
        message: 'Interview round not found',
      });
    }

    const { roundName, roundType, date, status, notes } = req.body;

    if (roundName) round.roundName = roundName;
    if (roundType) round.roundType = roundType;
    if (date) round.date = date;
    if (status) round.status = status;
    if (notes !== undefined) round.notes = notes;

    await application.save();

    return res.json({
      success: true,
      message: 'Interview round updated successfully',
      data: application,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete an interview round from an application
// @route   DELETE /api/applications/:id/rounds/:roundId
// @access  Private
export const deleteInterviewRound = async (req, res, next) => {
  try {
    const { id, roundId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(roundId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ID format',
      });
    }

    const application = await Application.findOne({ _id: id, userId: req.user._id });

    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found or unauthorized',
      });
    }

    const round = application.interviewRounds.id(roundId);
    if (!round) {
      return res.status(404).json({
        success: false,
        message: 'Interview round not found',
      });
    }

    application.interviewRounds.pull(roundId);
    await application.save();

    return res.json({
      success: true,
      message: 'Interview round deleted successfully',
      data: application,
    });
  } catch (error) {
    next(error);
  }
};
