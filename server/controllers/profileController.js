import mongoose from 'mongoose';
import User from '../models/User.js';
import { logActivity } from '../utils/createActivity.js';

// @desc    Get logged in user profile
// @route   GET /api/profile
// @access  Private
export const getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User profile not found',
      });
    }

    return res.json({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user profile basic info
// @route   PUT /api/profile
// @access  Private
export const updateProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User profile not found',
      });
    }

    const { name, targetRole, bio, githubUrl, linkedinUrl, resumeUrl, targets } = req.body;

    if (name) user.name = name;
    if (targetRole) user.targetRole = targetRole;
    if (bio !== undefined) user.bio = bio;
    if (githubUrl !== undefined) user.githubUrl = githubUrl;
    if (linkedinUrl !== undefined) user.linkedinUrl = linkedinUrl;
    if (resumeUrl !== undefined) user.resumeUrl = resumeUrl;
    if (targets && typeof targets === 'object') {
      if (!user.targets) user.targets = {};
      if (targets.dsaProblems !== undefined) {
        const parsed = Number(targets.dsaProblems);
        if (!isNaN(parsed) && parsed > 0) {
          user.targets.dsaProblems = parsed;
        }
      }
    }

    const updatedUser = await user.save();

    await logActivity(
      req.user._id,
      'profile',
      'updated',
      'Updated profile details'
    );

    return res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        targetRole: updatedUser.targetRole,
        bio: updatedUser.bio,
        githubUrl: updatedUser.githubUrl,
        linkedinUrl: updatedUser.linkedinUrl,
        resumeUrl: updatedUser.resumeUrl,
        skills: updatedUser.skills,
        targets: updatedUser.targets,
        certifications: updatedUser.certifications,
        createdAt: updatedUser.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

// =========================================
// EMBEDDED CERTIFICATION CONTROLLERS
// =========================================

// @desc    Add a certification to user profile
// @route   POST /api/profile/certifications
// @access  Private
export const addCertification = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User profile not found',
      });
    }

    const { name, organization, issueDate, credentialUrl, relatedSkills } = req.body;

    if (!name || !organization) {
      return res.status(400).json({
        success: false,
        message: 'Certification name and organization are required fields',
      });
    }

    let parsedSkills = [];
    if (Array.isArray(relatedSkills)) {
      parsedSkills = relatedSkills.map((s) => s.trim()).filter(Boolean);
    } else if (typeof relatedSkills === 'string') {
      parsedSkills = relatedSkills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }

    const newCert = {
      name,
      organization,
      issueDate: issueDate || Date.now(),
      credentialUrl: credentialUrl || '',
      relatedSkills: parsedSkills,
    };

    user.certifications.push(newCert);
    await user.save();

    await logActivity(
      req.user._id,
      'profile',
      'created',
      `Added certification: ${name} by ${organization}`
    );

    return res.status(201).json({
      success: true,
      message: 'Certification added successfully',
      data: user.certifications,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a certification in user profile
// @route   PUT /api/profile/certifications/:certId
// @access  Private
export const updateCertification = async (req, res, next) => {
  try {
    const { certId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(certId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid certification ID format',
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User profile not found',
      });
    }

    const cert = user.certifications.id(certId);
    if (!cert) {
      return res.status(404).json({
        success: false,
        message: 'Certification record not found',
      });
    }

    const { name, organization, issueDate, credentialUrl, relatedSkills } = req.body;

    if (name) cert.name = name;
    if (organization) cert.organization = organization;
    if (issueDate) cert.issueDate = issueDate;
    if (credentialUrl !== undefined) cert.credentialUrl = credentialUrl;

    if (relatedSkills !== undefined) {
      if (Array.isArray(relatedSkills)) {
        cert.relatedSkills = relatedSkills.map((s) => s.trim()).filter(Boolean);
      } else if (typeof relatedSkills === 'string') {
        cert.relatedSkills = relatedSkills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      }
    }

    await user.save();

    return res.json({
      success: true,
      message: 'Certification updated successfully',
      data: user.certifications,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a certification from user profile
// @route   DELETE /api/profile/certifications/:certId
// @access  Private
export const deleteCertification = async (req, res, next) => {
  try {
    const { certId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(certId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid certification ID format',
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User profile not found',
      });
    }

    const cert = user.certifications.id(certId);
    if (!cert) {
      return res.status(404).json({
        success: false,
        message: 'Certification record not found',
      });
    }

    user.certifications.pull(certId);
    await user.save();

    return res.json({
      success: true,
      message: 'Certification removed successfully',
      data: user.certifications,
    });
  } catch (error) {
    next(error);
  }
};
