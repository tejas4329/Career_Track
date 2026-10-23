import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateReadiness } from './readinessCalculator.js';
import { ROLE_REQUIREMENTS } from '../config/roleRequirements.js';

describe('calculateReadiness unit tests', () => {
  it('case 1: no data should produce score 0 and hasSufficientData false', () => {
    const user = {
      targetRole: 'MERN Developer',
      skills: [],
      certifications: [],
    };
    const projects = [];
    const dsaProblems = [];
    const applications = [];

    const result = calculateReadiness(user, projects, dsaProblems, applications);

    assert.equal(result.hasSufficientData, false, 'hasSufficientData should be false when user has zero data');
    assert.equal(result.overallReadiness, 0, 'overallReadiness must be 0 with no data');
    assert.equal(result.calculationDetails.finalTotal, 0, 'calculationDetails.finalTotal must be 0');
    assert.equal(result.calculationDetails.weightedSum, 0, 'weightedSum must be 0');

    // All area scores and contributions must be 0
    for (const area of result.calculationDetails.areas) {
      assert.equal(area.score, 0, `Area score for ${area.area} should be 0`);
      assert.equal(area.contribution, 0, `Area contribution for ${area.area} should be 0`);
    }
  });

  it('case 2: full data should produce score 100 across all weighted areas', () => {
    // For 'Backend Developer': weights are dsa: 0.25, nodejs: 0.25, express: 0.15, mongodb: 0.15, restapis: 0.10, projects: 0.10
    const user = {
      targetRole: 'Backend Developer',
      skills: [
        { name: 'Node.js', rating: 'Advanced' },
        { name: 'Express.js', rating: 'Advanced' },
        { name: 'MongoDB', rating: 'Advanced' },
        { name: 'REST APIs', rating: 'Advanced' },
      ],
      certifications: [
        { name: 'Node.js Certified Developer', relatedSkills: ['Node.js', 'Express.js', 'MongoDB', 'REST APIs'] },
        { name: 'Advanced Cloud & Backend Specialist', relatedSkills: ['Node.js', 'Express.js', 'MongoDB', 'REST APIs'] },
      ],
      targets: {
        dsaProblems: 25,
      },
    };

    // 25 Solved DSA problems (10 Easy, 10 Medium, 5 Hard) -> 10*3 + 10*6 + 5*10 = 140 -> capped at 100
    const dsaProblems = [];
    for (let i = 0; i < 10; i++) dsaProblems.push({ status: 'Solved', difficulty: 'Easy', topic: `Topic_${i}` });
    for (let i = 0; i < 10; i++) dsaProblems.push({ status: 'Solved', difficulty: 'Medium', topic: `Topic_${i}` });
    for (let i = 0; i < 5; i++) dsaProblems.push({ status: 'Solved', difficulty: 'Hard', topic: `Topic_${i}` });

    // 3 Completed projects with full tech stack and live links -> 3*35 + 3*10 = 135 -> capped at 100
    const projects = [
      {
        title: 'API Gateway',
        status: 'Completed',
        githubUrl: 'https://github.com/test/api-gw',
        liveUrl: 'https://api-gw.example.com',
        technologies: ['Node.js', 'Express.js', 'MongoDB', 'REST APIs'],
      },
      {
        title: 'Microservice Backend',
        status: 'Completed',
        githubUrl: 'https://github.com/test/micro-svc',
        technologies: ['Node.js', 'Express.js', 'MongoDB', 'REST APIs'],
      },
      {
        title: 'Distributed Cache Service',
        status: 'Completed',
        githubUrl: 'https://github.com/test/cache-svc',
        technologies: ['Node.js', 'Express.js', 'MongoDB', 'REST APIs'],
      },
    ];

    const applications = [
      { status: 'Interview' },
      { status: 'Selected' },
      { status: 'Online Assessment' },
    ];

    const result = calculateReadiness(user, projects, dsaProblems, applications);

    assert.equal(result.hasSufficientData, true);
    assert.equal(result.overallReadiness, 100, 'overallReadiness must be 100 with full data');
    assert.equal(result.calculationDetails.finalTotal, 100, 'finalTotal must be 100');
    assert.equal(result.calculationDetails.totalWeight, 1.0, 'totalWeight should sum to 1.00');
    assert.equal(result.calculationDetails.weightedSum, 100, 'weightedSum should equal 100');

    // Verify each weighted area is 100%
    for (const area of result.calculationDetails.areas) {
      assert.equal(area.score, 100, `Area ${area.area} should score 100`);
      assert.equal(area.contribution, Number((100 * area.weight).toFixed(2)));
    }
  });

  it('case 3: mixed case with hand-checked exact result', () => {
    // Role: 'Software Developer'
    // Weights in roleRequirements.js:
    // dsa: 0.35, javascript: 0.20, projects: 0.25, applications: 0.20 (Sum = 1.00)
    const user = {
      targetRole: 'Software Developer',
      skills: [
        { name: 'JavaScript', rating: 'Intermediate' }, // +20 self rating
      ],
      certifications: [],
    };

    // DSA: 10 Easy solved (10 * 3 = 30 pts) -> dsaScore = 30
    const dsaProblems = [];
    for (let i = 0; i < 10; i++) {
      dsaProblems.push({ status: 'Solved', difficulty: 'Easy', topic: 'Arrays' });
    }

    // Projects: 1 Completed project (35 pts) with repo link (10 pts) = 45 pts -> projectScore = 45
    // Technologies: ['JavaScript'] -> 1 project match (+15), 1 completed (+10), 1 repo (+5) = 30 pts from projects + 20 from self-rating = 50 pts
    const projects = [
      {
        title: 'Task Manager App',
        status: 'Completed',
        githubUrl: 'https://github.com/user/task-manager',
        technologies: ['JavaScript'],
      },
    ];

    // Applications: 2 applications total (2 * 10 = 20 pts) + 1 Interview (25 pts) = 45 pts -> applicationScore = 45
    const applications = [
      { status: 'Applied' },
      { status: 'Interview' },
    ];

    // Hand-checked expected calculations:
    // DSA Score: min(1, 10 / 150) * 100 = 6.67% -> 7. Weight: 0.35. Contribution = 7 * 0.35 = 2.45
    // JavaScript Score: 50. Weight: 0.20. Contribution = 50 * 0.20 = 10.00
    // Projects Score: 45. Weight: 0.25. Contribution = 45 * 0.25 = 11.25
    // Applications Score: 45. Weight: 0.20. Contribution = 45 * 0.20 = 9.00
    // Total Weighted Sum: 2.45 + 10.00 + 11.25 + 9.00 = 32.70
    // Total Weight: 0.35 + 0.20 + 0.25 + 0.20 = 1.00
    // Expected Rounded Overall Readiness: Math.round(32.70) = 33

    const result = calculateReadiness(user, projects, dsaProblems, applications);

    assert.equal(result.targetRole, 'Software Developer');
    assert.equal(result.hasSufficientData, true);

    const details = result.calculationDetails;
    assert.equal(details.totalWeight, 1.0, 'Weights must sum to 1.00');

    const dsaArea = details.areas.find((a) => a.key === 'dsa');
    assert.equal(dsaArea.score, 7, 'DSA score should be 7');
    assert.equal(dsaArea.weight, 0.35, 'DSA weight should be 0.35');
    assert.equal(dsaArea.contribution, 2.45, 'DSA contribution should be 2.45');

    const jsArea = details.areas.find((a) => a.key === 'javascript');
    assert.equal(jsArea.score, 50, 'JavaScript score should be 50');
    assert.equal(jsArea.weight, 0.2, 'JavaScript weight should be 0.20');
    assert.equal(jsArea.contribution, 10, 'JavaScript contribution should be 10.00');

    const projArea = details.areas.find((a) => a.key === 'projects');
    assert.equal(projArea.score, 45, 'Projects score should be 45');
    assert.equal(projArea.weight, 0.25, 'Projects weight should be 0.25');
    assert.equal(projArea.contribution, 11.25, 'Projects contribution should be 11.25');

    const appArea = details.areas.find((a) => a.key === 'applications');
    assert.equal(appArea.score, 45, 'Applications score should be 45');
    assert.equal(appArea.weight, 0.2, 'Applications weight should be 0.20');
    assert.equal(appArea.contribution, 9, 'Applications contribution should be 9.00');

    assert.equal(details.weightedSum, 32.7, 'Weighted sum should equal 32.70');
    assert.equal(details.finalTotal, 33, 'Final rounded total should be 33');
    assert.equal(result.overallReadiness, 33, 'overallReadiness should match finalTotal');
  });
});
