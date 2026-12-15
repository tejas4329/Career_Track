import mongoose from 'mongoose';
import Project from '../models/Project.js';
import { logActivity } from '../utils/createActivity.js';
import { USER_RESOURCE_LIMITS, checkUserResourceLimit } from '../config/limits.js';

const escapeRegex = (s = '') => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const normalizeChecklist = (checklist) => {
  if (!Array.isArray(checklist)) return [];
  const seen = new Set();
  const normalized = [];
  for (const raw of checklist) {
    if (typeof raw !== 'string') continue;
    const item = raw.trim().toLowerCase();
    if (!item || seen.has(item)) continue;
    seen.add(item);
    normalized.push(item);
  }
  return normalized;
};

// @desc    Get all projects for the authenticated user
// @route   GET /api/projects
// @access  Private
export const getProjects = async (req, res, next) => {
  try {
    const { search, status } = req.query;

    let query = { userId: req.user._id };

    if (status) {
      query.status = status;
    }

    if (search) {
      const safeSearch = escapeRegex(search);
      query.$or = [
        { name: { $regex: safeSearch, $options: 'i' } },
        { description: { $regex: safeSearch, $options: 'i' } },
        { technologies: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    const projects = await Project.find(query).sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: projects.length,
      data: projects,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new project
// @route   POST /api/projects
// @access  Private
export const createProject = async (req, res, next) => {
  try {
    const { name, description, technologies, checklist, status, githubUrl, liveUrl, startDate, endDate } = req.body;

    if (!name || !description) {
      return res.status(400).json({
        success: false,
        message: 'Project name and description are required',
      });
    }

    const limitErr = await checkUserResourceLimit(
      Project,
      req.user._id,
      USER_RESOURCE_LIMITS.projects,
      'projects'
    );
    if (limitErr) {
      return res.status(limitErr.status).json({ success: false, message: limitErr.message });
    }

    let parsedTech = [];
    if (Array.isArray(technologies)) {
      parsedTech = technologies.map((t) => t.trim()).filter(Boolean);
    } else if (typeof technologies === 'string') {
      parsedTech = technologies
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
    }

    const project = await Project.create({
      userId: req.user._id,
      name,
      description,
      technologies: parsedTech,
      checklist: checklist !== undefined ? normalizeChecklist(checklist) : [],
      status: status || 'In Progress',
      githubUrl: githubUrl || '',
      liveUrl: liveUrl || '',
      startDate: startDate || null,
      endDate: endDate || null,
    });

    await logActivity(
      req.user._id,
      'project',
      'created',
      `Created project: ${name}`
    );

    return res.status(201).json({
      success: true,
      message: 'Project created successfully',
      data: project,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single project by ID
// @route   GET /api/projects/:id
// @access  Private
export const getProjectById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid project ID format',
      });
    }

    const project = await Project.findOne({ _id: id, userId: req.user._id });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found',
      });
    }

    return res.json({
      success: true,
      data: project,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a project
// @route   PUT /api/projects/:id
// @access  Private
export const updateProject = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid project ID format',
      });
    }

    const project = await Project.findOne({ _id: id, userId: req.user._id });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found or unauthorized',
      });
    }

    const { name, description, technologies, checklist, status, githubUrl, liveUrl, startDate, endDate } = req.body;

    if (name) project.name = name;
    if (description) project.description = description;
    if (status) project.status = status;
    if (githubUrl !== undefined) project.githubUrl = githubUrl;
    if (liveUrl !== undefined) project.liveUrl = liveUrl;
    if (startDate !== undefined) project.startDate = startDate;
    if (endDate !== undefined) project.endDate = endDate;

    if (checklist !== undefined) {
      project.checklist = normalizeChecklist(checklist);
    }

    if (technologies !== undefined) {
      if (Array.isArray(technologies)) {
        project.technologies = technologies.map((t) => t.trim()).filter(Boolean);
      } else if (typeof technologies === 'string') {
        project.technologies = technologies
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);
      }
    }

    const updatedProject = await project.save();

    await logActivity(
      req.user._id,
      'project',
      'updated',
      `Updated project: ${updatedProject.name}`
    );

    return res.json({
      success: true,
      message: 'Project updated successfully',
      data: updatedProject,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a project
// @route   DELETE /api/projects/:id
// @access  Private
export const deleteProject = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid project ID format',
      });
    }

    const project = await Project.findOneAndDelete({ _id: id, userId: req.user._id });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found or unauthorized',
      });
    }

    return res.json({
      success: true,
      message: 'Project deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};
