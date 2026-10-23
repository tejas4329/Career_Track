import User from '../models/User.js';
import generateToken from '../utils/generateToken.js';
import { seedMissingDomainSkills } from '../config/domains.js';

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
export const registerUser = async (req, res, next) => {
  try {
    const { name, email, password, confirmPassword, targetRole, domain: reqDomain } = req.body;
    const domain = reqDomain === 'data_analyst' ? 'data_analyst' : 'mern';
    const finalRole = targetRole || (domain === 'data_analyst' ? 'Data Analyst' : 'MERN Developer');

    if (!name || !email || !password || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please fill in all required fields',
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Passwords do not match',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long',
      });
    }

    const userExists = await User.findOne({ email: email.toLowerCase() });
    if (userExists) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this email',
      });
    }

    const initialSkills = seedMissingDomainSkills([], domain);

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password,
      domain,
      targetRole: finalRole,
      skills: initialSkills,
    });

    if (user) {
      const token = generateToken(res, user._id);

      return res.status(201).json({
        success: true,
        message: 'Registration successful',
        data: {
          _id: user._id,
          name: user.name,
          email: user.email,
          domain: user.domain,
          targetRole: user.targetRole,
          bio: user.bio,
          githubUrl: user.githubUrl,
          linkedinUrl: user.linkedinUrl,
          resumeUrl: user.resumeUrl,
          skills: user.skills,
          targets: user.targets,
          certifications: user.certifications,
          createdAt: user.createdAt,
          token,
        },
      });
    } else {
      return res.status(400).json({
        success: false,
        message: 'Invalid user data received',
      });
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Authenticate user & get token
// @route   POST /api/auth/login
// @access  Public
export const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    if (user && (await user.matchPassword(password))) {
      const token = generateToken(res, user._id);

      return res.json({
        success: true,
        message: 'Login successful',
        data: {
          _id: user._id,
          name: user.name,
          email: user.email,
          domain: user.domain || 'mern',
          targetRole: user.targetRole,
          bio: user.bio,
          githubUrl: user.githubUrl,
          linkedinUrl: user.linkedinUrl,
          resumeUrl: user.resumeUrl,
          skills: user.skills,
          targets: user.targets,
          certifications: user.certifications,
          createdAt: user.createdAt,
          token,
        },
      });
    } else {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Logout user / clear cookie
// @route   POST /api/auth/logout
// @access  Public
export const logoutUser = (req, res) => {
  res.cookie('token', '', {
    httpOnly: true,
    expires: new Date(0),
  });

  return res.json({
    success: true,
    message: 'Logged out successfully',
  });
};

// @desc    Get current user profile
// @route   GET /api/auth/me
// @access  Private
export const getMe = async (req, res) => {
  return res.json({
    success: true,
    data: req.user,
  });
};
