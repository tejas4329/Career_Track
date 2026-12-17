import User from '../models/User.js';
import {
  seedUserData,
  seedAnalystData,
  ANALYST_DEMO_EMAIL,
} from '../services/seedService.js';
import { getDomain } from '../config/domains.js';
import { isDemoEmail } from '../config/limits.js';
import generateToken from '../utils/generateToken.js';
import { prepareCredentialUpdates } from '../services/accountSecurity.js';

// @desc    Get user settings
// @route   GET /api/settings
// @access  Private
export const getSettings = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    const domainObj = getDomain(user.domain || (user.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern'));
    const userObj = user.toObject();
    return res.json({
      success: true,
      data: { ...userObj, domain: domainObj.key, targetRole: domainObj.name },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user account preferences or password
// @route   PUT /api/settings
// @access  Private
export const updateSettings = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const { name, email, currentPassword, newPassword } = req.body;

    const credentialResult = await prepareCredentialUpdates({
      user,
      email,
      newPassword,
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

    if (name) user.name = name;
    const domainObj = getDomain(user.domain || (user.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern'));
    user.domain = domainObj.key;
    user.targetRole = domainObj.name;

    const updatedUser = await user.save();
    const token = credentialResult.shouldRotateToken
      ? generateToken(res, updatedUser._id, updatedUser.tokenVersion ?? 0)
      : undefined;

    return res.json({
      success: true,
      message: 'Account settings updated successfully',
      data: {
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        targetRole: updatedUser.targetRole,
        ...(token ? { token } : {}),
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reset demo data for demo user
// @route   POST /api/settings/reset-demo
// @access  Private
export const resetDemoData = async (req, res, next) => {
  try {
    const email = String(req.user?.email || '').trim().toLowerCase();

    if (!isDemoEmail(email)) {
      return res.status(403).json({
        success: false,
        message: 'Resetting demo data is only permitted for demo user accounts',
      });
    }

    if (email === ANALYST_DEMO_EMAIL) {
      await seedAnalystData(req.user._id);
    } else {
      await seedUserData(req.user._id);
    }

    return res.json({
      success: true,
      message: 'Demo data has been reset successfully',
    });
  } catch (error) {
    next(error);
  }
};
