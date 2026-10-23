import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateGoalProgress, getGoalDateRange } from './goalProgressService.js';

describe('Goal Progress Calculation unit tests', () => {
  const startDate = new Date('2026-10-20T00:00:00.000Z');
  const endDate = new Date('2026-10-27T23:59:59.999Z');

  it('1. problems_solved: counts solved DSA problems within date range', () => {
    const goal = {
      title: 'Solve 10 DSA Problems',
      metric: 'problems_solved',
      target: 10,
      startDate,
      endDate,
    };

    const dsaProblems = [
      // In range and solved -> should count
      { problemName: 'Two Sum', status: 'Solved', solvedDate: new Date('2026-10-21T10:00:00Z') },
      { problemName: 'LRU Cache', status: 'Solved', solvedDate: new Date('2026-10-25T15:30:00Z') },
      // In range but Attempted -> should NOT count
      { problemName: 'Merge K Lists', status: 'Attempted', solvedDate: new Date('2026-10-22T08:00:00Z') },
      // Solved but outside range -> should NOT count
      { problemName: 'Climbing Stairs', status: 'Solved', solvedDate: new Date('2026-10-10T12:00:00Z') },
      { problemName: 'Subsets', status: 'Solved', solvedDate: new Date('2026-10-30T12:00:00Z') },
    ];

    const progress = calculateGoalProgress(goal, { dsaProblems, applications: [], projects: [] });
    assert.equal(progress, 2, 'Should only count 2 solved problems in range');
  });

  it('2. applications_added: counts applications created in date range', () => {
    const goal = {
      title: 'Apply to 5 Roles',
      metric: 'applications_added',
      target: 5,
      startDate,
      endDate,
    };

    const applications = [
      // In range -> should count
      { company: 'Google', createdAt: new Date('2026-10-20T10:00:00Z') },
      { company: 'Stripe', createdAt: new Date('2026-10-24T14:00:00Z') },
      { company: 'Meta', createdAt: new Date('2026-10-27T18:00:00Z') },
      // Before range -> should NOT count
      { company: 'Amazon', createdAt: new Date('2026-10-15T09:00:00Z') },
      // After range -> should NOT count
      { company: 'Apple', createdAt: new Date('2026-10-29T11:00:00Z') },
    ];

    const progress = calculateGoalProgress(goal, { dsaProblems: [], applications, projects: [] });
    assert.equal(progress, 3, 'Should count 3 applications created in range');
  });

  it('3. projects_completed: counts projects completed in date range', () => {
    const goal = {
      title: 'Complete 2 Projects',
      metric: 'projects_completed',
      target: 2,
      startDate,
      endDate,
    };

    const projects = [
      // Completed in range -> should count
      { name: 'CareerTrack', status: 'Completed', endDate: new Date('2026-10-22T12:00:00Z') },
      // In Progress in range -> should NOT count
      { name: 'Ecommerce API', status: 'In Progress', endDate: new Date('2026-10-23T12:00:00Z') },
      // Completed outside range -> should NOT count
      { name: 'Blog Platform', status: 'Completed', endDate: new Date('2026-10-01T12:00:00Z') },
    ];

    const progress = calculateGoalProgress(goal, { dsaProblems: [], applications: [], projects });
    assert.equal(progress, 1, 'Should count 1 completed project in range');
  });

  it('4. rounds_completed: counts interview rounds completed in range across applications', () => {
    const goal = {
      title: 'Complete 3 Interview Rounds',
      metric: 'rounds_completed',
      target: 3,
      startDate,
      endDate,
    };

    const applications = [
      {
        company: 'Google',
        rounds: [
          // Completed in range -> should count
          { roundName: 'Technical Screen', status: 'Completed', date: new Date('2026-10-21T10:00:00Z') },
          // Passed in range -> should count
          { roundName: 'System Design', status: 'Passed', date: new Date('2026-10-25T14:00:00Z') },
          // Upcoming in range -> should NOT count
          { roundName: 'Behavioral', status: 'Upcoming', date: new Date('2026-10-26T16:00:00Z') },
        ],
      },
      {
        company: 'Microsoft',
        rounds: [
          // Completed outside range -> should NOT count
          { roundName: 'Online Assessment', status: 'Completed', date: new Date('2026-10-05T10:00:00Z') },
        ],
      },
    ];

    const progress = calculateGoalProgress(goal, { dsaProblems: [], applications, projects: [] });
    assert.equal(progress, 2, 'Should count 2 completed interview rounds in range');
  });

  it('5. custom: returns stored manual currentProgress', () => {
    const goal = {
      title: 'Read 2 System Design Chapters',
      metric: 'custom',
      target: 5,
      currentProgress: 3,
      startDate,
      endDate,
    };

    const progress = calculateGoalProgress(goal, {
      dsaProblems: [{ status: 'Solved' }],
      applications: [{ createdAt: new Date() }],
      projects: [{ status: 'Completed' }],
    });

    assert.equal(progress, 3, 'Custom metric should return stored currentProgress');
  });

  it('6. date range boundary handling: includes start date and end date full day', () => {
    const goal = {
      metric: 'problems_solved',
      weekStart: '2026-10-20',
      weekEnd: '2026-10-27',
    };

    const { start, end } = getGoalDateRange(goal);

    assert.equal(start.getHours(), 0, 'Start date should normalize to 00:00:00');
    assert.equal(end.getHours(), 23, 'End date should normalize to 23:59:59');

    const dsaProblems = [
      // Earliest minute of start day
      { status: 'Solved', solvedDate: new Date('2026-10-20T00:01:00Z') },
      // Latest minute of end day
      { status: 'Solved', solvedDate: new Date('2026-10-27T23:58:00Z') },
      // One second before start day
      { status: 'Solved', solvedDate: new Date('2026-10-19T23:59:59Z') },
      // One second after end day
      { status: 'Solved', solvedDate: new Date('2026-10-28T00:00:01Z') },
    ];

    const progress = calculateGoalProgress(goal, { dsaProblems });
    assert.equal(progress, 2, 'Should include both boundary points within the full day range');
  });
});
