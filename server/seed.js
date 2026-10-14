import dotenv from 'dotenv';
import connectDB from './config/db.js';
import User from './models/User.js';
import DSAProblem from './models/DSAProblem.js';
import Project from './models/Project.js';
import Application from './models/Application.js';
import WeeklyGoal from './models/WeeklyGoal.js';
import Activity from './models/Activity.js';

import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();

// ─── helpers ────────────────────────────────────────────────────────────────

/** Return a Date that is `n` days before now (truncated to midnight UTC) */
const daysAgo = (n) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d;
};

/** Return a Date `n` days from now */
const daysFromNow = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};

// ─── main ────────────────────────────────────────────────────────────────────

const seedData = async () => {
  try {
    await connectDB();

    const demoEmail = 'demo@careertrack.dev';

    // ── 1. Upsert demo user ────────────────────────────────────────────────
    let demoUser = await User.findOne({ email: demoEmail });

    if (!demoUser) {
      demoUser = new User({
        name: 'Demo Student',
        email: demoEmail,
        password: 'Demo@123',
        targetRole: 'Backend Developer',
        bio: 'Final-year B.Tech CS student preparing for SWE campus placements. Focused on DSA, system design, and full-stack development.',
        githubUrl: 'https://github.com/demostudent',
        linkedinUrl: 'https://linkedin.com/in/demostudent',
        resumeUrl: 'https://drive.google.com/file/d/demo-resume/view',
        skills: [
          { name: 'JavaScript', rating: 'Intermediate' },
          { name: 'Node.js', rating: 'Intermediate' },
          { name: 'React', rating: 'Intermediate' },
          { name: 'MongoDB', rating: 'Beginner' },
        ],
        certifications: [],
      });
      await demoUser.save();
      console.log('[Seed]: Demo user created.');
    } else {
      console.log('[Seed]: Demo user found — clearing existing data...');
    }

    const uid = demoUser._id;

    // ── 2. IDEMPOTENT: delete all existing demo data ───────────────────────
    await Promise.all([
      DSAProblem.deleteMany({ userId: uid }),
      Project.deleteMany({ userId: uid }),
      Application.deleteMany({ userId: uid }),
      WeeklyGoal.deleteMany({ userId: uid }),
      Activity.deleteMany({ userId: uid }),
    ]);

    // Reset certifications on user
    demoUser.certifications = [];
    demoUser.skills = [
      { name: 'JavaScript', rating: 'Intermediate' },
      { name: 'Node.js', rating: 'Intermediate' },
      { name: 'React', rating: 'Intermediate' },
      { name: 'MongoDB', rating: 'Beginner' },
    ];

    // ── 3. Certifications (on user doc) ───────────────────────────────────
    demoUser.certifications = [
      {
        name: 'Meta Back-End Developer Certificate',
        organization: 'Coursera / Meta',
        issueDate: daysAgo(45),
        credentialUrl: 'https://coursera.org/verify/meta-backend-demo',
        relatedSkills: ['Node.js', 'Express', 'APIs', 'Django'],
      },
      {
        name: 'MongoDB for JavaScript Developers',
        organization: 'MongoDB University',
        issueDate: daysAgo(20),
        credentialUrl: 'https://university.mongodb.com/verify/demo',
        relatedSkills: ['MongoDB', 'Aggregation', 'Atlas'],
      },
    ];
    await demoUser.save();
    console.log('[Seed]: Certifications set on user.');

    // ── 4. DSA Problems (25 problems, solvedDates spread over 90 days) ─────
    //
    // Deliberately cluster some days (2-3 problems) and leave gaps
    // to make the heatmap visually interesting.
    //
    // solvedDate buckets (daysAgo):
    //  Day 87,86 → 2 problems each
    //  Day 80    → 1
    //  Day 75,74 → 2 each
    //  Day 68    → 1
    //  Day 60    → 1
    //  Day 55,54 → 2 each
    //  Day 48    → 1
    //  Day 42    → 1
    //  Day 35    → 1
    //  Day 28,27 → 3 each (heavy session)
    //  Day 21    → 1
    //  Day 14,13 → 2 each
    //  Day 7,6   → 2 each
    //  Day 3,2,1 → 3, 2, 1  (recent burst)

    const problems = [
      // ── Arrays (4) ────────────────────────────────────────────────────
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

      // ── Strings (3) ───────────────────────────────────────────────────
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

      // ── Hashing (3) ───────────────────────────────────────────────────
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

      // ── Linked List (3) ───────────────────────────────────────────────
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
        notes: 'Dummy head, compare and advance.',
      },
      {
        problemName: 'Linked List Cycle',
        platform: 'LeetCode',
        problemUrl: 'https://leetcode.com/problems/linked-list-cycle/',
        topic: 'Linked List',
        difficulty: 'Easy',
        status: 'Solved',
        solvedDate: daysAgo(7),
        notes: "Floyd's tortoise and hare.",
      },

      // ── Trees (3) ─────────────────────────────────────────────────────
      {
        problemName: 'Maximum Depth of Binary Tree',
        platform: 'LeetCode',
        problemUrl: 'https://leetcode.com/problems/maximum-depth-of-binary-tree/',
        topic: 'Trees',
        difficulty: 'Easy',
        status: 'Solved',
        solvedDate: daysAgo(75),
        notes: 'DFS recursive — 1 + max(left, right).',
      },
      {
        problemName: 'Binary Tree Level Order Traversal',
        platform: 'LeetCode',
        problemUrl: 'https://leetcode.com/problems/binary-tree-level-order-traversal/',
        topic: 'Trees',
        difficulty: 'Medium',
        status: 'Solved',
        solvedDate: daysAgo(35),
        notes: 'BFS with queue, group by level.',
      },
      {
        problemName: 'Binary Tree Maximum Path Sum',
        platform: 'LeetCode',
        problemUrl: 'https://leetcode.com/problems/binary-tree-maximum-path-sum/',
        topic: 'Trees',
        difficulty: 'Hard',
        status: 'Solved',
        solvedDate: daysAgo(3),
        notes: 'DFS tracking gain; update global max at each node.',
      },

      // ── Graphs (3) ────────────────────────────────────────────────────
      {
        problemName: 'Number of Islands',
        platform: 'LeetCode',
        problemUrl: 'https://leetcode.com/problems/number-of-islands/',
        topic: 'Graphs',
        difficulty: 'Medium',
        status: 'Solved',
        solvedDate: daysAgo(68),
        notes: 'BFS/DFS flood-fill to sink islands.',
      },
      {
        problemName: 'Clone Graph',
        platform: 'LeetCode',
        problemUrl: 'https://leetcode.com/problems/clone-graph/',
        topic: 'Graphs',
        difficulty: 'Medium',
        status: 'Solved',
        solvedDate: daysAgo(21),
        notes: 'BFS + visited map old→new node.',
      },
      {
        problemName: 'Course Schedule',
        platform: 'LeetCode',
        problemUrl: 'https://leetcode.com/problems/course-schedule/',
        topic: 'Graphs',
        difficulty: 'Medium',
        status: 'Solved',
        solvedDate: daysAgo(6),
        notes: 'Topological sort / cycle detection via DFS.',
      },

      // ── Sliding Window (3) ────────────────────────────────────────────
      {
        problemName: 'Longest Substring Without Repeating Characters',
        platform: 'LeetCode',
        problemUrl: 'https://leetcode.com/problems/longest-substring-without-repeating-characters/',
        topic: 'Sliding Window',
        difficulty: 'Medium',
        status: 'Solved',
        solvedDate: daysAgo(60),
        notes: 'Sliding window + set.',
      },
      {
        problemName: 'Sliding Window Maximum',
        platform: 'LeetCode',
        problemUrl: 'https://leetcode.com/problems/sliding-window-maximum/',
        topic: 'Sliding Window',
        difficulty: 'Hard',
        status: 'Solved',
        solvedDate: daysAgo(27),
        notes: 'Deque for O(n) solution.',
      },
      {
        problemName: 'Permutation in String',
        platform: 'LeetCode',
        problemUrl: 'https://leetcode.com/problems/permutation-in-string/',
        topic: 'Sliding Window',
        difficulty: 'Medium',
        status: 'Solved',
        solvedDate: daysAgo(2),
        notes: 'Fixed-size window, compare char counts.',
      },

      // ── Binary Search (3) ─────────────────────────────────────────────
      {
        problemName: 'Binary Search',
        platform: 'LeetCode',
        problemUrl: 'https://leetcode.com/problems/binary-search/',
        topic: 'Binary Search',
        difficulty: 'Easy',
        status: 'Solved',
        solvedDate: daysAgo(87),
        notes: 'Classic lo/hi/mid.',
      },
      {
        problemName: 'Search in Rotated Sorted Array',
        platform: 'LeetCode',
        problemUrl: 'https://leetcode.com/problems/search-in-rotated-sorted-array/',
        topic: 'Binary Search',
        difficulty: 'Medium',
        status: 'Solved',
        solvedDate: daysAgo(14),
        notes: 'Determine which half is sorted first.',
      },
      {
        problemName: 'Find Minimum in Rotated Sorted Array',
        platform: 'LeetCode',
        problemUrl: 'https://leetcode.com/problems/find-minimum-in-rotated-sorted-array/',
        topic: 'Binary Search',
        difficulty: 'Medium',
        status: 'Solved',
        solvedDate: daysAgo(1),
        notes: 'Binary search on pivot.',
      },
    ];

    const insertedProblems = await DSAProblem.insertMany(
      problems.map((p) => ({ ...p, userId: uid }))
    );
    console.log(`[Seed]: ${insertedProblems.length} DSA problems created.`);

    // ── 5. Projects (4) ────────────────────────────────────────────────────
    const insertedProjects = await Project.insertMany([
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
    console.log(`[Seed]: ${insertedProjects.length} projects created.`);

    // ── 6. Applications (6) with interview rounds on two of them ───────────
    const insertedApps = await Application.insertMany([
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
            roundName: 'Online Assessment',
            date: daysAgo(20),
            status: 'Passed',
            notes: '2 DSA problems — solved both in time.',
          },
          {
            roundName: 'Technical Interview 1',
            date: daysAgo(10),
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
        dateApplied: daysAgo(10),
        status: 'Saved',
        notes: 'Found on LinkedIn. Interested — need to tailor resume.',
        interviewRounds: [],
      },
    ]);
    console.log(`[Seed]: ${insertedApps.length} applications created.`);

    // ── 7. Weekly Goals (3) ────────────────────────────────────────────────
    const nextWeek = daysFromNow(7);
    await WeeklyGoal.insertMany([
      {
        userId: uid,
        title: 'Solve 10 DSA Problems',
        category: 'DSA',
        target: 10,
        currentProgress: 6,
        weekStart: daysAgo(0),
        weekEnd: nextWeek,
        status: 'In Progress',
      },
      {
        userId: uid,
        title: 'Apply to 5 Software Roles',
        category: 'Applications',
        target: 5,
        currentProgress: 5,
        weekStart: daysAgo(0),
        weekEnd: nextWeek,
        status: 'Completed',
      },
      {
        userId: uid,
        title: 'Complete CareerTrack Real-time Chat feature',
        category: 'Projects',
        target: 1,
        currentProgress: 0,
        weekStart: daysAgo(0),
        weekEnd: nextWeek,
        status: 'In Progress',
      },
    ]);
    console.log('[Seed]: 3 weekly goals created.');

    // ── 8. Activity records (matching the above events) ───────────────────
    const activityDocs = [
      // problems
      { type: 'problem', action: 'created',   message: 'Solved Two Sum (Easy)',                             createdAt: daysAgo(87) },
      { type: 'problem', action: 'created',   message: 'Solved Binary Search (Easy)',                       createdAt: daysAgo(87) },
      { type: 'problem', action: 'created',   message: 'Solved Best Time to Buy and Sell Stock (Easy)',     createdAt: daysAgo(86) },
      { type: 'problem', action: 'created',   message: 'Solved Valid Anagram (Easy)',                       createdAt: daysAgo(86) },
      { type: 'problem', action: 'created',   message: 'Solved Reverse Linked List (Easy)',                 createdAt: daysAgo(80) },
      { type: 'problem', action: 'created',   message: 'Solved Product of Array Except Self (Medium)',      createdAt: daysAgo(75) },
      { type: 'problem', action: 'created',   message: 'Solved Maximum Depth of Binary Tree (Easy)',        createdAt: daysAgo(75) },
      { type: 'problem', action: 'created',   message: 'Solved Group Anagrams (Medium)',                    createdAt: daysAgo(74) },
      { type: 'problem', action: 'created',   message: 'Solved Number of Islands (Medium)',                 createdAt: daysAgo(68) },
      { type: 'problem', action: 'created',   message: 'Solved Longest Substring Without Repeating Chars (Medium)', createdAt: daysAgo(60) },
      { type: 'problem', action: 'created',   message: 'Solved Longest Palindromic Substring (Medium)',     createdAt: daysAgo(55) },
      { type: 'problem', action: 'created',   message: 'Solved Top K Frequent Elements (Medium)',           createdAt: daysAgo(54) },
      { type: 'problem', action: 'created',   message: 'Solved Merge Two Sorted Lists (Easy)',              createdAt: daysAgo(48) },
      { type: 'problem', action: 'created',   message: 'Solved Binary Tree Level Order Traversal (Medium)', createdAt: daysAgo(35) },
      { type: 'problem', action: 'created',   message: 'Container With Most Water (Medium)',                createdAt: daysAgo(28) },
      { type: 'problem', action: 'completed', message: 'Solved Minimum Window Substring (Hard)',            createdAt: daysAgo(27) },
      { type: 'problem', action: 'completed', message: 'Solved Sliding Window Maximum (Hard)',              createdAt: daysAgo(27) },
      { type: 'problem', action: 'created',   message: 'Solved Clone Graph (Medium)',                       createdAt: daysAgo(21) },
      { type: 'problem', action: 'created',   message: 'Solved Search in Rotated Sorted Array (Medium)',    createdAt: daysAgo(14) },
      { type: 'problem', action: 'created',   message: 'Solved Subarray Sum Equals K (Medium)',             createdAt: daysAgo(13) },
      { type: 'problem', action: 'created',   message: 'Solved Linked List Cycle (Easy)',                   createdAt: daysAgo(7)  },
      { type: 'problem', action: 'created',   message: 'Solved Course Schedule (Medium)',                   createdAt: daysAgo(6)  },
      { type: 'problem', action: 'completed', message: 'Solved Binary Tree Maximum Path Sum (Hard)',        createdAt: daysAgo(3)  },
      { type: 'problem', action: 'created',   message: 'Solved Permutation in String (Medium)',             createdAt: daysAgo(2)  },
      { type: 'problem', action: 'created',   message: 'Solved Find Minimum in Rotated Sorted Array (Medium)', createdAt: daysAgo(1) },
      // projects
      { type: 'project', action: 'created',   message: 'Created project: CareerTrack – Placement Prep Platform', createdAt: daysAgo(60) },
      { type: 'project', action: 'created',   message: 'Created project: Real-time Chat App',               createdAt: daysAgo(5)  },
      // applications
      { type: 'application', action: 'created', message: 'Applied to Atlassian for Graduate Software Engineer', createdAt: daysAgo(40) },
      { type: 'application', action: 'created', message: 'Applied to Google for Software Engineer',          createdAt: daysAgo(30) },
      { type: 'application', action: 'updated', message: 'Moved Google to Interview stage',                  createdAt: daysAgo(20) },
      { type: 'application', action: 'created', message: 'Applied to Microsoft for SDE – Intern + FTE',      createdAt: daysAgo(25) },
      { type: 'application', action: 'created', message: 'Applied to Amazon for SDE-1 – Backend',            createdAt: daysAgo(20) },
      { type: 'application', action: 'created', message: 'Applied to Flipkart for Software Engineer',        createdAt: daysAgo(15) },
      { type: 'application', action: 'created', message: 'Saved Razorpay – Backend Engineer',                createdAt: daysAgo(10) },
      { type: 'round',       action: 'created', message: 'Added interview round "Technical Interview 2" for Google', createdAt: daysAgo(10) },
      // goals
      { type: 'goal', action: 'created',   message: 'Created goal: Solve 10 DSA Problems',                  createdAt: daysAgo(0)  },
      { type: 'goal', action: 'completed', message: 'Completed goal: Apply to 5 Software Roles',             createdAt: daysAgo(0)  },
      // certifications
      { type: 'profile', action: 'created', message: 'Added certification: Meta Back-End Developer Certificate by Coursera / Meta', createdAt: daysAgo(45) },
      { type: 'profile', action: 'created', message: 'Added certification: MongoDB for JavaScript Developers by MongoDB University', createdAt: daysAgo(20) },
    ];

    await Activity.insertMany(activityDocs.map((a) => ({ ...a, userId: uid })));
    console.log(`[Seed]: ${activityDocs.length} activity records created.`);

    console.log('\n✅  Demo seed complete!');
    console.log('   Email   : demo@careertrack.dev');
    console.log('   Password: Demo@123\n');

    process.exit(0);
  } catch (error) {
    console.error(`[Seed Error]: ${error.message}`);
    console.error(error);
    process.exit(1);
  }
};

seedData();
