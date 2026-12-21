import { z } from 'zod';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export const objectIdSchema = z
  .string({ required_error: 'ID is required' })
  .trim()
  .regex(OBJECT_ID_REGEX, 'Invalid ID format');

export const idParamSchema = z.object({ id: objectIdSchema });

export const roundParamsSchema = z.object({
  id: objectIdSchema,
  roundId: objectIdSchema,
});

export const certParamsSchema = z.object({
  certId: objectIdSchema,
});

const optionalHttpUrl = z
  .string()
  .trim()
  .max(500, 'URL must be at most 500 characters')
  .refine((val) => val === '' || /^https?:\/\/.+/i.test(val), {
    message: 'URL must start with http:// or https://',
  });

const optionalDateValue = z.union([z.string(), z.date(), z.number(), z.null()]).optional();

export const domainEnum = z.enum(['mern', 'data_analyst']);

// ── Auth ──────────────────────────────────────────────────────────────────────
export const registerBodySchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(80),
    email: z.string().trim().email('Please provide a valid email').max(120),
    password: z.string().min(6, 'Password must be at least 6 characters long').max(128),
    confirmPassword: z.string().min(6, 'Confirm password must be at least 6 characters long').max(128),
    domain: domainEnum.optional(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

export const loginBodySchema = z.object({
  email: z.string().trim().email('Please provide a valid email'),
  password: z.string().min(1, 'Password is required').max(128),
});

// ── Profile, Settings & /api/me ───────────────────────────────────────────────
export const updateProfileBodySchema = z.object({
  name: z.string().trim().min(1, 'Name cannot be empty').max(80).optional(),
  email: z.string().trim().email('Invalid email').max(120).optional(),
  currentPassword: z.string().max(128).optional(),
  domain: domainEnum.optional(),
  targetRole: z.string().trim().max(80).optional(),
  bio: z.string().max(1000, 'Bio cannot exceed 1000 characters').optional(),
  githubUrl: optionalHttpUrl.optional(),
  linkedinUrl: optionalHttpUrl.optional(),
  resumeUrl: optionalHttpUrl.optional(),
  avatarUrl: z
    .union([
      z.literal(''),
      z
        .string()
        .regex(
          /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i,
          'Profile photo must be a valid JPG, PNG, or WebP image'
        )
        .max(95000, 'Compressed profile photo is too large'),
    ])
    .optional(),
  targets: z
    .object({
      dsaProblems: z.coerce.number().int().min(1).max(2000).optional(),
    })
    .optional(),
});

export const createCertBodySchema = z.object({
  name: z.string().trim().min(1, 'Certification name is required').max(120),
  organization: z.string().trim().min(1, 'Issuing organization is required').max(120),
  issueDate: optionalDateValue,
  credentialUrl: optionalHttpUrl.optional(),
  relatedSkills: z.union([z.array(z.string().trim().max(60)).max(20), z.string().max(500)]).optional(),
});

export const updateCertBodySchema = createCertBodySchema.partial();

export const updateSettingsBodySchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  email: z.string().trim().email('Invalid email').max(120).optional(),
  currentPassword: z.string().max(128).optional(),
  newPassword: z.string().min(6, 'New password must be at least 6 characters long').max(128).optional(),
});

export const deleteMeBodySchema = z.object({
  password: z.string().min(1, 'Password confirmation is required').max(128),
});

// ── DSA & Catalog ─────────────────────────────────────────────────────────────
export const dsaQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  topic: z.string().trim().max(80).optional(),
  difficulty: z.string().trim().max(30).optional(),
  status: z.string().trim().max(30).optional(),
  sort: z.enum(['newest', 'oldest', 'solvedDate', 'name', '']).optional(),
  type: z.enum(['dsa', 'sql', 'python', '']).optional(),
  customOnly: z.enum(['true', 'false', '']).optional(),
});

export const createDsaBodySchema = z.object({
  problemName: z.string().trim().min(1, 'Problem name is required').max(180),
  type: z.enum(['dsa', 'sql', 'python']).optional(),
  platform: z.string().trim().max(60).optional(),
  problemUrl: optionalHttpUrl.optional(),
  topic: z.string().trim().min(1, 'Topic is required').max(80),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']),
  status: z.enum(['Solved', 'Attempted', 'Revisit', 'Todo', 'Not Started']).optional(),
  solvedDate: optionalDateValue,
  notes: z.string().max(2000).optional(),
});

export const updateDsaBodySchema = createDsaBodySchema.partial();

export const catalogQuerySchema = z.object({
  sheet: z.string().trim().max(40).optional(),
  topic: z.string().trim().max(80).optional(),
  difficulty: z.string().trim().max(30).optional(),
});

export const catalogProgressBodySchema = z.object({
  status: z.string().trim().max(30).optional(),
  solvedDate: optionalDateValue,
  notes: z.string().max(2000).optional(),
});

// ── Projects ──────────────────────────────────────────────────────────────────
export const projectQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['Planning', 'In Progress', 'Completed', '']).optional(),
});

export const createProjectBodySchema = z.object({
  name: z.string().trim().min(1, 'Project name is required').max(140),
  description: z.string().trim().min(1, 'Project description is required').max(3000),
  technologies: z.union([z.array(z.string().trim().max(60)).max(30), z.string().max(600)]).optional(),
  checklist: z.array(z.string().trim().max(80)).max(20).optional(),
  status: z.enum(['Planning', 'In Progress', 'Completed']).optional(),
  githubUrl: optionalHttpUrl.optional(),
  liveUrl: optionalHttpUrl.optional(),
  startDate: optionalDateValue,
  endDate: optionalDateValue,
});

export const updateProjectBodySchema = createProjectBodySchema.partial();

// ── Applications & Rounds ─────────────────────────────────────────────────────
export const applicationQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z
    .enum([
      'Saved',
      'Applied',
      'Online Assessment',
      'Interview',
      'Selected',
      'Rejected',
      'Withdrawn',
      '',
    ])
    .optional(),
  sort: z.enum(['newest', 'oldest', 'company', '']).optional(),
});

export const createApplicationBodySchema = z.object({
  company: z.string().trim().min(1, 'Company name is required').max(120),
  role: z.string().trim().min(1, 'Job role is required').max(140),
  jobUrl: optionalHttpUrl.optional(),
  location: z.string().trim().max(120).optional(),
  dateApplied: optionalDateValue,
  status: z
    .enum([
      'Saved',
      'Applied',
      'Online Assessment',
      'Interview',
      'Selected',
      'Rejected',
      'Withdrawn',
    ])
    .optional(),
  notes: z.string().max(3000).optional(),
  resumeId: z.string().trim().max(40).nullable().optional(),
});

export const updateApplicationBodySchema = createApplicationBodySchema.partial();

export const createRoundBodySchema = z.object({
  roundName: z.string().trim().min(1, 'Round name is required').max(120),
  roundType: z.enum(['Technical', 'OA', 'System Design', 'HR', 'Behavioral', 'Other']).optional(),
  date: optionalDateValue,
  status: z.enum(['Upcoming', 'Completed', 'Cancelled', 'Passed', 'Failed']).optional(),
  notes: z.string().max(2000).optional(),
});

export const updateRoundBodySchema = createRoundBodySchema.partial();

// ── Jobs ──────────────────────────────────────────────────────────────────────
export const catalogJobsQuerySchema = z.object({
  domain: domainEnum.optional(),
  search: z.string().trim().max(100).optional(),
  location: z.string().trim().max(80).optional(),
  level: z.string().trim().max(40).optional(),
  sort: z.enum(['order', 'match', '']).optional(),
  hideBroken: z.enum(['true', 'false', '']).optional(),
});

export const liveJobsQuerySchema = z.object({
  domain: domainEnum.optional(),
  search: z.string().trim().max(100).optional(),
  location: z.string().trim().max(80).optional(),
  refresh: z.enum(['true', 'false', '']).optional(),
});

export const reportBrokenJobBodySchema = z
  .object({
    reason: z.enum(['broken_link', 'expired', 'wrong_details', 'other']).optional(),
  })
  .strict();

// ── Skills ────────────────────────────────────────────────────────────────────
export const skillRatingBodySchema = z.object({
  skillName: z.string().trim().min(1, 'Skill name is required').max(80),
  rating: z.enum(['Beginner', 'Intermediate', 'Advanced'], {
    errorMap: () => ({ message: 'Rating must be Beginner, Intermediate, or Advanced' }),
  }),
});

// ── Goals ─────────────────────────────────────────────────────────────────────
const goalMetricEnum = z.enum([
  'problems_solved',
  'applications_added',
  'projects_completed',
  'rounds_completed',
  'sheet_topic_solved',
  'mock_tests_completed',
  'questions_answered',
  'custom',
]);

export const createGoalBodySchema = z
  .object({
    title: z.string().trim().min(1, 'Goal title is required').max(160),
    description: z.string().max(1000).optional(),
    category: z.enum(['DSA', 'Applications', 'Skills', 'Projects', 'Learning', 'Other']).optional(),
    kind: z.enum(['auto', 'task', 'custom']).optional(),
    metric: goalMetricEnum.optional(),
    topic: z.string().trim().max(80).optional(),
    templateKey: z.string().trim().max(80).nullable().optional(),
    estimatedMinutes: z.coerce.number().int().min(0).max(1000).optional(),
    focusSkills: z.array(z.string().trim().max(60)).max(15).optional(),
    target: z.coerce.number().int().min(1, 'Target must be at least 1').max(500),
    currentProgress: z.coerce.number().min(0).max(500).optional(),
    startDate: optionalDateValue,
    endDate: optionalDateValue,
    weekStart: optionalDateValue,
    weekEnd: optionalDateValue,
  })
  .refine((d) => Boolean(d.endDate || d.weekEnd), {
    path: ['endDate'],
    message: 'Goal deadline is required',
  });

export const updateGoalBodySchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().max(1000).optional(),
  category: z.enum(['DSA', 'Applications', 'Skills', 'Projects', 'Learning', 'Other']).optional(),
  kind: z.enum(['auto', 'task', 'custom']).optional(),
  metric: goalMetricEnum.optional(),
  topic: z.string().trim().max(80).optional(),
  proofUrl: optionalHttpUrl.optional(),
  target: z.coerce.number().int().min(1).max(500).optional(),
  currentProgress: z.coerce.number().min(0).max(500).optional(),
  startDate: optionalDateValue,
  endDate: optionalDateValue,
  weekStart: optionalDateValue,
  weekEnd: optionalDateValue,
  status: z.enum(['Not Started', 'In Progress', 'Completed', 'Expired']).optional(),
});

export const goalWeekQuerySchema = z.object({
  week: z.string().trim().max(40).optional(),
});

export const goalTemplatesQuerySchema = z.object({
  domain: z.enum(['mern', 'data_analyst', 'java_backend', 'all', '']).optional(),
  level: z.enum(['beginner', 'intermediate', 'advanced', 'all', '']).optional(),
  kind: z.enum(['auto', 'task', '']).optional(),
  skill: z.string().trim().max(80).optional(),
});

export const acceptGoalPlanBodySchema = z.object({
  week: z.string().trim().max(40).optional(),
  templateKeys: z.array(z.string().trim().max(80)).max(20).optional(),
  targets: z.record(z.string(), z.coerce.number().int().min(1).max(500)).optional(),
  items: z
    .array(
      z.object({
        templateKey: z.string().trim().max(80).nullable().optional(),
        title: z.string().trim().max(160).optional(),
        description: z.string().max(1000).optional(),
        kind: z.enum(['auto', 'task', 'custom']).optional(),
        metric: goalMetricEnum.nullable().optional(),
        target: z.coerce.number().int().min(1).max(500).optional(),
        topic: z.string().trim().max(80).optional(),
        estimatedMinutes: z.coerce.number().int().min(0).max(1000).optional(),
        focusSkills: z.array(z.string().trim().max(60)).max(15).optional(),
        carriedOver: z.boolean().optional(),
      })
    )
    .max(20)
    .optional(),
});

export const completeTaskGoalBodySchema = z.object({
  completed: z.boolean().optional(),
  proofUrl: optionalHttpUrl.optional(),
});

// ── Activity & Readiness ──────────────────────────────────────────────────────
export const activityQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

export const readinessHistoryQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).optional(),
});

// ── Interview Prep & Mock Tests ───────────────────────────────────────────────
export const questionsQuerySchema = z.object({
  domain: domainEnum.optional(),
  topic: z.string().trim().max(80).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard', 'all', '']).optional(),
  status: z.enum(['not_started', 'practiced', 'mastered', 'needs revision', 'all', '']).optional(),
  bookmarked: z.enum(['true', 'false', '']).optional(),
});

export const questionProgressPatchSchema = z.object({
  bookmarked: z.boolean().optional(),
  confidence: z.coerce.number().int().min(1).max(5).nullable().optional(),
  status: z.enum(['not_started', 'practiced', 'mastered', 'needs revision']).optional(),
  selectedIndex: z.union([z.coerce.number().int().min(0).max(20), z.null(), z.literal('')]).optional(),
  understood: z.boolean().optional(),
  reveal: z.boolean().optional(),
});

export const startQuizBodySchema = z.object({
  topic: z.string().trim().max(80).optional(),
  count: z.coerce.number().int().min(1).max(25).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard', 'all']).optional(),
});

export const submitQuizBodySchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: objectIdSchema,
        selectedIndex: z.union([z.coerce.number().int().min(0).max(20), z.null(), z.literal('')]).optional(),
        textAnswer: z.string().max(4000).optional(),
        selfRatedConfidence: z.union([z.coerce.number().int().min(1).max(5), z.null()]).optional(),
        understood: z.boolean().optional(),
      })
    )
    .max(50),
});

export const startMockBodySchema = z.object({
  preset: z.enum(['quick_10', 'standard_30', 'domain_mix', 'round_prep', 'custom']).optional(),
  questionCount: z.coerce.number().int().min(1).max(50).optional(),
  durationMinutes: z.coerce.number().int().min(1).max(180).optional(),
  topics: z.array(z.string().trim().max(80)).max(20).optional(),
  difficultyMix: z
    .object({
      easy: z.coerce.number().min(0).max(100).optional(),
      medium: z.coerce.number().min(0).max(100).optional(),
      hard: z.coerce.number().min(0).max(100).optional(),
    })
    .optional(),
  negativeMarking: z.boolean().optional(),
  negativePenalty: z.coerce.number().min(0.05).max(1).optional(),
  sourceLabel: z.string().trim().max(120).optional(),
});

export const autosaveMockAnswerSchema = z.object({
  questionId: objectIdSchema,
  selectedIndex: z.union([z.coerce.number().int().min(0).max(20), z.null(), z.literal('')]).optional(),
  textAnswer: z.string().max(4000).optional(),
  selfRatedConfidence: z.union([z.coerce.number().int().min(1).max(5), z.null(), z.literal('')]).optional(),
  flagged: z.boolean().optional(),
  timeSpentSeconds: z.coerce.number().min(0).max(86400).optional(),
});

export const submitMockBodySchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: objectIdSchema,
        selectedIndex: z.union([z.coerce.number().int().min(0).max(20), z.null(), z.literal('')]).optional(),
        textAnswer: z.string().max(4000).optional(),
        selfRatedConfidence: z.union([z.coerce.number().int().min(1).max(5), z.null(), z.literal('')]).optional(),
        flagged: z.boolean().optional(),
        timeSpentSeconds: z.coerce.number().min(0).max(86400).optional(),
      })
    )
    .max(50)
    .optional(),
});

// ── Admin Cron ────────────────────────────────────────────────────────────────
export const adminRefreshJobsQuerySchema = z.object({
  domain: domainEnum.optional(),
});

// ── Resumes (Resume Vault) ────────────────────────────────────────────────────
export const resumeDomainEnum = z.enum(['mern', 'data_analyst', 'general'], {
  errorMap: () => ({ message: 'Domain must be mern, data_analyst, or general' }),
});

export const resumeQuerySchema = z.object({
  domain: z.enum(['mern', 'data_analyst', 'general', 'all', '']).optional(),
  search: z.string().trim().max(100).optional(),
});

export const createResumeBodySchema = z.object({
  title: z.string().trim().min(1, 'Resume title is required').max(120),
  domain: resumeDomainEnum.default('mern'),
  storageType: z.enum(['pdf', 'link'], {
    errorMap: () => ({ message: 'Storage type must be pdf or link' }),
  }),
  fileUrl: optionalHttpUrl.optional(),
  fileName: z.string().trim().max(180).optional(),
  dataBase64: z.string().max(3_200_000).optional(),
  versionLabel: z.string().trim().max(40).optional(),
  targetRole: z.string().trim().max(120).optional(),
  tags: z.union([z.array(z.string().trim().max(40)).max(15), z.string().max(400)]).optional(),
  notes: z.string().max(1500).optional(),
  isDefault: z.boolean().optional(),
});

export const updateResumeBodySchema = z.object({
  title: z.string().trim().min(1, 'Resume title is required').max(120).optional(),
  domain: resumeDomainEnum.optional(),
  storageType: z.enum(['pdf']).or(z.literal('link')).optional(),
  fileUrl: optionalHttpUrl.optional(),
  fileName: z.string().trim().max(180).optional(),
  dataBase64: z.string().max(3_200_000).optional(),
  versionLabel: z.string().trim().max(40).optional(),
  targetRole: z.string().trim().max(120).optional(),
  tags: z.union([z.array(z.string().trim().max(40)).max(15), z.string().max(400)]).optional(),
  notes: z.string().max(1500).optional(),
  isDefault: z.boolean().optional(),
});

export const analyzeResumeBodySchema = z.object({
  jobTitle: z.string().trim().max(120).optional(),
  jobDescription: z.string().trim().max(8000).optional(),
});

export const resumeAnalysesQuerySchema = z.object({
  days: z.coerce.number().int().min(7).max(365).optional(),
});

