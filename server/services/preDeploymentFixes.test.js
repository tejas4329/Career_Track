import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { DOMAINS, getDomain } from '../config/domains.js';
import { SKILL_ALIASES, normalizeSkillName } from '../config/skillAliases.js';
import { ROLE_REQUIREMENTS } from '../config/roleRequirements.js';
import { calculateSkillLevels } from './skillCalculator.js';
import { calculateReadiness } from './readinessCalculator.js';
import { generateSuggestions } from './suggestionEngine.js';
import { daysAgo, daysFromNow, buildReadinessHistorySnapshots } from './seedService.js';

describe('Pre-deployment bug fixes test suite', () => {
  it('1. Readiness breakdown has no duplicate casing keys and uses domain name as targetRole', () => {
    const legacyNamedMernUser = {
      domain: 'mern',
      targetRole: 'Backend Developer',
      skills: [],
      certifications: [],
    };
    const res = calculateReadiness(
      legacyNamedMernUser,
      [{ status: 'Completed', technologies: ['React', 'Express'] }],
      [{ status: 'Solved', topic: 'Arrays', difficulty: 'Easy' }],
      [{ status: 'Applied' }]
    );

    const breakdownKeys = Object.keys(res.breakdown);
    assert.deepEqual(breakdownKeys.sort(), ['applications', 'practice', 'projects', 'skills']);
    assert.equal(res.targetRole, 'MERN Developer');
    assert.equal(res.domainName, 'MERN Developer');
    assert.equal(res.calculationDetails.areas[0].area, 'DSA');
  });

  it('2. Skills evaluation excludes non-domain skills and swaps skill set cleanly when switching domains', () => {
    const sharedUser = {
      domain: 'mern',
      targetRole: 'MERN Developer',
      skills: [
        { name: 'JavaScript', rating: 'Intermediate' },
        { name: 'Power BI', rating: 'Advanced' },
      ],
      certifications: [],
    };
    const sharedProjects = [
      { status: 'Completed', technologies: ['React', 'Node.js', 'SQL', 'Power BI'], githubUrl: 'https://github.com/u/p' },
    ];
    const sharedPractice = [
      { status: 'Solved', topic: 'Arrays', type: 'dsa' },
      { status: 'Solved', topic: 'Joins', type: 'sql' },
    ];

    const mernSkills = calculateSkillLevels(sharedUser, sharedProjects, sharedPractice, [], 'mern');
    assert.equal('Power BI' in mernSkills, false);
    assert.equal('Excel' in mernSkills, false);
    assert.equal('Python (pandas)' in mernSkills, false);
    assert.equal('React' in mernSkills, true);

    const switchedUser = { ...sharedUser, domain: 'data_analyst', targetRole: 'Data Analyst' };
    const analystSkills = calculateSkillLevels(switchedUser, sharedProjects, sharedPractice, [], 'data_analyst');
    assert.equal('Power BI' in analystSkills, true);
    assert.equal(analystSkills['Power BI'].selfRating, 'Advanced');
    assert.equal('React' in analystSkills, false);
    assert.equal('Express.js' in analystSkills, false);
  });

  it('3. Skill alias map normalizes Express/Express.js, Node/Node.js, Postgres/PostgreSQL without duplicate evidence', () => {
    assert.equal(SKILL_ALIASES.express, 'Express.js');
    assert.equal(SKILL_ALIASES.node, 'Node.js');
    assert.equal(SKILL_ALIASES.postgres, 'PostgreSQL');
    assert.equal(normalizeSkillName('Express'), 'Express.js');
    assert.equal(normalizeSkillName('Node'), 'Node.js');
    assert.equal(normalizeSkillName('Postgres'), 'PostgreSQL');

    const user = { domain: 'mern', targetRole: 'MERN Developer', skills: [] };
    const projects = [
      {
        status: 'Completed',
        technologies: ['Express', 'Express.js', 'Node'],
        description: 'Express and Node API server',
      },
    ];

    const skills = calculateSkillLevels(user, projects, [], [], 'mern');
    const expressImpliedNode = skills['Node.js'].evidence.filter((e) => e.startsWith('Implied by Express'));
    assert.equal(expressImpliedNode.length, 1);

    const expressImpliedRest = skills['REST APIs'].evidence.filter((e) => e.startsWith('Implied by Express'));
    assert.equal(expressImpliedRest.length, 1);
  });

  it('4. Express.js is marked core for the MERN domain', () => {
    const mernExpress = DOMAINS.mern.skills.find((s) => s.name === 'Express.js');
    assert.ok(mernExpress);
    assert.equal(mernExpress.core, true);
    assert.equal(ROLE_REQUIREMENTS['MERN Developer'].skills['Express.js'].core, true);
    assert.ok(getDomain('mern').skills.find((s) => s.name === 'Express.js')?.core);
  });

  it('5. Suggested next steps are built from domain rules, prioritized High -> Medium -> Low, and capped at 4 items', () => {
    const user = { domain: 'mern', targetRole: 'MERN Developer', skills: [] };
    const applications = [
      {
        company: 'Acme Corp',
        role: 'MERN Developer',
        interviewRounds: [
          { roundName: 'Technical Round', date: daysFromNow(4), status: 'Upcoming' },
          { roundName: 'Past Unupdated Round', date: daysAgo(3), status: 'Upcoming' },
        ],
      },
    ];
    const weeklyGoals = [
      {
        _id: 'g1',
        title: 'Finish 5 Graph Problems',
        target: 5,
        currentProgress: 2,
        endDate: daysAgo(2),
        status: 'Expired',
      },
    ];
    const dsaProblems = [
      { status: 'Solved', topic: 'Arrays', difficulty: 'Easy' },
    ];
    const readiness = calculateReadiness(user, [], dsaProblems, applications);
    const suggestions = generateSuggestions(user, dsaProblems, [], applications, weeklyGoals, readiness);

    assert.ok(suggestions.length <= 4, `Expected <= 4 suggestions, got ${suggestions.length}`);
    assert.ok(suggestions.length > 0);
    assert.ok(suggestions.some((s) => s.message.includes('Acme Corp')), 'Should mention upcoming valid round');
    assert.equal(suggestions.some((s) => s.message.includes('Past Unupdated Round')), false);
    assert.ok(suggestions.some((s) => s.message.includes('Finish 5 Graph Problems')), 'Should mention expired goal');

    const rank = { High: 0, Medium: 1, Low: 2 };
    for (let i = 1; i < suggestions.length; i++) {
      assert.ok(
        rank[suggestions[i - 1].priority] <= rank[suggestions[i].priority],
        'Suggestions must be ordered by priority'
      );
    }
  });

  it('6. Seed date helpers and 8-week readiness history produce relative dates and 35 -> 63 trend', () => {
    const startPast = daysAgo(55);
    const futureDay = daysFromNow(6);
    const today = daysAgo(0);

    assert.equal(Math.round((today - startPast) / 86400000), 55);
    assert.equal(Math.round((futureDay - today) / 86400000), 6);

    const snapshots = buildReadinessHistorySnapshots('user-123');
    assert.equal(snapshots.length, 56);
    assert.equal(snapshots[0].score, 35);
    assert.equal(snapshots[snapshots.length - 1].score, 63);
  });
});
