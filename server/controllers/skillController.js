import User from '../models/User.js';
import Project from '../models/Project.js';
import DSAProblem from '../models/DSAProblem.js';
import { calculateSkillLevels } from '../services/skillCalculator.js';

// @desc    Get dynamic skill evidence & ratings for authenticated user
// @route   GET /api/skills
// @access  Private
export const getSkills = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const [user, projects, dsaProblems] = await Promise.all([
      User.findById(userId),
      Project.find({ userId }),
      DSAProblem.find({ userId }),
    ]);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const calculatedSkills = calculateSkillLevels(user, projects, dsaProblems, user.certifications || []);

    return res.json({
      success: true,
      data: calculatedSkills,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update optional self-rating for a skill
// @route   POST /api/skills/self-rating
// @access  Private
export const updateSelfRating = async (req, res, next) => {
  try {
    const { skillName, rating } = req.body;

    if (!skillName || !rating) {
      return res.status(400).json({
        success: false,
        message: 'Skill name and self rating (Beginner, Intermediate, Advanced) are required',
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Update or push skill self-rating
    const existingIndex = (user.skills || []).findIndex(
      (s) => typeof s === 'object' && s.name && s.name.toLowerCase() === skillName.toLowerCase()
    );

    if (existingIndex !== -1) {
      user.skills[existingIndex] = { name: skillName, rating };
    } else {
      user.skills.push({ name: skillName, rating });
    }

    user.markModified('skills');
    await user.save();

    return res.json({
      success: true,
      message: `Self rating for ${skillName} updated to ${rating}`,
    });
  } catch (error) {
    next(error);
  }
};
