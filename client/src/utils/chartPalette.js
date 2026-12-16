// Consistent Chart & Metric Color Palette
// success green, warning amber, danger red, accent indigo

export const CHART_PALETTE = {
  success: '#10B981', // green
  warning: '#F59E0B', // amber
  danger:  '#EF4444', // red
  accent:  '#4F46E5', // indigo
};

export const DIFFICULTY_COLORS = {
  Easy:   CHART_PALETTE.success,
  Medium: CHART_PALETTE.warning,
  Hard:   CHART_PALETTE.danger,
};

export const PIPELINE_STAGE_COLORS = {
  Saved:     '#6366F1', // indigo accent
  Applied:   CHART_PALETTE.accent, // indigo
  OA:        CHART_PALETTE.warning, // amber
  Interview: '#3B82F6', // accent
  Selected:  CHART_PALETTE.success, // green
  Rejected:  CHART_PALETTE.danger, // red
  Withdrawn: '#64748B', // slate
};
