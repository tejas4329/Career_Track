import React, { useState, useEffect } from 'react';
import API from '../api/axios';
import PageHeader from '../components/common/PageHeader';
import StatCard from '../components/common/StatCard';
import EmptyState from '../components/common/EmptyState';
import { SkeletonStatCard, SkeletonCard } from '../components/common/Skeleton';
import { useTheme } from '../context/ThemeContext';
import { CHART_PALETTE, DIFFICULTY_COLORS, PIPELINE_STAGE_COLORS } from '../utils/chartPalette';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  BarChart3,
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Clock,
  Percent,
} from 'lucide-react';

const Analytics = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [analytics, setAnalytics] = useState(null);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await API.get('/analytics');
      if (res.data.success) {
        setAnalytics(res.data.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch analytics data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <PageHeader
          title="Performance Analytics"
          subtitle="Understand your placement progress and identify opportunities."
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonStatCard />
          <SkeletonStatCard />
          <SkeletonStatCard />
          <SkeletonStatCard />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <div className="p-8 bg-white border border-rose-200 rounded-2xl max-w-md mx-auto shadow-xs space-y-4">
          <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Error Loading Analytics</h3>
            <p className="text-sm text-slate-600 mt-1">{error || 'Unable to retrieve metrics'}</p>
          </div>
          <button
            onClick={fetchAnalytics}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl text-sm transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const { applicationMetrics, dsaAnalytics, projectAnalytics, staleNotices } = analytics;

  // Application Pipeline Chart Data
  const appPipelineData = [
    { name: 'Saved', count: applicationMetrics?.saved || 0 },
    { name: 'Applied', count: applicationMetrics?.applied || 0 },
    { name: 'OA', count: applicationMetrics?.onlineAssessment || 0 },
    { name: 'Interview', count: applicationMetrics?.interview || 0 },
    { name: 'Selected', count: applicationMetrics?.selected || 0 },
    { name: 'Rejected', count: applicationMetrics?.rejected || 0 },
  ];

  // DSA Difficulty Data
  const dsaDifficultyData = [
    { name: 'Easy', value: dsaAnalytics?.difficulty?.easy || 0, color: DIFFICULTY_COLORS.Easy },
    { name: 'Medium', value: dsaAnalytics?.difficulty?.medium || 0, color: DIFFICULTY_COLORS.Medium },
    { name: 'Hard', value: dsaAnalytics?.difficulty?.hard || 0, color: DIFFICULTY_COLORS.Hard },
  ].filter((d) => d.value > 0);

  // DSA Topic Data
  const dsaTopicData = dsaAnalytics?.topicDistribution
    ? Object.entries(dsaAnalytics.topicDistribution)
        .map(([topic, count]) => ({ topic, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 7)
    : [];

  // Project Technology Data
  const projectTechData = projectAnalytics?.techDistribution
    ? Object.entries(projectAnalytics.techDistribution)
        .map(([tech, count]) => ({ tech, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 7)
    : [];

  const totalActivity =
    (applicationMetrics?.total || 0) +
    dsaDifficultyData.reduce((acc, d) => acc + d.value, 0) +
    projectTechData.reduce((acc, p) => acc + p.count, 0);

  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const tooltipStyle = {
    backgroundColor: isDark ? '#131B2E' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    color: isDark ? '#F8FAFC' : '#0F172A',
    borderRadius: '12px',
    boxShadow: isDark ? '0 4px 12px rgba(0, 0, 0, 0.45)' : '0 4px 6px -1px rgba(0, 0, 0, 0.08)',
    fontSize: '12px',
    padding: '8px 12px',
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <PageHeader
        title="Performance Analytics"
        subtitle="Understand your placement progress and identify opportunities."
      />

      {totalActivity === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No analytics data available yet"
          hint="Start logging your DSA problem solutions, project tech stacks, and job applications to populate your analytics trends."
          actionLabel="Log DSA Problem"
          actionLink="/dsa"
        />
      ) : (
        <>
          {/* Stale Activity Warnings */}
          {staleNotices && staleNotices.length > 0 && (
            <div className="space-y-3">
              {staleNotices.map((notice, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl border border-amber-200 bg-amber-50/70 text-amber-800 text-sm flex items-start gap-3"
                >
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">{notice.area}: </span>
                    <span>{notice.message}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Top Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              icon={Briefcase}
              title="Total Applications"
              value={applicationMetrics?.total || 0}
              subvalue={`${applicationMetrics?.applied || 0} currently in pipeline`}
              iconColor="text-indigo-600"
              iconBg="bg-indigo-50 border-indigo-100"
            />

            <StatCard
              icon={Clock}
              title="Interview Rate"
              value={`${applicationMetrics?.interviewRate || 0}%`}
              subvalue={`${applicationMetrics?.interview || 0} reached interview stage`}
              iconColor="text-amber-600"
              iconBg="bg-amber-50 border-amber-100"
            />

            <StatCard
              icon={CheckCircle2}
              title="Selection Rate"
              value={`${applicationMetrics?.selectionRate || 0}%`}
              subvalue={`${applicationMetrics?.selected || 0} offers or selections`}
              iconColor="text-emerald-600"
              iconBg="bg-emerald-50 border-emerald-100"
            />

            <StatCard
              icon={Percent}
              title="Overall Conversion"
              value={`${applicationMetrics?.overallConversionRate || 0}%`}
              subvalue="Applied to selected conversion"
              iconColor="text-indigo-600"
              iconBg="bg-indigo-50 border-indigo-100"
            />
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Application Funnel Chart */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="font-bold text-base text-slate-900">Application Pipeline Funnel</h3>
                <span className="text-xs text-slate-600 font-medium">Status Breakdown</span>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={appPipelineData} margin={{ top: 10, right: 10, left: -20, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? '#1E293B' : '#F1F5F9'} />
                    <XAxis dataKey="name" stroke={isDark ? '#94A3B8' : '#64748B'} fontSize={11} tickLine={false} />
                    <YAxis stroke={isDark ? '#94A3B8' : '#64748B'} fontSize={11} tickLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {appPipelineData.map((entry, index) => (
                        <Cell key={`funnel-cell-${index}`} fill={PIPELINE_STAGE_COLORS[entry.name] || CHART_PALETTE.accent} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* DSA Difficulty Distribution */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="font-bold text-base text-slate-900">DSA Difficulty Distribution</h3>
                <span className="text-xs text-slate-600 font-medium">Solved Problems</span>
              </div>

              <div className="h-64 w-full flex items-center justify-center">
                {dsaDifficultyData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend
                        verticalAlign="bottom"
                        height={36}
                        formatter={(val) => <span className="text-xs text-slate-700 font-medium">{val}</span>}
                      />
                      <Pie
                        data={dsaDifficultyData}
                        cx="50%"
                        cy="45%"
                        innerRadius={55}
                        outerRadius={80}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {dsaDifficultyData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-xs text-slate-500 italic">No solved DSA problems recorded.</p>
                )}
              </div>
            </div>

            {/* Top DSA Topics */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="font-bold text-base text-slate-900">Top DSA Topics Practiced</h3>
                <span className="text-xs text-slate-600 font-medium">By Problem Count</span>
              </div>

              <div className="h-64 w-full">
                {dsaTopicData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={dsaTopicData}
                      layout="vertical"
                      margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={isDark ? '#1E293B' : '#F1F5F9'} />
                      <XAxis type="number" stroke={isDark ? '#94A3B8' : '#64748B'} fontSize={11} tickLine={false} allowDecimals={false} />
                      <YAxis dataKey="topic" type="category" stroke={isDark ? '#CBD5E1' : '#475569'} fontSize={11} tickLine={false} width={80} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="count" fill={CHART_PALETTE.success} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500 italic">
                    No DSA topic activity recorded.
                  </div>
                )}
              </div>
            </div>

            {/* Project Technologies */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="font-bold text-base text-slate-900">Project Technologies</h3>
                <span className="text-xs text-slate-600 font-medium">Applied In Repositories</span>
              </div>

              <div className="h-64 w-full">
                {projectTechData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={projectTechData}
                      layout="vertical"
                      margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={isDark ? '#1E293B' : '#F1F5F9'} />
                      <XAxis type="number" stroke={isDark ? '#94A3B8' : '#64748B'} fontSize={11} tickLine={false} allowDecimals={false} />
                      <YAxis dataKey="tech" type="category" stroke={isDark ? '#CBD5E1' : '#475569'} fontSize={11} tickLine={false} width={80} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="count" fill={CHART_PALETTE.accent} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500 italic">
                    No project technologies logged yet.
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Analytics;
