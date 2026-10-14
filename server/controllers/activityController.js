import Activity from '../models/Activity.js';
import DSAProblem from '../models/DSAProblem.js';

// @desc    Get recent user activities (newest first)
// @route   GET /api/activity?limit=10   (also accessible via GET /api/dashboard/activity)
// @access  Private
export const getRecentActivities = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 10, 50);

    const activities = await Activity.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(limit);

    return res.json({
      success: true,
      count: activities.length,
      data: activities,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get 90-day DSA solved activity heatmap matrix
// @route   GET /api/dashboard/heatmap
// @access  Private
export const getDSAHeatmap = async (req, res, next) => {
  try {
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const solvedProblems = await DSAProblem.find({
      userId: req.user._id,
      status: 'Solved',
      solvedDate: { $gte: ninetyDaysAgo },
    });

    const dateCountMap = {};
    let activeDaysCount = 0;

    solvedProblems.forEach((p) => {
      if (p.solvedDate) {
        const dateStr = new Date(p.solvedDate).toISOString().split('T')[0];
        if (!dateCountMap[dateStr]) {
          dateCountMap[dateStr] = 0;
          activeDaysCount++;
        }
        dateCountMap[dateStr] += 1;
      }
    });

    // Generate ordered 90-day array
    const heatmapData = [];
    for (let i = 89; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      heatmapData.push({
        date: dateStr,
        count: dateCountMap[dateStr] || 0,
      });
    }

    return res.json({
      success: true,
      data: {
        totalSolved: solvedProblems.length,
        activeDays: activeDaysCount,
        heatmapData,
      },
    });
  } catch (error) {
    next(error);
  }
};
