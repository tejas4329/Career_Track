import User from '../models/User.js';
import Project from '../models/Project.js';
import DSAProblem from '../models/DSAProblem.js';
import { calculateSkillLevels } from '../services/skillCalculator.js';
import { getDomain, normalizeSkillName } from '../config/domains.js';

// @desc    Get dynamic skill evidence & ratings for authenticated user
// @route   GET /api/skills
// @access  Private
export const getSkills = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const [user, projects, dsaProblems] = await Promise.all([
      User.findById(userId).select('-password').lean(),
      Project.find({ userId }).lean(),
      DSAProblem.find({ userId }).lean(),
    ]);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const domainKey = user.domain || (user.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern');
    const domain = getDomain(domainKey);
    const calculatedSkills = calculateSkillLevels(
      user,
      projects,
      dsaProblems,
      user.certifications || [],
      domain
    );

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

    const normalizedName = normalizeSkillName(skillName);
    const normalizedLower = normalizedName.toLowerCase();

    // Update or push normalized skill self-rating, removing duplicate aliases if present
    const filteredSkills = (user.skills || []).filter(
      (s) => !(typeof s === 'object' && s.name && normalizeSkillName(s.name).toLowerCase() === normalizedLower)
    );
    filteredSkills.push({ name: normalizedName, rating });
    user.skills = filteredSkills;

    user.markModified('skills');
    await user.save();

    return res.json({
      success: true,
      message: `Self rating for ${normalizedName} updated to ${rating}`,
    });
  } catch (error) {
    next(error);
  }
};
