import { describe, it } from 'node:test';
import assert from 'node:assert';
import { calculateReadiness } from './readinessCalculator.js';
import { generateSuggestions } from './suggestionEngine.js';
import { seedMissingDomainSkills, getDomain } from '../config/domains.js';

describe('Domain-driven Architecture Tests', () => {
  // Create 30 sample problems
  const sampleProblems = Array.from({ length: 30 }, (_, i) => ({
    problemName: `Problem ${i + 1}`,
    status: 'Solved',
    topic: i % 2 === 0 ? 'Arrays' : 'Strings',
    difficulty: 'Easy',
  }));

  const sampleProjects = [
    {
      title: 'Analytics Dashboard App',
      description: 'Full stack dashboard with live telemetry and data insights.',
      technologies: ['React', 'Node.js', 'SQL', 'Python'],
      githubUrl: 'https://github.com/example/analytics-app',
      liveUrl: 'https://analytics-demo.app',
      status: 'Completed',
    },
  ];

  const sampleApplications = [
    {
      company: 'Tech Corp',
      role: 'Associate Engineer',
      status: 'Applied',
      rounds: [],
    },
  ];

  const sampleSkills = [
    { name: 'JavaScript', rating: 'Intermediate' },
    { name: 'React', rating: 'Intermediate' },
    { name: 'SQL', rating: 'Advanced' },
    { name: 'Python', rating: 'Intermediate' },
  ];

  it('1. Readiness differs by domain with the same raw data', () => {
    const mernUser = {
      _id: 'user1',
      domain: 'mern',
      targetRole: 'MERN Developer',
      targets: { dsaProblems: 150 },
      skills: sampleSkills,
    };

    const analystUser = {
      _id: 'user2',
      domain: 'data_analyst',
      targetRole: 'Data Analyst',
      targets: { dsaProblems: 100 },
      skills: sampleSkills,
    };

    const mernReadiness = calculateReadiness(mernUser, sampleProjects, sampleProblems, sampleApplications);
    const analystReadiness = calculateReadiness(analystUser, sampleProjects, sampleProblems, sampleApplications);

    assert.ok(mernReadiness.overallScore !== undefined);
    assert.ok(analystReadiness.overallScore !== undefined);

    // Weights differ: MERN practice is 30%, Analyst practice is 25%
    // Practice target differs: MERN 5/150 = 3.3%, Analyst 5/100 = 5%
    // Skills evaluated differ: MERN evaluates Node.js, MongoDB, etc. Analyst evaluates Power BI, Excel, Statistics, etc.
    assert.notStrictEqual(
      mernReadiness.overallScore,
      analystReadiness.overallScore,
      'Readiness overall score should differ between domains for identical input data'
    );

    // Verify practice scores differ because of targetCount
    assert.notStrictEqual(
      mernReadiness.breakdown.practice,
      analystReadiness.breakdown.practice,
      'Practice component score should differ based on domain practice target'
    );
  });

  it('2. Suggestions respect domain: MERN user never sees SQL window functions; Analyst never sees React hooks', () => {
    // MERN user with low/missing skills
    const mernUser = {
      _id: 'mernUser',
      domain: 'mern',
      targetRole: 'MERN Developer',
      skills: [{ name: 'JavaScript', rating: 'Beginner' }],
    };

    const mernSuggestions = generateSuggestions(mernUser, sampleProblems, sampleProjects, sampleApplications);
    const mernText = JSON.stringify(mernSuggestions);

    // MERN user must never receive window functions or Power BI suggestions
    assert.ok(
      !mernText.toLowerCase().includes('window functions'),
      'MERN user must never see SQL window functions suggestion'
    );
    assert.ok(
      !mernText.toLowerCase().includes('power bi'),
      'MERN user must never see Power BI suggestion'
    );

    // Data Analyst user with low/missing skills
    const analystUser = {
      _id: 'analystUser',
      domain: 'data_analyst',
      targetRole: 'Data Analyst',
      skills: [{ name: 'SQL', rating: 'Beginner' }],
    };

    const analystSuggestions = generateSuggestions(analystUser, sampleProblems, sampleProjects, sampleApplications);
    const analystText = JSON.stringify(analystSuggestions);

    // Analyst user must never receive React hooks or Node.js suggestions
    assert.ok(
      !analystText.toLowerCase().includes('react'),
      'Data Analyst user must never see React hooks / component suggestion'
    );
    assert.ok(
      !analystText.toLowerCase().includes('node.js'),
      'Data Analyst user must never see Node.js backend suggestion'
    );
  });

  it('3. Switching domain keeps existing user data and seeds missing domain skills', () => {
    const originalSkills = [
      { name: 'JavaScript', rating: 'Advanced' },
      { name: 'React', rating: 'Intermediate' },
      { name: 'CustomTool', rating: 'Expert' },
    ];

    // Seed missing skills when switching to data_analyst
    const updatedSkills = seedMissingDomainSkills(originalSkills, 'data_analyst');

    // Check that all original skills are still present with their original ratings
    const jsSkill = updatedSkills.find((s) => s.name === 'JavaScript');
    assert.strictEqual(jsSkill?.rating, 'Advanced', 'Original skill rating must be preserved');

    const reactSkill = updatedSkills.find((s) => s.name === 'React');
    assert.strictEqual(reactSkill?.rating, 'Intermediate', 'Original skill rating must be preserved');

    const customSkill = updatedSkills.find((s) => s.name === 'CustomTool');
    assert.strictEqual(customSkill?.rating, 'Expert', 'Custom user skill must not be lost on switch');

    // Check that missing data_analyst skills (e.g. SQL, Excel, Power BI, Statistics) were seeded
    const analystDomain = getDomain('data_analyst');
    analystDomain.skills.forEach((skill) => {
      const exists = updatedSkills.some((s) => s.name.toLowerCase() === skill.name.toLowerCase());
      assert.ok(exists, `Missing domain skill ${skill.name} should be seeded`);
    });

    // Check that seeded skills default to Beginner
    const excelSkill = updatedSkills.find((s) => s.name.toLowerCase() === 'excel');
    assert.strictEqual(excelSkill?.rating, 'Beginner', 'Newly seeded skill should default to Beginner');
  });
});
