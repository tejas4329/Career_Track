import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateSkillLevels } from './skillCalculator.js';
import { calculateSkillsScore } from './readinessCalculator.js';
import { IMPLIED_SKILLS, ROLE_REQUIREMENTS, getSkillRoleConfig } from '../config/roleRequirements.js';

describe('Evidence-based skill calculation unit tests', () => {
  const userBackend = {
    targetRole: 'Backend Developer',
    skills: [],
    certifications: [],
  };

  it('1. Direct match: project using a skill gives full credit and direct evidence', () => {
    const projects = [
      {
        title: 'JavaScript Core Project',
        technologies: ['JavaScript'],
        status: 'Completed',
        githubUrl: 'https://github.com/test/js-project',
      },
    ];

    const result = calculateSkillLevels(userBackend, projects, [], []);
    const jsSkill = result['JavaScript'];

    // Direct match: 15 base + 10 completed + 5 repo link = 30 points
    assert.equal(jsSkill.calculatedLevel, 30, 'Direct match on completed project with repo link should give 30 points');
    assert.ok(
      jsSkill.evidence.some((e) => e.includes('Used in 1 project(s) (1 completed)')),
      'Evidence should show direct project usage'
    );
    assert.ok(
      !jsSkill.evidence.some((e) => e.includes('Implied by')),
      'Evidence should not list implied skills when direct match only'
    );
  });

  it('2. Implied match: project using an implying skill gives half credit and implied evidence', () => {
    // Project uses React (which implies JavaScript, HTML, CSS)
    const projects = [
      {
        title: 'React Portfolio UI',
        technologies: ['React'],
        status: 'Completed',
        githubUrl: 'https://github.com/test/react-ui',
      },
    ];

    const result = calculateSkillLevels(userBackend, projects, [], []);
    
    // React is a direct match: 15 + 10 + 5 = 30 points
    const reactSkill = result['React'];
    assert.equal(reactSkill.calculatedLevel, 30, 'React direct match should give 30 points');

    // JavaScript is implied by React: half of 30 = 15 points
    const jsSkill = result['JavaScript'];
    assert.equal(jsSkill.calculatedLevel, 15, 'JavaScript should receive half the credit of a direct match (15 points)');
    assert.ok(
      jsSkill.evidence.some((e) => e === 'Implied by React (1 project)'),
      'Evidence should state "Implied by React (1 project)"'
    );

    // HTML and CSS are also implied by React
    const htmlSkill = result['HTML'];
    assert.equal(htmlSkill.calculatedLevel, 15, 'HTML should receive half credit (15 points)');
    assert.ok(htmlSkill.evidence.some((e) => e === 'Implied by React (1 project)'));

    const cssSkill = result['CSS'];
    assert.equal(cssSkill.calculatedLevel, 15, 'CSS should receive half credit (15 points)');
    assert.ok(cssSkill.evidence.some((e) => e === 'Implied by React (1 project)'));
  });

  it('3. Implied match: GitHub URL implies Git and GitHub with half credit', () => {
    const projects = [
      {
        title: 'Algorithms Archive',
        technologies: ['Python'],
        status: 'Completed',
        githubUrl: 'https://github.com/test/algo-archive',
      },
    ];

    const result = calculateSkillLevels(userBackend, projects, [], []);

    const gitSkill = result['Git'];
    const githubSkill = result['GitHub'];

    // Direct match would be 15 + 10 + 5 = 30; half credit = 15
    assert.equal(gitSkill.calculatedLevel, 15, 'Git should receive 15 points implied by GitHub URL');
    assert.ok(
      gitSkill.evidence.some((e) => e === 'Implied by GitHub URL (1 project)'),
      'Evidence should state "Implied by GitHub URL (1 project)"'
    );

    assert.equal(githubSkill.calculatedLevel, 15, 'GitHub should receive 15 points implied by GitHub URL');
    assert.ok(
      githubSkill.evidence.some((e) => e === 'Implied by GitHub URL (1 project)'),
      'Evidence should state "Implied by GitHub URL (1 project)"'
    );
  });

  it('4. Implied match: Express implies Node.js and REST APIs; Docker implies DevOps', () => {
    const projects = [
      {
        title: 'API Gateway Service',
        technologies: ['Express', 'Docker', 'Tailwind CSS'],
        status: 'Completed',
      },
    ];

    const result = calculateSkillLevels(userBackend, projects, [], []);

    // Completed project without repo link gives direct credit = 15 + 10 = 25 points; half credit = 12.5 -> rounds to 13
    const nodeSkill = result['Node.js'];
    assert.equal(nodeSkill.calculatedLevel, 13, 'Node.js should receive half credit rounded (13 points)');
    assert.ok(nodeSkill.evidence.some((e) => e === 'Implied by Express (1 project)'));

    const restSkill = result['REST APIs'];
    assert.equal(restSkill.calculatedLevel, 13, 'REST APIs should receive half credit rounded (13 points)');
    assert.ok(restSkill.evidence.some((e) => e === 'Implied by Express (1 project)'));

    const devopsSkill = result['DevOps'];
    assert.equal(devopsSkill.calculatedLevel, 13, 'DevOps should receive half credit rounded (13 points)');
    assert.ok(devopsSkill.evidence.some((e) => e === 'Implied by Docker (1 project)'));

    const cssSkill = result['CSS'];
    assert.equal(cssSkill.calculatedLevel, 13, 'CSS should receive half credit from Tailwind CSS');
    assert.ok(cssSkill.evidence.some((e) => e === 'Implied by Tailwind CSS (1 project)'));
  });

  it('5. Core vs optional weights: Backend Developer core skills weighted at 1.0 and optional at 0.25', () => {
    // Backend Developer core skills: Node.js, Express.js, MongoDB, REST APIs, JavaScript, DSA, Git
    // Optional skills: Python, React, HTML, CSS, SQL
    const backendConfig = ROLE_REQUIREMENTS['Backend Developer'];
    assert.ok(backendConfig, 'Backend Developer role configuration must exist in config');

    // Verify core and optional flags stored in config
    const coreSkills = ['Node.js', 'Express.js', 'MongoDB', 'REST APIs', 'JavaScript', 'DSA', 'Git'];
    const optionalSkills = ['Python', 'React', 'HTML', 'CSS', 'SQL'];

    coreSkills.forEach((skill) => {
      const cfg = getSkillRoleConfig('Backend Developer', skill);
      assert.equal(cfg.isCore, true, `${skill} must be flagged as core in config`);
    });

    optionalSkills.forEach((skill) => {
      const cfg = getSkillRoleConfig('Backend Developer', skill);
      assert.equal(cfg.isCore, false, `${skill} must be flagged as optional in config`);
    });

    // Test case A: Only Core skills at 100%, Optional skills at 0%
    // 7 core skills * 100 * 1.0 = 700
    // 5 optional skills * 0 * 0.25 = 0
    // Total weight = 7 * 1.0 + 5 * 0.25 = 8.25
    // Expected score = 700 / 8.25 = 84.85
    const mockSkillsCoreOnly = {};
    coreSkills.forEach((s) => {
      mockSkillsCoreOnly[s] = { calculatedLevel: 100 };
    });
    optionalSkills.forEach((s) => {
      mockSkillsCoreOnly[s] = { calculatedLevel: 0 };
    });

    const scoreCoreOnly = calculateSkillsScore(mockSkillsCoreOnly, 'Backend Developer');
    assert.equal(scoreCoreOnly, 84.85, 'Skills score with core at 100% and optional at 0% should be 84.85');

    // Test case B: Only Optional skills at 100%, Core skills at 0%
    // 7 core skills * 0 * 1.0 = 0
    // 5 optional skills * 100 * 0.25 = 125
    // Total weight = 8.25
    // Expected score = 125 / 8.25 = 15.15
    const mockSkillsOptionalOnly = {};
    coreSkills.forEach((s) => {
      mockSkillsOptionalOnly[s] = { calculatedLevel: 0 };
    });
    optionalSkills.forEach((s) => {
      mockSkillsOptionalOnly[s] = { calculatedLevel: 100 };
    });

    const scoreOptionalOnly = calculateSkillsScore(mockSkillsOptionalOnly, 'Backend Developer');
    assert.equal(scoreOptionalOnly, 15.15, 'Skills score with core at 0% and optional at 100% should be 15.15');

    // Test case C: All skills at 100%
    // (700 + 125) / 8.25 = 100.00
    const mockSkillsAll100 = {};
    coreSkills.forEach((s) => {
      mockSkillsAll100[s] = { calculatedLevel: 100 };
    });
    optionalSkills.forEach((s) => {
      mockSkillsAll100[s] = { calculatedLevel: 100 };
    });

    const scoreAll100 = calculateSkillsScore(mockSkillsAll100, 'Backend Developer');
    assert.equal(scoreAll100, 100.0, 'Skills score with all skills at 100% should be 100.00');
  });
});
