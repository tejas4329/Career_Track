import User from '../models/User.js';
import DSAProblem from '../models/DSAProblem.js';
import Project from '../models/Project.js';
import Application from '../models/Application.js';
import WeeklyGoal from '../models/WeeklyGoal.js';
import Activity from '../models/Activity.js';
import ScoreSnapshot from '../models/ScoreSnapshot.js';

/** Return a Date that is `n` days before now (truncated to midnight UTC) */
export const daysAgo = (n) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d;
};

/** Return a Date `n` days from now */
export const daysFromNow = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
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

  user.targetRole = 'Backend Developer';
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

  await DSAProblem.insertMany(problems.map((p) => ({ ...p, userId: uid })));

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

  // 5. Applications (6)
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
      interviewRounds: [
        {
          roundName: 'Coding Assessment',
          date: daysFromNow(2),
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

  // 6. Weekly Goals (3)
  const nextWeek = daysFromNow(7);
  await WeeklyGoal.insertMany([
    {
      userId: uid,
      title: 'Solve 10 DSA Problems',
      category: 'DSA',
      metric: 'problems_solved',
      target: 10,
      currentProgress: 6,
      startDate: daysAgo(0),
      endDate: nextWeek,
      weekStart: daysAgo(0),
      weekEnd: nextWeek,
      status: 'In Progress',
    },
    {
      userId: uid,
      title: 'Apply to 5 Software Roles',
      category: 'Applications',
      metric: 'applications_added',
      target: 5,
      currentProgress: 5,
      startDate: daysAgo(0),
      endDate: nextWeek,
      weekStart: daysAgo(0),
      weekEnd: nextWeek,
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
      endDate: nextWeek,
      weekStart: daysAgo(0),
      weekEnd: nextWeek,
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

  // 7. Score Snapshots: 8 weeks (56 days) of realistic upward-trending history
  const scoreSnapshots = [];
  for (let i = 55; i >= 0; i--) {
    const t = (55 - i) / 55; // 0 (8 wks ago) to 1 (today)

    let dayScore;
    if (i === 0) {
      dayScore = 72;
    } else if (i === 7) {
      dayScore = 64; // Ensures +8 this week
    } else {
      const base = 32 + t * 40;
      const microVariance = Math.round(Math.sin(i * 1.7) * 1.2);
      dayScore = Math.min(72, Math.max(30, Math.round(base + microVariance)));
    }

    const dsa = Math.min(100, Math.max(5, Math.round(6 + t * 11 + (i === 0 ? 0 : Math.sin(i * 0.9) * 0.5))));
    const projects = Math.min(100, Math.max(20, Math.round(25 + t * 60 + (i === 0 ? 0 : Math.cos(i * 0.8) * 1.5))));
    const applications = Math.min(100, Math.max(5, Math.round(10 + t * 50 + (i === 0 ? 0 : Math.sin(i * 1.2) * 1.5))));
    const skills = Math.min(100, Math.max(25, Math.round(32 + t * 38 + (i === 0 ? 0 : Math.cos(i * 1.1) * 1.2))));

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

  await ScoreSnapshot.insertMany(scoreSnapshots);

  return { success: true };
};
