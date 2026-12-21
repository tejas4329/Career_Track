import mongoose from 'mongoose';
import User from '../models/User.js';
import Project from '../models/Project.js';
import DSAProblem from '../models/DSAProblem.js';
import Application from '../models/Application.js';
import { logActivity } from '../utils/createActivity.js';
import { DOMAINS, getDomain, seedMissingDomainSkills } from '../config/domains.js';
import { calculateReadiness } from '../services/readinessCalculator.js';
import { getCatalogReadinessContext } from '../services/catalogService.js';
import { takeSnapshotForUser } from '../services/snapshotService.js';
import { USER_RESOURCE_LIMITS } from '../config/limits.js';
import { prepareCredentialUpdates } from '../services/accountSecurity.js';
import generateToken from '../utils/generateToken.js';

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

    const userObj = user.toObject();
    const domainObj = getDomain(
      userObj.domain || (userObj.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern')
    );

    return res.json({
      success: true,
      data: {
        ...userObj,
        domain: domainObj.key,
        targetRole: domainObj.name,
      },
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

    const { name, email, currentPassword, domain, bio, githubUrl, linkedinUrl, resumeUrl, avatarUrl, targets } = req.body;

    const credentialResult = await prepareCredentialUpdates({
      user,
      email,
      currentPassword,
      findDuplicateEmail: (normalized, excludeId) =>
        User.findOne({ email: normalized, _id: { $ne: excludeId } }).lean(),
    });

    if (!credentialResult.ok) {
      return res.status(credentialResult.status).json({
        success: false,
        message: credentialResult.message,
      });
    }

    const previousDomainKey =
      user.domain || (user.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern');
    const isDomainChange = domain && ['mern', 'data_analyst'].includes(domain) && previousDomainKey !== domain;

    if (name) user.name = name;
    if (domain && ['mern', 'data_analyst'].includes(domain)) {
      const nextDomainObj = getDomain(domain);
      const prevDomainObj = getDomain(previousDomainKey);
      user.domain = nextDomainObj.key;
      user.targetRole = nextDomainObj.name;
      if (isDomainChange) {
        // Seed missing skills for the new domain while keeping all existing user data
        user.skills = seedMissingDomainSkills(user.skills, domain);
        user.markModified('skills');

        if (
          (!targets || targets.dsaProblems === undefined) &&
          (!user.targets?.dsaProblems || user.targets.dsaProblems === prevDomainObj.practice.targetCount)
        ) {
          if (!user.targets) user.targets = {};
          user.targets.dsaProblems = nextDomainObj.practice.targetCount;
        }
      }
    } else {
      const currentDomain = getDomain(previousDomainKey);
      user.domain = currentDomain.key;
      user.targetRole = currentDomain.name;
    }

    if (bio !== undefined) user.bio = bio;
    if (githubUrl !== undefined) user.githubUrl = githubUrl;
    if (linkedinUrl !== undefined) user.linkedinUrl = linkedinUrl;
    if (resumeUrl !== undefined) user.resumeUrl = resumeUrl;
    if (avatarUrl !== undefined) user.avatarUrl = avatarUrl;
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
    const rotatedToken = credentialResult.shouldRotateToken
      ? generateToken(res, updatedUser._id, updatedUser.tokenVersion ?? 0)
      : undefined;
    const activeDomainObj = getDomain(updatedUser.domain);

    // Recalculate readiness on domain switch or profile update
    const [projects, dsaProblems, applications] = await Promise.all([
      Project.find({ userId: req.user._id }),
      DSAProblem.find({ userId: req.user._id }),
      Application.find({ userId: req.user._id }),
    ]);

    const catalogContext = await getCatalogReadinessContext(updatedUser.domain);
    const readiness = calculateReadiness(updatedUser, projects, dsaProblems, applications, catalogContext);
    await takeSnapshotForUser(req.user._id, { user: updatedUser, projects, dsaProblems, applications, readiness });

    await logActivity(
      req.user._id,
      'profile',
      'updated',
      isDomainChange ? `Switched career domain to ${updatedUser.targetRole}` : 'Updated profile details'
    );

    return res.status(200).json({
      success: true,
      message: isDomainChange
        ? `Domain changed to ${activeDomainObj.name}`
        : 'Profile updated successfully',
      data: {
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        domain: updatedUser.domain,
        targetRole: updatedUser.targetRole,
        domainLabel: activeDomainObj.name,
        practiceLabel: activeDomainObj.practice.label,
        catalogSheet: activeDomainObj.practice.catalogSheet,
        catalogSheetLabel: activeDomainObj.practice.catalogSheetLabel,
        bio: updatedUser.bio,
        githubUrl: updatedUser.githubUrl,
        linkedinUrl: updatedUser.linkedinUrl,
        resumeUrl: updatedUser.resumeUrl,
        avatarUrl: updatedUser.avatarUrl,
        skills: updatedUser.skills,
        targets: updatedUser.targets,
        certifications: updatedUser.certifications,
        createdAt: updatedUser.createdAt,
        readiness,
        ...(rotatedToken ? { token: rotatedToken } : {}),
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

    if ((user.certifications || []).length >= USER_RESOURCE_LIMITS.certifications) {
      return res.status(400).json({
        success: false,
        message: `Limit reached: you can store up to ${USER_RESOURCE_LIMITS.certifications} certifications. Delete older ones to add more.`,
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

// @desc    Get domain configuration definitions
// @route   GET /api/profile/domains
// @access  Public/Private
export const getDomainsConfig = (req, res) => {
  return res.json({
    success: true,
    data: DOMAINS,
  });
};
