import cron from 'node-cron';
import User from '../models/User.js';
import DSAProblem from '../models/DSAProblem.js';
import Project from '../models/Project.js';
import Application from '../models/Application.js';
import WeeklyGoal from '../models/WeeklyGoal.js';
import Activity from '../models/Activity.js';
import ScoreSnapshot from '../models/ScoreSnapshot.js';
import CatalogProblem from '../models/CatalogProblem.js';
import Resume from '../models/Resume.js';
import ResumeAnalysis from '../models/ResumeAnalysis.js';
import { findCatalogMatchForProblem } from './catalogService.js';
import { analyzeResumeCompatibility } from './resumeAtsService.js';
import {
  buildMernPrimaryResumePdf,
  buildMernBackendResumePdf,
  buildAnalystPrimaryResumePdf,
  buildAnalystProductResumePdf,
} from './demoResumePdf.js';

/** Return a Date that is `n` days before today (truncated to midnight UTC) */
export const daysAgo = (n) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - n);
  return d;
};

/** Return a Date `n` days from today (truncated to midnight UTC) */
export const daysFromNow = (n) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + n);
  return d;
};

/**
 * Build 8 weeks (56 days) of readiness snapshot history rising from ~35 to 63.
 */
export const buildReadinessHistorySnapshots = (
  uid,
  {
    startScore = 35,
    endScore = 63,
    weekAgoScore = 58,
    phaseShift = 0,
    practiceStart = 8,
    practiceGain = 11,
    skillsStart = 32,
    skillsGain = 28,
  } = {}
) => {
  const scoreSnapshots = [];
  for (let i = 55; i >= 0; i--) {
    const t = (55 - i) / 55; // 0 (8 weeks ago) to 1 (today)

    let dayScore;
    if (i === 55) {
      dayScore = startScore;
    } else if (i === 0) {
      dayScore = endScore;
    } else if (i === 7) {
      dayScore = weekAgoScore;
    } else {
      const base = startScore + t * (endScore - startScore);
      const microVariance = Math.round(Math.sin(i * 1.6 + phaseShift) * 1.2);
      dayScore = Math.min(endScore, Math.max(startScore - 1, Math.round(base + microVariance)));
    }

    const dsa = Math.min(
      100,
      Math.max(5, Math.round(practiceStart + t * practiceGain + (i === 0 ? 0 : Math.sin(i * 0.9 + phaseShift) * 0.5)))
    );
    const projects = Math.min(
      100,
      Math.max(20, Math.round(25 + t * 50 + (i === 0 ? 0 : Math.cos(i * 0.8 + phaseShift) * 1.5)))
    );
    const applications = Math.min(
      100,
      Math.max(5, Math.round(10 + t * 44 + (i === 0 ? 0 : Math.sin(i * 1.2 + phaseShift) * 1.5)))
    );
    const skills = Math.min(
      100,
      Math.max(25, Math.round(skillsStart + t * skillsGain + (i === 0 ? 0 : Math.cos(i * 1.1 + phaseShift) * 1.2)))
    );

    scoreSnapshots.push({
      userId: uid,
      date: daysAgo(i),
      score: dayScore,
      breakdown: {
        dsa,
        projects,
        applications,
        skills,
      },
    });
  }
  return scoreSnapshots;
};

/**
 * Seed or reset all demo data for a given user ID
 * @param {string|mongoose.Types.ObjectId} uid
 */
export const seedUserData = async (uid) => {
  // 1. Update user profile targets, role, bio, skills, certs
  const user = await User.findById(uid);
  if (!user) {
    throw new Error('User not found for seeding');
  }

  user.domain = 'mern';
  user.targetRole = 'MERN Developer';
  user.bio =
    'Final-year B.Tech CS student preparing for SWE campus placements. Focused on DSA, system design, and full-stack development.';
  user.githubUrl = 'https://github.com/demostudent';
  user.linkedinUrl = 'https://linkedin.com/in/demostudent';
  user.resumeUrl = 'https://drive.google.com/file/d/demo-resume/view';
  user.targets = { dsaProblems: 150 };
  user.skills = [
    { name: 'JavaScript', rating: 'Intermediate' },
    { name: 'Node.js', rating: 'Intermediate' },
    { name: 'React', rating: 'Intermediate' },
    { name: 'MongoDB', rating: 'Beginner' },
  ];
  user.certifications = [
    {
      name: 'Meta Back-End Developer Certificate',
      organization: 'Coursera / Meta',
      issueDate: daysAgo(45),
      credentialUrl: 'https://coursera.org/verify/professional-cert/demo',
      relatedSkills: ['Python', 'Django', 'REST APIs', 'SQL'],
    },
    {
      name: 'MongoDB for JavaScript Developers',
      organization: 'MongoDB University',
      issueDate: daysAgo(20),
      credentialUrl: 'https://university.mongodb.com/verify/demo',
      relatedSkills: ['MongoDB', 'Aggregation', 'Atlas'],
    },
  ];
  await user.save();

  // 2. Clear old data for this user
  await Promise.all([
    DSAProblem.deleteMany({ userId: uid }),
    Project.deleteMany({ userId: uid }),
    Application.deleteMany({ userId: uid }),
    WeeklyGoal.deleteMany({ userId: uid }),
    Activity.deleteMany({ userId: uid }),
    ScoreSnapshot.deleteMany({ userId: uid }),
    Resume.deleteMany({ userId: uid }),
    ResumeAnalysis.deleteMany({ userId: uid }),
  ]);

  // 3. DSA Problems:
  // - 25 Solved problems spread over 90 days
  // - Current streak is at least 3 days: problems solved at daysAgo(0), daysAgo(1), daysAgo(2), daysAgo(3)
  // - 2 problems with status "Attempted"
  // - 2 problems with status "Revisit"
  const problems = [
    // ── Arrays (4 Solved + 1 Attempted) ──
    {
      problemName: 'Two Sum',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/two-sum/',
      topic: 'Arrays',
      difficulty: 'Easy',
      status: 'Solved',
      solvedDate: daysAgo(87),
      notes: 'O(n) hash-map approach.',
    },
    {
      problemName: 'Best Time to Buy and Sell Stock',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/best-time-to-buy-and-sell-stock/',
      topic: 'Arrays',
      difficulty: 'Easy',
      status: 'Solved',
      solvedDate: daysAgo(86),
      notes: 'Track min price seen so far.',
    },
    {
      problemName: 'Product of Array Except Self',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/product-of-array-except-self/',
      topic: 'Arrays',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(75),
      notes: 'Prefix and suffix product arrays.',
    },
    {
      problemName: 'Container With Most Water',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/container-with-most-water/',
      topic: 'Arrays',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(28),
      notes: 'Two-pointer shrink strategy.',
    },
    {
      problemName: 'Trapping Rain Water',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/trapping-rain-water/',
      topic: 'Arrays',
      difficulty: 'Hard',
      status: 'Attempted',
      solvedDate: null,
      notes: 'Attempted two-pointer strategy. Review edge cases with valleys.',
    },

    // ── Strings (3 Solved) ──
    {
      problemName: 'Valid Anagram',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/valid-anagram/',
      topic: 'Strings',
      difficulty: 'Easy',
      status: 'Solved',
      solvedDate: daysAgo(86),
      notes: 'Character frequency map.',
    },
    {
      problemName: 'Longest Palindromic Substring',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/longest-palindromic-substring/',
      topic: 'Strings',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(55),
      notes: 'Expand around centre. O(n²).',
    },
    {
      problemName: 'Minimum Window Substring',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/minimum-window-substring/',
      topic: 'Strings',
      difficulty: 'Hard',
      status: 'Solved',
      solvedDate: daysAgo(27),
      notes: 'Sliding window with frequency maps.',
    },

    // ── Hashing (3 Solved) ──
    {
      problemName: 'Group Anagrams',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/group-anagrams/',
      topic: 'Hashing',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(74),
      notes: 'Map sorted key → list of anagrams.',
    },
    {
      problemName: 'Top K Frequent Elements',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/top-k-frequent-elements/',
      topic: 'Hashing',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(54),
      notes: 'Bucket sort by frequency.',
    },
    {
      problemName: 'Subarray Sum Equals K',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/subarray-sum-equals-k/',
      topic: 'Hashing',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(13),
      notes: 'Prefix-sum + hash-map counts occurrences.',
    },

    // ── Linked List (2 Solved + 1 Revisit) ──
    {
      problemName: 'Reverse Linked List',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/reverse-linked-list/',
      topic: 'Linked List',
      difficulty: 'Easy',
      status: 'Solved',
      solvedDate: daysAgo(80),
      notes: 'Iterative prev/curr/next.',
    },
    {
      problemName: 'Merge Two Sorted Lists',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/merge-two-sorted-lists/',
      topic: 'Linked List',
      difficulty: 'Easy',
      status: 'Solved',
      solvedDate: daysAgo(48),
      notes: 'Dummy head pointer technique.',
    },
    {
      problemName: 'LRU Cache',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/lru-cache/',
      topic: 'Linked List',
      difficulty: 'Medium',
      status: 'Revisit',
      solvedDate: null,
      notes: 'Revisit doubly-linked list + hash map sync logic.',
    },

    // ── Sliding Window (2 Solved) ──
    {
      problemName: 'Longest Substring Without Repeating Chars',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/longest-substring-without-repeating-characters/',
      topic: 'Sliding Window',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(60),
      notes: 'Sliding window with set / index map.',
    },
    {
      problemName: 'Sliding Window Maximum',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/sliding-window-maximum/',
      topic: 'Sliding Window',
      difficulty: 'Hard',
      status: 'Solved',
      solvedDate: daysAgo(27),
      notes: 'Monotonic decreasing deque.',
    },

    // ── Binary Search (2 Solved + 1 Attempted) ──
    {
      problemName: 'Binary Search',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/binary-search/',
      topic: 'Binary Search',
      difficulty: 'Easy',
      status: 'Solved',
      solvedDate: daysAgo(87),
      notes: 'Standard low + (high-low)/2.',
    },
    {
      problemName: 'Search in Rotated Sorted Array',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/search-in-rotated-sorted-array/',
      topic: 'Binary Search',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(14),
      notes: 'Check which half is sorted.',
    },
    {
      problemName: 'Median of Two Sorted Arrays',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/median-of-two-sorted-arrays/',
      topic: 'Binary Search',
      difficulty: 'Hard',
      status: 'Attempted',
      solvedDate: null,
      notes: 'Attempted binary search on partition cuts. Recheck boundary conditions.',
    },

    // ── Trees (3 Solved) ──
    {
      problemName: 'Maximum Depth of Binary Tree',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/maximum-depth-of-binary-tree/',
      topic: 'Trees',
      difficulty: 'Easy',
      status: 'Solved',
      solvedDate: daysAgo(75),
      notes: 'Simple post-order recursion: 1 + max(l, r).',
    },
    {
      problemName: 'Binary Tree Level Order Traversal',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/binary-tree-level-order-traversal/',
      topic: 'Trees',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(35),
      notes: 'Queue-based BFS level by level.',
    },
    {
      problemName: 'Binary Tree Maximum Path Sum',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/binary-tree-maximum-path-sum/',
      topic: 'Trees',
      difficulty: 'Hard',
      status: 'Solved',
      solvedDate: daysAgo(2), // Part of 4-day recent streak!
      notes: 'Post-order DFS; maintain global max.',
    },

    // ── Graphs (2 Solved + 1 Revisit) ──
    {
      problemName: 'Number of Islands',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/number-of-islands/',
      topic: 'Graphs',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(68),
      notes: 'BFS/DFS sink visited land cells.',
    },
    {
      problemName: 'Clone Graph',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/clone-graph/',
      topic: 'Graphs',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(21),
      notes: 'Hash map original → clone with DFS.',
    },
    {
      problemName: 'Word Ladder',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/word-ladder/',
      topic: 'Graphs',
      difficulty: 'Hard',
      status: 'Revisit',
      solvedDate: null,
      notes: 'Revisit bidirectional BFS to optimize time complexity.',
    },

    // ── Recent 4-Day Streak Solved Problems (Ending Today) ──
    {
      problemName: 'Linked List Cycle',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/linked-list-cycle/',
      topic: 'Linked List',
      difficulty: 'Easy',
      status: 'Solved',
      solvedDate: daysAgo(7),
      notes: "Floyd's slow/fast pointers.",
    },
    {
      problemName: 'Course Schedule',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/course-schedule/',
      topic: 'Graphs',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(3), // Streak Day -3
      notes: "Kahn's topological sort via in-degrees.",
    },
    {
      problemName: 'Permutation in String',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/permutation-in-string/',
      topic: 'Sliding Window',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(1), // Streak Day -1 (Yesterday)
      notes: 'Fixed size sliding window frequency match.',
    },
    {
      problemName: 'Find Minimum in Rotated Sorted Array',
      platform: 'LeetCode',
      problemUrl: 'https://leetcode.com/problems/find-minimum-in-rotated-sorted-array/',
      topic: 'Binary Search',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(0), // Streak Day 0 (Today)
      notes: 'Compare mid with right to find inflection.',
    },
  ];

  const mernCatalog = await CatalogProblem.find({ domain: 'mern' }).lean();
  const problemsToInsert = problems.map((p) => {
    const match = mernCatalog.length > 0 ? findCatalogMatchForProblem(p, mernCatalog, 'mern') : null;
    return {
      ...p,
      userId: uid,
      catalogId: match?._id || null,
    };
  });
  await DSAProblem.insertMany(problemsToInsert);

  // 4. Projects (4)
  await Project.insertMany([
    {
      userId: uid,
      name: 'CareerTrack – Placement Prep Platform',
      description:
        'Full-stack MERN SaaS that tracks DSA practice, job applications, projects and certifications with a placement-readiness score engine.',
      technologies: ['React', 'Node.js', 'Express', 'MongoDB', 'Tailwind CSS', 'JWT'],
      status: 'In Progress',
      githubUrl: 'https://github.com/demostudent/careertrack',
      liveUrl: 'https://careertrack-demo.vercel.app',
      startDate: daysAgo(60),
    },
    {
      userId: uid,
      name: 'REST API Boilerplate',
      description:
        'Production-ready Express + MongoDB REST API starter with JWT auth, role-based access, input validation, and Docker support.',
      technologies: ['Node.js', 'Express', 'MongoDB', 'Docker', 'Jest'],
      status: 'Completed',
      githubUrl: 'https://github.com/demostudent/rest-api-boilerplate',
      liveUrl: '',
      startDate: daysAgo(90),
      endDate: daysAgo(50),
    },
    {
      userId: uid,
      name: 'DevBlog – Markdown Blog Engine',
      description:
        'A lightweight personal blog built with Next.js and MDX, with server-side rendering, syntax highlighting, and dark mode.',
      technologies: ['Next.js', 'MDX', 'Tailwind CSS', 'Vercel'],
      status: 'Completed',
      githubUrl: 'https://github.com/demostudent/devblog',
      liveUrl: 'https://devblog-demo.vercel.app',
      startDate: daysAgo(120),
      endDate: daysAgo(80),
    },
    {
      userId: uid,
      name: 'Real-time Chat App',
      description:
        'WebSocket-based chat app with rooms, user presence, and message history persisted in MongoDB.',
      technologies: ['React', 'Socket.io', 'Node.js', 'MongoDB'],
      status: 'Planning',
      githubUrl: 'https://github.com/demostudent/chat-app',
      liveUrl: '',
      startDate: daysAgo(5),
    },
  ]);

  // 5. Resume Vault (4 predefined domain-tailored resumes)
  const mernPrimaryBuffer = buildMernPrimaryResumePdf();
  const mernBackendBuffer = buildMernBackendResumePdf();
  const insertedResumes = await Resume.insertMany([
    {
      userId: uid,
      title: 'MERN Full-Stack Master Resume',
      domain: 'mern',
      storageType: 'pdf',
      fileName: 'Demo_Student_MERN_FullStack_v3.pdf',
      mimeType: 'application/pdf',
      fileSize: mernPrimaryBuffer.length,
      fileData: mernPrimaryBuffer,
      versionLabel: 'v3.2',
      targetRole: 'Software Engineer / Full-Stack (MERN)',
      tags: ['React', 'Node.js', 'MongoDB', 'TypeScript', 'System Design'],
      notes:
        'Primary 1-page single-column resume highlighting CareerTrack SaaS, FinTech webhook pipelines, and 150+ DSA solutions.',
      isDefault: true,
    },
    {
      userId: uid,
      title: 'Backend & Distributed Systems Resume',
      domain: 'mern',
      storageType: 'pdf',
      fileName: 'Demo_Student_Backend_Systems_v2.pdf',
      mimeType: 'application/pdf',
      fileSize: mernBackendBuffer.length,
      fileData: mernBackendBuffer,
      versionLabel: 'v2.1 (API Focus)',
      targetRole: 'SDE-1 Backend Engineer',
      tags: ['Node.js', 'Express', 'Redis', 'JWT Security', 'Docker'],
      notes:
        'Tailored for backend-heavy roles (Amazon SDE-1, FinTech). Emphasizes p95 latency, indexing, concurrency queues, and SIGTERM draining.',
      isDefault: false,
    },
    {
      userId: uid,
      title: 'SQL & Product Analytics Crossover CV',
      domain: 'data_analyst',
      storageType: 'link',
      fileUrl: 'https://drive.google.com/file/d/careertrack-demo-sql-crossover/view',
      versionLabel: 'v1.4',
      targetRole: 'Junior Data & Product Analyst',
      tags: ['SQL', 'Python', 'MongoDB Aggregations', 'Product Metrics'],
      notes:
        'Alternate analytics-focused CV emphasizing SQL aggregations, schema design, and product funnel instrumentation.',
      isDefault: true,
    },
    {
      userId: uid,
      title: 'Campus Placement Master CV (LaTeX)',
      domain: 'general',
      storageType: 'link',
      fileUrl: 'https://www.overleaf.com/read/careertrack-demo-campus-master',
      versionLabel: '2026 Master',
      targetRole: 'Campus SDE / Product Engineering',
      tags: ['Overleaf', 'LaTeX', 'Campus Drive', '1-Page'],
      notes:
        'Clean single-page Overleaf LaTeX template formatted for campus placement cell submissions and general engineering drives.',
      isDefault: true,
    },
  ]);

  const [mernPrimaryResume, mernBackendResume, mernSqlCrossover] = insertedResumes;

  // Seed real ATS analysis runs via analyzeResumeCompatibility for demo analytics & history
  const mernRun1 = analyzeResumeCompatibility(mernSqlCrossover, {
    jobTitle: 'Graduate Software & Data Engineer',
    jobDescription: 'Seeking engineer with React, Node.js, SQL, Docker, Kubernetes, AWS, and TypeScript.',
  });
  const mernRun2 = analyzeResumeCompatibility(mernBackendResume, {
    jobTitle: 'SDE-1 Backend Engineer',
    jobDescription: 'Build Node.js, Express, MongoDB, Redis, Docker, REST API, JWT security, and System Design.',
  });
  const mernRun3 = analyzeResumeCompatibility(mernPrimaryResume, {
    jobTitle: 'Software Engineer – Full Stack (MERN)',
    jobDescription: 'React, Node.js, Express, MongoDB, JavaScript, TypeScript, REST API, Tailwind CSS, Jest, Git.',
  });

  await ResumeAnalysis.insertMany([
    { userId: uid, resumeId: mernSqlCrossover._id, resumeTitle: mernSqlCrossover.title, domain: mernSqlCrossover.domain, ...mernRun1, analyzedAt: daysAgo(45) },
    { userId: uid, resumeId: mernBackendResume._id, resumeTitle: mernBackendResume.title, domain: mernBackendResume.domain, ...mernRun2, analyzedAt: daysAgo(20) },
    { userId: uid, resumeId: mernPrimaryResume._id, resumeTitle: mernPrimaryResume.title, domain: mernPrimaryResume.domain, ...mernRun3, analyzedAt: daysAgo(2) },
  ]);
  await Promise.all([
    Resume.updateOne({ _id: mernSqlCrossover._id }, { $set: { latestAtsScore: mernRun1.overallScore, lastAnalyzedAt: daysAgo(45) } }),
    Resume.updateOne({ _id: mernBackendResume._id }, { $set: { latestAtsScore: mernRun2.overallScore, lastAnalyzedAt: daysAgo(20) } }),
    Resume.updateOne({ _id: mernPrimaryResume._id }, { $set: { latestAtsScore: mernRun3.overallScore, lastAnalyzedAt: daysAgo(2) } }),
  ]);

  // 6. Applications (6)
  // - Google: Interview stage with exactly 2 rounds
  // - Microsoft: Online Assessment stage with exactly 1 round
  // - Razorpay: Saved stage with dateApplied = null
  await Application.insertMany([
    {
      userId: uid,
      company: 'Google',
      role: 'Software Engineer – University Graduate',
      jobUrl: 'https://careers.google.com/jobs/results/demo-google',
      location: 'Bengaluru, India',
      dateApplied: daysAgo(30),
      status: 'Interview',
      notes: 'Campus drive. Passed resume screening and OA.',
      resumeId: mernPrimaryResume._id,
      resumeTitle: mernPrimaryResume.title,
      interviewRounds: [
        {
          roundName: 'Technical Interview 1',
          date: daysAgo(5),
          status: 'Completed',
          notes: 'Arrays, trees, and one system-design question.',
        },
        {
          roundName: 'Technical Interview 2',
          date: daysFromNow(3),
          status: 'Upcoming',
          notes: 'Graphs, DP, and OS concepts. Prepare LLD.',
        },
      ],
    },
    {
      userId: uid,
      company: 'Microsoft',
      role: 'Software Development Engineer – Intern + FTE',
      jobUrl: 'https://careers.microsoft.com/students/us/en/demo',
      location: 'Hyderabad, India',
      dateApplied: daysAgo(25),
      status: 'Online Assessment',
      notes: 'Applied via campus referral. OA scheduled.',
      resumeId: mernPrimaryResume._id,
      resumeTitle: mernPrimaryResume.title,
      interviewRounds: [
        {
          roundName: 'Coding Assessment',
          date: daysFromNow(6),
          status: 'Upcoming',
          notes: '3 DSA problems on HackerRank — 90 mins.',
        },
      ],
    },
    {
      userId: uid,
      company: 'Amazon',
      role: 'SDE-1 – Backend',
      jobUrl: 'https://amazon.jobs/en/jobs/demo',
      location: 'Chennai, India',
      dateApplied: daysAgo(20),
      status: 'Applied',
      notes: 'Applied via career portal. Awaiting response.',
      resumeId: mernBackendResume._id,
      resumeTitle: mernBackendResume.title,
      interviewRounds: [],
    },
    {
      userId: uid,
      company: 'Flipkart',
      role: 'Software Engineer',
      jobUrl: 'https://careers.flipkart.com/demo',
      location: 'Bengaluru, India',
      dateApplied: daysAgo(15),
      status: 'Applied',
      notes: 'Campus placement drive.',
      resumeId: mernPrimaryResume._id,
      resumeTitle: mernPrimaryResume.title,
      interviewRounds: [],
    },
    {
      userId: uid,
      company: 'Atlassian',
      role: 'Graduate Software Engineer',
      jobUrl: 'https://jobs.lever.co/atlassian/demo',
      location: 'Remote – India',
      dateApplied: daysAgo(40),
      status: 'Rejected',
      notes: 'Got rejected after OA. Review system design gaps.',
      resumeId: mernPrimaryResume._id,
      resumeTitle: mernPrimaryResume.title,
      interviewRounds: [
        {
          roundName: 'Online Assessment',
          date: daysAgo(35),
          status: 'Failed',
          notes: 'Struggled with DP problem in limited time.',
        },
      ],
    },
    {
      userId: uid,
      company: 'Razorpay',
      role: 'Backend Engineer – New Grad',
      jobUrl: 'https://razorpay.com/jobs/demo',
      location: 'Bengaluru, India',
      dateApplied: null, // Saved application: no applied date!
      status: 'Saved',
      notes: 'Found on LinkedIn. Interested — need to tailor resume.',
      interviewRounds: [],
    },
  ]);

  // 6. Weekly Goals (3), ending 3 to 7 days ahead
  await WeeklyGoal.insertMany([
    {
      userId: uid,
      title: 'Solve 10 DSA Problems',
      category: 'DSA',
      metric: 'problems_solved',
      target: 10,
      currentProgress: 6,
      startDate: daysAgo(2),
      endDate: daysFromNow(5),
      weekStart: daysAgo(2),
      weekEnd: daysFromNow(5),
      status: 'In Progress',
    },
    {
      userId: uid,
      title: 'Apply to 5 Software Roles',
      category: 'Applications',
      metric: 'applications_added',
      target: 5,
      currentProgress: 5,
      startDate: daysAgo(1),
      endDate: daysFromNow(6),
      weekStart: daysAgo(1),
      weekEnd: daysFromNow(6),
      status: 'Completed',
      completedAt: daysAgo(0),
    },
    {
      userId: uid,
      title: 'Complete CareerTrack Real-time Chat feature',
      category: 'Projects',
      metric: 'projects_completed',
      target: 1,
      currentProgress: 0,
      startDate: daysAgo(0),
      endDate: daysFromNow(7),
      weekStart: daysAgo(0),
      weekEnd: daysFromNow(7),
      status: 'In Progress',
    },
  ]);

  // 7. Activity Records relative to today
  const activityDocs = [
    {
      type: 'problem',
      action: 'created',
      message: 'Solved Find Minimum in Rotated Sorted Array (Medium)',
      createdAt: daysAgo(0),
    },
    {
      type: 'goal',
      action: 'created',
      message: 'Created goal: Solve 10 DSA Problems',
      createdAt: daysAgo(0),
    },
    {
      type: 'problem',
      action: 'created',
      message: 'Solved Permutation in String (Medium)',
      createdAt: daysAgo(1),
    },
    {
      type: 'problem',
      action: 'completed',
      message: 'Solved Binary Tree Maximum Path Sum (Hard)',
      createdAt: daysAgo(2),
    },
    {
      type: 'round',
      action: 'created',
      message: 'Added interview round "Technical Interview 2" for Google',
      createdAt: daysAgo(2),
    },
    {
      type: 'problem',
      action: 'created',
      message: 'Solved Course Schedule (Medium)',
      createdAt: daysAgo(3),
    },
    {
      type: 'project',
      action: 'created',
      message: 'Created project: Real-time Chat App',
      createdAt: daysAgo(5),
    },
    {
      type: 'problem',
      action: 'created',
      message: 'Solved Linked List Cycle (Easy)',
      createdAt: daysAgo(7),
    },
    {
      type: 'application',
      action: 'created',
      message: 'Saved Razorpay – Backend Engineer',
      createdAt: daysAgo(10),
    },
    {
      type: 'problem',
      action: 'created',
      message: 'Solved Subarray Sum Equals K (Medium)',
      createdAt: daysAgo(13),
    },
    {
      type: 'problem',
      action: 'created',
      message: 'Solved Search in Rotated Sorted Array (Medium)',
      createdAt: daysAgo(14),
    },
    {
      type: 'application',
      action: 'created',
      message: 'Applied to Flipkart for Software Engineer',
      createdAt: daysAgo(15),
    },
    {
      type: 'application',
      action: 'created',
      message: 'Applied to Amazon for SDE-1 – Backend',
      createdAt: daysAgo(20),
    },
    {
      type: 'application',
      action: 'updated',
      message: 'Moved Google to Interview stage',
      createdAt: daysAgo(20),
    },
    {
      type: 'profile',
      action: 'created',
      message: 'Added certification: MongoDB for JavaScript Developers by MongoDB University',
      createdAt: daysAgo(20),
    },
    {
      type: 'problem',
      action: 'created',
      message: 'Solved Clone Graph (Medium)',
      createdAt: daysAgo(21),
    },
    {
      type: 'application',
      action: 'created',
      message: 'Applied to Microsoft for SDE – Intern + FTE',
      createdAt: daysAgo(25),
    },
    {
      type: 'problem',
      action: 'completed',
      message: 'Solved Minimum Window Substring (Hard)',
      createdAt: daysAgo(27),
    },
    {
      type: 'problem',
      action: 'completed',
      message: 'Solved Sliding Window Maximum (Hard)',
      createdAt: daysAgo(27),
    },
    {
      type: 'problem',
      action: 'created',
      message: 'Container With Most Water (Medium)',
      createdAt: daysAgo(28),
    },
    {
      type: 'application',
      action: 'created',
      message: 'Applied to Google for Software Engineer',
      createdAt: daysAgo(30),
    },
  ];

  await Activity.insertMany(activityDocs.map((a) => ({ ...a, userId: uid })));

  // 7. Score Snapshots: 8 weeks (56 days) rising from ~35 to 63
  const scoreSnapshots = buildReadinessHistorySnapshots(uid, {
    startScore: 35,
    endScore: 63,
    weekAgoScore: 58,
    phaseShift: 0,
    practiceStart: 6,
    practiceGain: 11,
    skillsStart: 32,
    skillsGain: 28,
  });

  await ScoreSnapshot.insertMany(scoreSnapshots);

  return { success: true };
};

/**
 * Seed complete realistic demo data for the Data Analyst demo user
 * @param {string|mongoose.Types.ObjectId} uid
 */
export const seedAnalystData = async (uid) => {
  const user = await User.findById(uid);
  if (!user) {
    throw new Error('Analyst user not found for seeding');
  }

  user.domain = 'data_analyst';
  user.targetRole = 'Data Analyst';
  user.bio =
    'Final-year CS/Stats student focused on Data Analytics, BI dashboard engineering, and business insights. Experienced with SQL, Excel, Python (pandas), and Power BI.';
  user.githubUrl = 'https://github.com/demoanalyst';
  user.linkedinUrl = 'https://linkedin.com/in/demoanalyst';
  user.resumeUrl = 'https://drive.google.com/file/d/demo-analyst-resume/view';
  user.targets = { dsaProblems: 100 };
  user.skills = [
    { name: 'SQL', rating: 'Advanced' },
    { name: 'Excel', rating: 'Advanced' },
    { name: 'Python (pandas)', rating: 'Intermediate' },
    { name: 'Power BI', rating: 'Intermediate' },
    { name: 'Statistics', rating: 'Intermediate' },
    { name: 'Data cleaning', rating: 'Advanced' },
  ];
  user.certifications = [
    {
      name: 'Google Advanced Data Analytics Certificate',
      organization: 'Coursera / Google',
      issueDate: daysAgo(42),
      credentialUrl: 'https://coursera.org/verify/professional-cert/google-analytics',
      relatedSkills: ['SQL', 'Python (pandas)', 'Statistics'],
    },
    {
      name: 'Microsoft Power BI Data Analyst Associate (PL-300)',
      organization: 'Microsoft',
      issueDate: daysAgo(16),
      credentialUrl: 'https://learn.microsoft.com/verify/pl-300',
      relatedSkills: ['Power BI', 'Data cleaning'],
    },
  ];
  await user.save();

  // Clear existing analyst data
  await Promise.all([
    DSAProblem.deleteMany({ userId: uid }),
    Project.deleteMany({ userId: uid }),
    Application.deleteMany({ userId: uid }),
    WeeklyGoal.deleteMany({ userId: uid }),
    Activity.deleteMany({ userId: uid }),
    ScoreSnapshot.deleteMany({ userId: uid }),
    Resume.deleteMany({ userId: uid }),
    ResumeAnalysis.deleteMany({ userId: uid }),
  ]);

  // Analyst Practice Problems: SQL & Python
  // Topics: Joins, Aggregation, Window functions, Subqueries, Pandas, Data cleaning
  const analystProblems = [
    // ── Window functions (4 solved) ──
    {
      problemName: 'Department Top Three Salaries',
      platform: 'LeetCode',
      type: 'sql',
      problemUrl: 'https://leetcode.com/problems/department-top-three-salaries/',
      topic: 'Window functions',
      difficulty: 'Hard',
      status: 'Solved',
      solvedDate: daysAgo(1),
      notes: 'DENSE_RANK() OVER (PARTITION BY DepartmentId ORDER BY Salary DESC)',
    },
    {
      problemName: 'Consecutive Numbers Identification',
      platform: 'LeetCode',
      type: 'sql',
      problemUrl: 'https://leetcode.com/problems/consecutive-numbers/',
      topic: 'Window functions',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(2),
      notes: 'LEAD() and LAG() windowing over sequential id ordering.',
    },
    {
      problemName: 'Cumulative Salary & 3-Month Rolling Average',
      platform: 'LeetCode',
      type: 'sql',
      problemUrl: 'https://leetcode.com/problems/cumulative-salary-of-an-employee/',
      topic: 'Window functions',
      difficulty: 'Hard',
      status: 'Solved',
      solvedDate: daysAgo(10),
      notes: 'SUM() OVER (ORDER BY Month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)',
    },
    {
      problemName: 'Rank Scores Distribution',
      platform: 'LeetCode',
      type: 'sql',
      problemUrl: 'https://leetcode.com/problems/rank-scores/',
      topic: 'Window functions',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(18),
      notes: 'DENSE_RANK() ranking without gaps.',
    },

    // ── Joins (4 solved + 1 attempted) ──
    {
      problemName: 'Customer Cohort Cross Joins',
      platform: 'LeetCode',
      type: 'sql',
      problemUrl: 'https://leetcode.com/problems/combine-two-tables/',
      topic: 'Joins',
      difficulty: 'Easy',
      status: 'Solved',
      solvedDate: daysAgo(3),
      notes: 'LEFT JOIN handling unmatched customer records.',
    },
    {
      problemName: 'Self Join Managers with Greater Salary',
      platform: 'LeetCode',
      type: 'sql',
      problemUrl: 'https://leetcode.com/problems/employees-earning-more-than-their-managers/',
      topic: 'Joins',
      difficulty: 'Easy',
      status: 'Solved',
      solvedDate: daysAgo(12),
      notes: 'Self-join on employee.managerId = manager.id.',
    },
    {
      problemName: 'Multi-Table Sales Pipeline Join',
      platform: 'HackerRank',
      type: 'sql',
      problemUrl: 'https://hackerrank.com/challenges/harry-potter-and-wands/',
      topic: 'Joins',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(20),
      notes: 'INNER JOIN with correlated conditions.',
    },
    {
      problemName: 'Trips and Users Cancellation Rate',
      platform: 'LeetCode',
      type: 'sql',
      problemUrl: 'https://leetcode.com/problems/trips-and-users/',
      topic: 'Joins',
      difficulty: 'Hard',
      status: 'Solved',
      solvedDate: daysAgo(28),
      notes: 'Multi-table join filtering out banned client & driver IDs.',
    },
    {
      problemName: 'Full Outer Join Retention Matrix',
      platform: 'HackerRank',
      type: 'sql',
      problemUrl: 'https://hackerrank.com/challenges/challenges/',
      topic: 'Joins',
      difficulty: 'Hard',
      status: 'Attempted',
      solvedDate: null,
      notes: 'Need to refine handling of multiple identical count ties.',
    },

    // ── Aggregation (4 solved) ──
    {
      problemName: 'Daily Active Users & Revenue Summary',
      platform: 'LeetCode',
      type: 'sql',
      problemUrl: 'https://leetcode.com/problems/user-activity-for-the-past-30-days-i/',
      topic: 'Aggregation',
      difficulty: 'Easy',
      status: 'Solved',
      solvedDate: daysAgo(4),
      notes: 'GROUP BY activity_date HAVING date range in 30 days.',
    },
    {
      problemName: 'Monthly Transactions Volume & Amount',
      platform: 'LeetCode',
      type: 'sql',
      problemUrl: 'https://leetcode.com/problems/monthly-transactions-i/',
      topic: 'Aggregation',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(14),
      notes: 'CASE WHEN aggregation for approved vs declined transactions.',
    },
    {
      problemName: 'Immediate Food Delivery Rate',
      platform: 'LeetCode',
      type: 'sql',
      problemUrl: 'https://leetcode.com/problems/immediate-food-delivery-ii/',
      topic: 'Aggregation',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(22),
      notes: 'Aggregate first order per customer using MIN(order_date).',
    },
    {
      problemName: 'Top Spenders by Merchant Category',
      platform: 'HackerRank',
      type: 'sql',
      problemUrl: 'https://hackerrank.com/challenges/the-report/',
      topic: 'Aggregation',
      difficulty: 'Easy',
      status: 'Solved',
      solvedDate: daysAgo(35),
      notes: 'GROUP BY category ORDER BY SUM(spend) DESC.',
    },

    // ── Subqueries (3 solved + 1 revisit) ──
    {
      problemName: 'Customers Who Never Order',
      platform: 'LeetCode',
      type: 'sql',
      problemUrl: 'https://leetcode.com/problems/customers-who-never-order/',
      topic: 'Subqueries',
      difficulty: 'Easy',
      status: 'Solved',
      solvedDate: daysAgo(5),
      notes: 'WHERE id NOT IN (SELECT customerId FROM Orders).',
    },
    {
      problemName: 'Department Highest Salary',
      platform: 'LeetCode',
      type: 'sql',
      problemUrl: 'https://leetcode.com/problems/department-highest-salary/',
      topic: 'Subqueries',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(15),
      notes: 'Correlated subquery matching (departmentId, salary) in MAX group.',
    },
    {
      problemName: 'Second Highest Salary Fallback',
      platform: 'LeetCode',
      type: 'sql',
      problemUrl: 'https://leetcode.com/problems/second-highest-salary/',
      topic: 'Subqueries',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(24),
      notes: 'Subquery with LIMIT 1 OFFSET 1 returning NULL if absent.',
    },
    {
      problemName: 'Investments in 2016 Correlated Criteria',
      platform: 'LeetCode',
      type: 'sql',
      problemUrl: 'https://leetcode.com/problems/investments-in-2016/',
      topic: 'Subqueries',
      difficulty: 'Medium',
      status: 'Revisit',
      solvedDate: null,
      notes: 'Double subquery with lat/lon uniqueness and TIV_2015 matching.',
    },

    // ── Pandas (4 solved) ──
    {
      problemName: 'Handling Missing Data & Forward Fill',
      platform: 'LeetCode',
      type: 'python',
      problemUrl: 'https://leetcode.com/problems/fill-missing-data/',
      topic: 'Pandas',
      difficulty: 'Easy',
      status: 'Solved',
      solvedDate: daysAgo(0),
      notes: 'df.fillna(method="ffill") and median imputation.',
    },
    {
      problemName: 'DataFrame Reshaping & Pivot Table',
      platform: 'LeetCode',
      type: 'python',
      problemUrl: 'https://leetcode.com/problems/reshape-data-pivot/',
      topic: 'Pandas',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(7),
      notes: 'pd.pivot_table(df, values="temp", index="city", columns="month")',
    },
    {
      problemName: 'Filtering & Method Chaining in Pandas',
      platform: 'LeetCode',
      type: 'python',
      problemUrl: 'https://leetcode.com/problems/method-chaining/',
      topic: 'Pandas',
      difficulty: 'Easy',
      status: 'Solved',
      solvedDate: daysAgo(19),
      notes: 'Filter rows with df.query() and sort values.',
    },
    {
      problemName: 'Merge and Concatenate Large DataFrames',
      platform: 'HackerRank',
      type: 'python',
      problemUrl: 'https://hackerrank.com/challenges/pandas-merge/',
      topic: 'Pandas',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(31),
      notes: 'pd.merge(on="user_id", how="left") with indicator column.',
    },

    // ── Data cleaning (3 solved + 1 revisit + 1 attempted) ──
    {
      problemName: 'Outlier Trimming using Interquartile Range (IQR)',
      platform: 'LeetCode',
      type: 'python',
      problemUrl: 'https://leetcode.com/problems/clean-data-outliers/',
      topic: 'Data cleaning',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(6),
      notes: 'q25, q75 = df.quantile([0.25, 0.75]); filter between bounds.',
    },
    {
      problemName: 'Standardizing Phone Numbers & Text Cleansing',
      platform: 'HackerRank',
      type: 'python',
      problemUrl: 'https://hackerrank.com/challenges/clean-text-data/',
      topic: 'Data cleaning',
      difficulty: 'Easy',
      status: 'Solved',
      solvedDate: daysAgo(17),
      notes: 'Regex stripping and lambda formatting.',
    },
    {
      problemName: 'Duplicate Record Deduction across Fuzzy Matches',
      platform: 'HackerRank',
      type: 'python',
      problemUrl: 'https://hackerrank.com/challenges/deduplicate-records/',
      topic: 'Data cleaning',
      difficulty: 'Medium',
      status: 'Solved',
      solvedDate: daysAgo(29),
      notes: 'Record deduplication using primary email and composite keys.',
    },
    {
      problemName: 'Timestamp Normalization across Heterogeneous Timezones',
      platform: 'HackerRank',
      type: 'python',
      problemUrl: 'https://hackerrank.com/challenges/timestamp-cleansing/',
      topic: 'Data cleaning',
      difficulty: 'Medium',
      status: 'Revisit',
      solvedDate: null,
      notes: 'Need to review pd.to_datetime with errors="coerce" and utc conversion.',
    },
    {
      problemName: 'Multi-Currency Conversion Rate Normalization',
      platform: 'HackerRank',
      type: 'python',
      problemUrl: 'https://hackerrank.com/challenges/currency-normalization/',
      topic: 'Data cleaning',
      difficulty: 'Hard',
      status: 'Attempted',
      solvedDate: null,
      notes: 'Currency exchange mapping has missing weekend quotes.',
    },
  ];

  const analystCatalog = await CatalogProblem.find({ domain: 'data_analyst' }).lean();
  const analystProblemsToInsert = analystProblems.map((p) => {
    const match =
      analystCatalog.length > 0 ? findCatalogMatchForProblem(p, analystCatalog, 'data_analyst') : null;
    return {
      ...p,
      userId: uid,
      catalogId: match?._id || null,
    };
  });
  await DSAProblem.insertMany(analystProblemsToInsert);

  // Analyst Projects
  // Checklist: data cleaning, visualizations, insights summary, published link
  const analystProjects = [
    {
      name: 'E-Commerce Customer Retention & Churn Analysis',
      description:
        'End-to-end analytical project analyzing 50,000+ retail order records. Cleaned raw transaction logs, computed cohort retention rates, modeled churn drivers using logistic regression, and produced actionable commercial recommendations.',
      technologies: ['Python (pandas)', 'SQL', 'Data cleaning', 'Statistics'],
      githubUrl: 'https://github.com/demoanalyst/ecommerce-churn-analysis',
      liveUrl: 'https://demoanalyst-churn.streamlit.app',
      status: 'Completed',
    },
    {
      name: 'Executive Sales & Gross Margin Power BI Dashboard',
      description:
        'Interactive multi-page Power BI dashboard modeling enterprise sales across 12 territories. Built star-schema data models in SQL, designed DAX measures for YoY growth and margins, and published interactive report with row-level security.',
      technologies: ['Power BI', 'SQL', 'Excel'],
      githubUrl: 'https://github.com/demoanalyst/sales-bi-dashboard',
      liveUrl: 'https://app.powerbi.com/view?r=eyJrIjoiZGVtby1zYWxlcy1kYXNoYm9hcmQifQ',
      status: 'Completed',
    },
    {
      name: 'Healthcare Patient Wait-Time Optimization',
      description:
        'Statistical analysis exploring patient intake bottlenecks across 4 emergency departments. Applied hypothesis testing, ANOVA, and time-series moving averages to identify peak staffing shortages.',
      technologies: ['Python (pandas)', 'Statistics', 'Data cleaning'],
      githubUrl: 'https://github.com/demoanalyst/patient-wait-optimization',
      liveUrl: '',
      status: 'In Progress',
    },
  ];

  await Project.insertMany(analystProjects.map((p) => ({ ...p, userId: uid })));

  // Analyst Resume Vault (4 predefined domain-tailored resumes)
  const analystPrimaryBuffer = buildAnalystPrimaryResumePdf();
  const analystProductBuffer = buildAnalystProductResumePdf();
  const insertedAnalystResumes = await Resume.insertMany([
    {
      userId: uid,
      title: 'Data Analyst & BI Executive Resume',
      domain: 'data_analyst',
      storageType: 'pdf',
      fileName: 'Demo_Analyst_BI_Executive_v3.pdf',
      mimeType: 'application/pdf',
      fileSize: analystPrimaryBuffer.length,
      fileData: analystPrimaryBuffer,
      versionLabel: 'v3.0',
      targetRole: 'Data Analyst / Business Intelligence Engineer',
      tags: ['SQL', 'Power BI', 'Python (pandas)', 'DAX', 'Star Schema'],
      notes:
        'Primary 1-page BI & SQL resume quantifying +4.3% checkout conversion uplift, 14m -> 95s ETL optimization, and executive Power BI delivery.',
      isDefault: true,
    },
    {
      userId: uid,
      title: 'Product & Growth Analytics CV',
      domain: 'data_analyst',
      storageType: 'pdf',
      fileName: 'Demo_Analyst_Product_Analytics_v2.pdf',
      mimeType: 'application/pdf',
      fileSize: analystProductBuffer.length,
      fileData: analystProductBuffer,
      versionLabel: 'v2.2 (Product)',
      targetRole: 'Product Analytics Intern',
      tags: ['A/B Testing', 'Cohorts', 'Window Functions', 'Funnels'],
      notes:
        'Tailored for product analytics internships (Spotify, consumer SaaS) focusing on D7/D30 retention experiments and activation funnels.',
      isDefault: false,
    },
    {
      userId: uid,
      title: 'BI Case Study & Dashboard Portfolio Deck',
      domain: 'general',
      storageType: 'link',
      fileUrl: 'https://drive.google.com/file/d/careertrack-analyst-portfolio-deck/view',
      versionLabel: '2026 Portfolio',
      targetRole: 'Consulting & Strategy Analytics',
      tags: ['Power BI', 'Case Studies', 'Executive Summary'],
      notes:
        'Visual portfolio deck showcasing annotated screenshots of the Sales Margin Power BI and Customer Churn models.',
      isDefault: true,
    },
    {
      userId: uid,
      title: 'Analytics Engineering & ETL Starter CV',
      domain: 'mern',
      storageType: 'link',
      fileUrl: 'https://www.overleaf.com/read/careertrack-analyst-de-starter',
      versionLabel: 'v1.0',
      targetRole: 'Junior Analytics Engineer',
      tags: ['SQL', 'Node.js', 'ETL', 'MongoDB'],
      notes:
        'Bridge resume for hybrid analytics-engineering roles combining data pipelines with backend JavaScript tooling.',
      isDefault: true,
    },
  ]);

  const [analystPrimaryResume, analystProductResume, analystPortfolioDeck] = insertedAnalystResumes;

  // Seed real ATS analysis runs via analyzeResumeCompatibility for Analyst demo
  const analystRun1 = analyzeResumeCompatibility(analystPortfolioDeck, {
    jobTitle: 'Analytics Consultant',
    jobDescription: 'Seeking candidate with SQL, Python, Power BI, Statistics, A/B Testing, ETL, BigQuery, and Excel.',
  });
  const analystRun2 = analyzeResumeCompatibility(analystProductResume, {
    jobTitle: 'Product Analytics Intern',
    jobDescription: 'SQL Window Functions, Python, pandas, A/B Testing, Cohort Analysis, Statistics, and Power BI.',
  });
  const analystRun3 = analyzeResumeCompatibility(analystPrimaryResume, {
    jobTitle: 'Business Intelligence Engineer',
    jobDescription: 'SQL, Power BI, DAX, Star Schema, ETL, Python, pandas, Excel, Data Cleaning, Statistics.',
  });

  await ResumeAnalysis.insertMany([
    { userId: uid, resumeId: analystPortfolioDeck._id, resumeTitle: analystPortfolioDeck.title, domain: analystPortfolioDeck.domain, ...analystRun1, analyzedAt: daysAgo(42) },
    { userId: uid, resumeId: analystProductResume._id, resumeTitle: analystProductResume.title, domain: analystProductResume.domain, ...analystRun2, analyzedAt: daysAgo(18) },
    { userId: uid, resumeId: analystPrimaryResume._id, resumeTitle: analystPrimaryResume.title, domain: analystPrimaryResume.domain, ...analystRun3, analyzedAt: daysAgo(1) },
  ]);
  await Promise.all([
    Resume.updateOne({ _id: analystPortfolioDeck._id }, { $set: { latestAtsScore: analystRun1.overallScore, lastAnalyzedAt: daysAgo(42) } }),
    Resume.updateOne({ _id: analystProductResume._id }, { $set: { latestAtsScore: analystRun2.overallScore, lastAnalyzedAt: daysAgo(18) } }),
    Resume.updateOne({ _id: analystPrimaryResume._id }, { $set: { latestAtsScore: analystRun3.overallScore, lastAnalyzedAt: daysAgo(1) } }),
  ]);

  // Analyst Applications
  const analystApplications = [
    {
      company: 'Amazon',
      role: 'Business Intelligence Engineer Intern',
      status: 'Interview',
      location: 'Bangalore, India (Hybrid)',
      jobUrl: 'https://amazon.jobs/en/jobs/demo-bie',
      dateApplied: daysAgo(28),
      resumeId: analystPrimaryResume._id,
      resumeTitle: analystPrimaryResume.title,
      interviewRounds: [
        {
          roundName: 'SQL & Data Modeling Screen',
          date: daysAgo(10),
          status: 'Completed',
          notes: 'Tested window functions, aggregate joins, and star schema dimensions.',
        },
        {
          roundName: 'Business Case & Analytics Deep Dive',
          date: daysFromNow(4),
          status: 'Upcoming',
          notes: 'Product metrics, root-cause analysis on drop in seller conversion.',
        },
      ],
    },
    {
      company: 'Deloitte',
      role: 'Analyst — Strategy & Analytics',
      status: 'Online Assessment',
      location: 'Hyderabad, India',
      jobUrl: 'https://deloitte.com/careers/demo-analyst',
      dateApplied: daysAgo(22),
      resumeId: analystPrimaryResume._id,
      resumeTitle: analystPrimaryResume.title,
      interviewRounds: [
        {
          roundName: 'Online Aptitude & SQL Assessment',
          date: daysFromNow(7),
          status: 'Upcoming',
          notes: '60-minute HackerRank test covering SQL queries and business logic.',
        },
      ],
    },
    {
      company: 'Spotify',
      role: 'Product Analytics Intern',
      status: 'Applied',
      location: 'Remote',
      jobUrl: 'https://lifeatspotify.com/jobs/demo-product-analytics',
      dateApplied: daysAgo(14),
      resumeId: analystProductResume._id,
      resumeTitle: analystProductResume.title,
      interviewRounds: [],
    },
    {
      company: 'McKinsey & Company',
      role: 'Junior Data Analyst',
      status: 'Saved',
      location: 'Gurugram, India',
      jobUrl: 'https://mckinsey.com/careers/demo-analyst',
      dateApplied: null,
      interviewRounds: [],
    },
  ];

  await Application.insertMany(analystApplications.map((a) => ({ ...a, userId: uid })));

  // Analyst Weekly Goals
  const analystGoals = [
    {
      title: 'Master 10 SQL practice problems',
      category: 'DSA',
      metric: 'problems_solved',
      target: 10,
      currentProgress: 7,
      startDate: daysAgo(4),
      endDate: daysFromNow(3),
      weekStart: daysAgo(4),
      weekEnd: daysFromNow(3),
      status: 'In Progress',
    },
    {
      title: 'Submit 2 Analytics job applications',
      category: 'Applications',
      metric: 'applications_added',
      target: 2,
      currentProgress: 1,
      startDate: daysAgo(2),
      endDate: daysFromNow(5),
      weekStart: daysAgo(2),
      weekEnd: daysFromNow(5),
      status: 'In Progress',
    },
    {
      title: 'Complete SQL Window Functions deep dive',
      category: 'Learning',
      metric: 'custom',
      target: 5,
      currentProgress: 5,
      startDate: daysAgo(11),
      endDate: daysAgo(4),
      weekStart: daysAgo(11),
      weekEnd: daysAgo(4),
      status: 'Completed',
      completedAt: daysAgo(4),
    },
  ];

  await WeeklyGoal.insertMany(analystGoals.map((g) => ({ ...g, userId: uid })));

  // 8 Weeks of Score Snapshots for Analyst User rising from ~35 to 63
  const analystSnapshots = buildReadinessHistorySnapshots(uid, {
    startScore: 35,
    endScore: 63,
    weekAgoScore: 59,
    phaseShift: 0.7,
    practiceStart: 10,
    practiceGain: 12,
    skillsStart: 35,
    skillsGain: 28,
  });

  await ScoreSnapshot.insertMany(analystSnapshots);

  // Activities
  const analystActivities = [
    {
      type: 'problem',
      action: 'completed',
      message: 'Solved Department Top Three Salaries (Hard)',
      createdAt: daysAgo(1),
    },
    {
      type: 'problem',
      action: 'completed',
      message: 'Solved Consecutive Numbers Identification (Medium)',
      createdAt: daysAgo(2),
    },
    {
      type: 'project',
      action: 'completed',
      message: 'Completed Executive Sales & Gross Margin Power BI Dashboard',
      createdAt: daysAgo(5),
    },
    {
      type: 'round',
      action: 'completed',
      message: 'Completed SQL & Data Modeling Screen round at Amazon',
      createdAt: daysAgo(10),
    },
    {
      type: 'application',
      action: 'created',
      message: 'Applied to Spotify for Product Analytics Intern',
      createdAt: daysAgo(14),
    },
  ];

  await Activity.insertMany(analystActivities.map((a) => ({ ...a, userId: uid })));

  return { success: true };
};

export const DEMO_EMAIL = 'demo@careertrack.dev';
export const ANALYST_DEMO_EMAIL = 'analyst@careertrack.dev';

/**
 * Safely upsert and seed ONLY the two demo accounts (`demo@careertrack.dev` and
 * `analyst@careertrack.dev`). Never modifies or deletes data belonging to real users.
 */
export const resetDemoUsers = async () => {
  let demoUser = await User.findOne({ email: DEMO_EMAIL });
  if (!demoUser) {
    demoUser = new User({
      name: 'Demo Student',
      email: DEMO_EMAIL,
      password: 'Demo@123',
      domain: 'mern',
      targetRole: 'MERN Developer',
      targets: { dsaProblems: 150 },
    });
    await demoUser.save();
  }
  await seedUserData(demoUser._id);

  let analystUser = await User.findOne({ email: ANALYST_DEMO_EMAIL });
  if (!analystUser) {
    analystUser = new User({
      name: 'Demo Analyst',
      email: ANALYST_DEMO_EMAIL,
      password: 'Demo@123',
      domain: 'data_analyst',
      targetRole: 'Data Analyst',
      targets: { dsaProblems: 100 },
    });
    await analystUser.save();
  }
  await seedAnalystData(analystUser._id);

  return [DEMO_EMAIL, ANALYST_DEMO_EMAIL];
};

/**
 * Initialize daily background cron job (00:00 UTC) to reset the demo user(s).
 */
export const initDemoResetCron = () => {
  const task = cron.schedule(
    '0 0 * * *',
    async () => {
      console.log('[Cron]: Running daily demo user reset...');
      try {
        const resetEmails = await resetDemoUsers();
        console.log(`[Cron]: Demo user reset finished for: ${resetEmails.join(', ') || 'none found'}`);
      } catch (error) {
        console.error('[Cron]: Error during daily demo user reset:', error.message);
      }
    },
    { timezone: 'UTC' }
  );
  console.log('[Cron]: Daily demo user reset scheduler initialized (00:00 UTC).');
  return task;
};
