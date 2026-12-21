import zlib from 'zlib';

const DOMAIN_BENCHMARKS = {
  mern: [
    'React',
    'Node.js',
    'Express',
    'MongoDB',
    'JavaScript',
    'TypeScript',
    'REST API',
    'JWT',
    'System Design',
    'DSA',
    'Docker',
    'Redis',
    'Tailwind CSS',
    'Git',
    'Jest',
  ],
  data_analyst: [
    'SQL',
    'Python',
    'pandas',
    'Power BI',
    'Excel',
    'Tableau',
    'Statistics',
    'DAX',
    'A/B Testing',
    'Window Functions',
    'Data Cleaning',
    'ETL',
    'Star Schema',
    'Cohort Analysis',
  ],
  general: [
    'JavaScript',
    'Python',
    'SQL',
    'React',
    'Node.js',
    'Git',
    'REST API',
    'System Design',
    'DSA',
    'Docker',
    'Testing',
  ],
};

const CANONICAL_SKILLS = [
  { label: 'React', pattern: /\breact(?:\.?js|native|\s*19)?\b/i },
  { label: 'Node.js', pattern: /\bnode(?:\.?js)?\b/i },
  { label: 'Express', pattern: /\bexpress(?:\.?js)?\b/i },
  { label: 'MongoDB', pattern: /\bmongo(?:db|ose)?\b/i },
  { label: 'JavaScript', pattern: /\b(?:javascript|js|es20\d{2})\b/i },
  { label: 'TypeScript', pattern: /\btypescript\b/i },
  { label: 'Next.js', pattern: /\bnext(?:\.?js)?\b/i },
  { label: 'Tailwind CSS', pattern: /\btailwind(?:\s*css)?\b/i },
  { label: 'REST API', pattern: /\brest(?:ful)?\s*apis?\b|\bapi\s*design\b/i },
  { label: 'GraphQL', pattern: /\bgraphql\b/i },
  { label: 'JWT', pattern: /\bjwt\b|\bcsrf\b|\boauth\b/i },
  { label: 'Redis', pattern: /\bredis\b|\bcaching\b/i },
  { label: 'Docker', pattern: /\bdocker\b|\bcontainers?\b/i },
  { label: 'Kubernetes', pattern: /\bkubernetes\b|\bk8s\b/i },
  { label: 'AWS', pattern: /\baws\b|\bec2\b|\bs3\b|\bcloud\b/i },
  { label: 'CI/CD', pattern: /\bci\/cd\b|\bgithub\s*actions\b/i },
  { label: 'System Design', pattern: /\bsystem\s*design\b|\bdistributed\s*systems\b|\blld\b|\bhld\b/i },
  { label: 'DSA', pattern: /\bdsa\b|\bdata\s*structures\b|\balgorithms\b|\bleetcode\b/i },
  { label: 'Jest', pattern: /\bjest\b|\bsupertest\b|\bvitest\b|\btesting\b/i },
  { label: 'Git', pattern: /\bgit\b|\bgithub\b/i },
  { label: 'SQL', pattern: /\bsql\b|\bpostgresql\b|\bmysql\b|\bbigquery\b/i },
  { label: 'Window Functions', pattern: /\bwindow\s*functions?\b|\bdense_rank\b|\blead\b|\blag\b|\bctes?\b/i },
  { label: 'Python', pattern: /\bpython\b/i },
  { label: 'pandas', pattern: /\bpandas\b|\bnumpy\b|\bscipy\b/i },
  { label: 'Power BI', pattern: /\bpower\s*bi\b/i },
  { label: 'DAX', pattern: /\bdax\b/i },
  { label: 'Tableau', pattern: /\btableau\b/i },
  { label: 'Excel', pattern: /\bexcel\b|\bpivot\s*tables?\b|\bpower\s*query\b/i },
  { label: 'Statistics', pattern: /\bstatistics\b|\bhypothesis\s*testing\b|\banova\b|\bregression\b/i },
  { label: 'A/B Testing', pattern: /\ba\/b\s*test(?:ing)?\b|\bexperimentation\b/i },
  { label: 'Data Cleaning', pattern: /\bdata\s*clean(?:ing|sing)\b|\biqr\b|\bdeduplication\b/i },
  { label: 'ETL', pattern: /\betl\b|\bdata\s*pipelines?\b|\bwarehousing\b/i },
  { label: 'Star Schema', pattern: /\bstar\s*schema\b|\bdata\s*model(?:ing)?\b/i },
  { label: 'Cohort Analysis', pattern: /\bcohort\b|\bchurn\b|\bretention\b|\bfunnel\b/i },
  { label: 'Streamlit', pattern: /\bstreamlit\b/i },
  { label: 'Java', pattern: /\bjava\b/i },
  { label: 'Socket.io', pattern: /\bsocket\.?io\b|\bwebsockets?\b/i },
];

const ACTION_VERBS = [
  'architected',
  'built',
  'engineered',
  'designed',
  'implemented',
  'optimized',
  'reduced',
  'achieved',
  'analyzed',
  'automated',
  'eliminated',
  'delivered',
  'modeled',
  'developed',
  'refactored',
  'uncovered',
  'quantified',
  'improved',
];

const unescapePdfLiteral = (str) =>
  str
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\')
    .replace(/\\n/g, ' ')
    .replace(/\\r/g, ' ')
    .replace(/\\t/g, ' ');

const extractPdfStringOps = (source) => {
  const parts = [];
  const tjRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
  let match;
  while ((match = tjRegex.exec(source)) !== null) {
    const cleaned = unescapePdfLiteral(match[1]).trim();
    if (cleaned) parts.push(cleaned);
  }

  const tjArrayRegex = /\[([^\]]+)\]\s*TJ/g;
  while ((match = tjArrayRegex.exec(source)) !== null) {
    const innerRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
    let innerMatch;
    const chunk = [];
    while ((innerMatch = innerRegex.exec(match[1])) !== null) {
      chunk.push(unescapePdfLiteral(innerMatch[1]));
    }
    const joined = chunk.join('').trim();
    if (joined) parts.push(joined);
  }

  return parts.join(' ');
};

/**
 * Extract readable text from a PDF Buffer (supports uncompressed & FlateDecode streams).
 * @param {Buffer|null} buffer
 * @returns {string}
 */
export const extractPdfText = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) return '';
  const raw = buffer.toString('latin1');
  const extracted = [];

  const direct = extractPdfStringOps(raw);
  if (direct) extracted.push(direct);

  // Also inspect stream blocks (handling FlateDecode when present)
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let sMatch;
  while ((sMatch = streamRegex.exec(raw)) !== null) {
    const chunkBuf = Buffer.from(sMatch[1], 'latin1');
    try {
      const inflated = zlib.inflateSync(chunkBuf).toString('latin1');
      const text = extractPdfStringOps(inflated);
      if (text) extracted.push(text);
    } catch {
      try {
        const rawInflated = zlib.inflateRawSync(chunkBuf).toString('latin1');
        const text = extractPdfStringOps(rawInflated);
        if (text) extracted.push(text);
      } catch {
        // Already checked raw stream above or binary image/font stream
      }
    }
  }

  return extracted
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
};

/**
 * Extract target keywords either from a pasted Job Description or the domain benchmark.
 */
export const extractJobKeywords = (jobDescription = '', domain = 'mern') => {
  const jdText = String(jobDescription || '').trim();
  const benchmark = DOMAIN_BENCHMARKS[domain] || DOMAIN_BENCHMARKS.mern;

  if (!jdText) {
    return {
      keywords: benchmark.slice(0, 10),
      keywordSource: 'domain_benchmark',
    };
  }

  const matched = [];
  for (const skill of CANONICAL_SKILLS) {
    if (skill.pattern.test(jdText)) {
      matched.push(skill.label);
    }
  }

  if (matched.length >= 3) {
    return {
      keywords: matched.slice(0, 16),
      keywordSource: 'job_description',
    };
  }

  // Supplement sparse JDs with top domain benchmark keywords not yet included
  const combined = [...matched];
  for (const bk of benchmark) {
    if (!combined.includes(bk)) combined.push(bk);
    if (combined.length >= 8) break;
  }

  return {
    keywords: combined,
    keywordSource: matched.length > 0 ? 'job_description' : 'domain_benchmark',
  };
};

const skillMatchesCorpus = (label, corpus) => {
  const entry = CANONICAL_SKILLS.find((s) => s.label.toLowerCase() === label.toLowerCase());
  if (entry) return entry.pattern.test(corpus);
  return corpus.toLowerCase().includes(label.toLowerCase());
};

/**
 * Run deterministic ATS compatibility evaluation on a Resume Vault record.
 * @param {object} resumeDoc
 * @param {{ jobTitle?: string, jobDescription?: string }} options
 */
export const analyzeResumeCompatibility = (resumeDoc, options = {}) => {
  const jobTitle = String(options.jobTitle || '').trim();
  const jobDescription = String(options.jobDescription || '').trim();
  const domain = resumeDoc.domain || 'mern';

  const pdfText =
    resumeDoc.storageType === 'pdf' && Buffer.isBuffer(resumeDoc.fileData)
      ? extractPdfText(resumeDoc.fileData)
      : '';

  const wordCount = pdfText ? pdfText.split(/\s+/).filter(Boolean).length : 0;
  const extractionMode = wordCount >= 15 ? 'pdf_text' : 'metadata_only';

  const metadataText = [
    resumeDoc.title,
    resumeDoc.targetRole,
    Array.isArray(resumeDoc.tags) ? resumeDoc.tags.join(' ') : '',
    resumeDoc.notes,
    resumeDoc.fileName,
  ]
    .filter(Boolean)
    .join(' ');

  const corpus = `${pdfText} ${metadataText}`.trim();

  // 1. Keyword Matching
  const { keywords, keywordSource } = extractJobKeywords(
    jobDescription || jobTitle || resumeDoc.targetRole,
    domain
  );

  const matchedKeywords = [];
  const missingKeywords = [];
  for (const kw of keywords) {
    if (skillMatchesCorpus(kw, corpus)) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  const keywordRatio = keywords.length > 0 ? matchedKeywords.length / keywords.length : 1;
  const keywordScore = Math.round(Math.min(100, keywordRatio * 100));

  // 2. ATS Structure & Quality Checks
  const hasContactLinks = /@|github\.com|linkedin\.com|https?:\/\//i.test(corpus) || Boolean(resumeDoc.fileUrl);
  const hasSections =
    extractionMode === 'pdf_text'
      ? /(summary|skills|experience|projects|education)/i.test(pdfText)
      : Boolean(resumeDoc.targetRole && (resumeDoc.tags || []).length >= 2);
  const hasSkillTags = Array.isArray(resumeDoc.tags) && resumeDoc.tags.length >= 3;
  const conciseFormat =
    resumeDoc.storageType === 'pdf'
      ? (resumeDoc.fileSize || 0) > 0 && (resumeDoc.fileSize || 0) <= 1500 * 1024
      : Boolean(resumeDoc.fileUrl);
  const hasRoleAlignment = Boolean(
    resumeDoc.targetRole &&
      (!jobTitle ||
        resumeDoc.targetRole.toLowerCase().includes(jobTitle.toLowerCase().split(' ')[0]) ||
        keywordRatio >= 0.5)
  );

  const qualityChecks = [
    {
      label: 'Contact & Portfolio Links',
      passed: hasContactLinks,
      detail: hasContactLinks
        ? 'Email, GitHub, LinkedIn, or hosted URL detected.'
        : 'Include GitHub/LinkedIn links in your resume header or vault notes.',
    },
    {
      label: extractionMode === 'pdf_text' ? 'Standard ATS Sections' : 'Vault Role & Tag Coverage',
      passed: hasSections,
      detail: hasSections
        ? extractionMode === 'pdf_text'
          ? 'Core sections (Summary, Skills, Experience/Projects, Education) detected.'
          : 'Target role and structured tags are configured cleanly.'
        : 'Ensure Summary, Skills, Experience, Projects, and Education headings are clear.',
    },
    {
      label: 'Skill Tag Completeness',
      passed: hasSkillTags,
      detail: hasSkillTags
        ? `${resumeDoc.tags.length} indexed technical skill tags in vault.`
        : 'Add at least 3 skill tags for better role matching.',
    },
    {
      label: 'Concise Single-File Format',
      passed: conciseFormat,
      detail: conciseFormat
        ? resumeDoc.storageType === 'pdf'
          ? 'Lightweight PDF under 1.5 MB ensures clean ATS parsing.'
          : 'Accessible external link configured.'
        : 'Keep PDF uploads concise (< 1.5 MB) and single-column.',
    },
    {
      label: 'Target Role Alignment',
      passed: hasRoleAlignment,
      detail: hasRoleAlignment
        ? 'Resume target role aligns with the analyzed role/domain.'
        : 'Update resume target role or tailor bullets toward this job title.',
    },
  ];

  const passedCount = qualityChecks.filter((c) => c.passed).length;
  const qualityScore = Math.round((passedCount / qualityChecks.length) * 100);

  // 3. Impact & Action Verbs
  const metricMatches = corpus.match(/\b\d+(?:\.\d+)?%|\b\d+x\b|\b\d+k?\+|\b\d+\s*(?:ms|mins?|hrs?|seconds?)\b/gi) || [];
  const verbCount = ACTION_VERBS.filter((verb) => new RegExp(`\\b${verb}\\b`, 'i').test(corpus)).length;
  const metricPts = Math.min(55, metricMatches.length * 14);
  const verbPts = Math.min(45, verbCount * 9);
  const impactScore =
    extractionMode === 'pdf_text'
      ? Math.round(Math.min(100, metricPts + verbPts))
      : Math.round(Math.min(90, 40 + metricPts * 0.5 + verbPts * 0.5 + (hasSkillTags ? 15 : 0)));

  // Weighted final compatibility score
  const overallScore = Math.round(keywordScore * 0.5 + qualityScore * 0.25 + impactScore * 0.25);

  // Suggestions
  const suggestions = [];
  if (missingKeywords.length > 0) {
    suggestions.push(
      `Add missing priority keywords to your skills/projects bullets: ${missingKeywords.slice(0, 5).join(', ')}.`
    );
  }
  if (metricMatches.length < 3) {
    suggestions.push(
      'Quantify 2-3 more project or internship outcomes with numbers (e.g., latency %, query speedup, users served).'
    );
  }
  if (verbCount < 3) {
    suggestions.push(
      'Start bullet points with strong engineering verbs like Engineered, Architected, Optimized, or Automated.'
    );
  }
  if (!hasContactLinks) {
    suggestions.push('Include clickable GitHub, LinkedIn, or portfolio URLs for faster recruiter screening.');
  }
  if (suggestions.length === 0) {
    suggestions.push(
      'Strong domain compatibility! Double-check that your top 2 projects highlight the exact stack required in this JD.'
    );
  }

  return {
    overallScore,
    keywordScore,
    qualityScore,
    impactScore,
    matchedKeywords,
    missingKeywords,
    qualityChecks,
    suggestions: suggestions.slice(0, 4),
    extractionMode,
    keywordSource,
    jobTitle: jobTitle || resumeDoc.targetRole || 'General Role Benchmark',
    jobDescriptionSnippet: jobDescription.slice(0, 500),
  };
};

/**
 * Compute aggregate analytics summary & trend points for Resume Vault.
 */
export const computeAnalysisAnalytics = (analyses = [], resumes = [], days = 90) => {
  const cutoff = new Date();
  cutoff.setUTCDate(cutoff.getUTCDate() - days);

  const inWindow = [...analyses]
    .filter((a) => new Date(a.analyzedAt || a.createdAt) >= cutoff)
    .sort((a, b) => new Date(a.analyzedAt || a.createdAt) - new Date(b.analyzedAt || b.createdAt));

  const distinctAnalyzedResumes = new Set(analyses.map((a) => String(a.resumeId))).size;

  const avgCompatibility =
    inWindow.length > 0
      ? Math.round(inWindow.reduce((sum, a) => sum + (a.overallScore || 0), 0) / inWindow.length)
      : analyses.length > 0
      ? Math.round(analyses.reduce((sum, a) => sum + (a.overallScore || 0), 0) / analyses.length)
      : 0;

  let improvementDelta = 0;
  if (inWindow.length >= 2) {
    improvementDelta = inWindow[inWindow.length - 1].overallScore - inWindow[0].overallScore;
  }

  const trend = inWindow.map((a) => ({
    _id: a._id,
    date: a.analyzedAt || a.createdAt,
    label: new Date(a.analyzedAt || a.createdAt).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    }),
    score: a.overallScore,
    resumeTitle: a.resumeTitle,
    jobTitle: a.jobTitle,
  }));

  return {
    totalResumes: resumes.length,
    analyzedCount: distinctAnalyzedResumes,
    totalRuns: analyses.length,
    avgCompatibility,
    improvementDelta,
    trend,
  };
};
