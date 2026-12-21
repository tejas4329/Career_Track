/**
 * Zero-dependency ATS-style single-page PDF generator for CareerTrack demo resumes.
 * Produces valid PDF 1.4 documents with Helvetica typography, horizontal section rules,
 * wrapped bullet points, and exact byte-offset cross-reference tables.
 */

const PDF_PAGE_WIDTH = 612;
const PDF_PAGE_HEIGHT = 792;
const MARGIN_X = 46;
const CONTENT_WIDTH = PDF_PAGE_WIDTH - MARGIN_X * 2;

/** Escape literal parentheses, backslashes, and non-ASCII bytes for PDF string literals. */
const escapePdfText = (value) =>
  String(value || '')
    .replace(/[^\x20-\x7E]/g, (ch) => {
      if (ch === '–' || ch === '—') return '-';
      if (ch === '•') return '*';
      if (ch === '’' || ch === '‘') return "'";
      if (ch === '“' || ch === '”') return '"';
      return ' ';
    })
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');

/** Greedy word-wrap helper calibrated for standard Helvetica average glyph widths. */
const wrapText = (text, fontSize, maxWidth) => {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const avgCharWidth = fontSize * 0.49;
  const maxChars = Math.max(24, Math.floor(maxWidth / avgCharWidth));
  const lines = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
};

/**
 * Build a crisp 1-page ATS resume PDF Buffer from structured resume sections.
 * @param {object} spec
 * @returns {Buffer}
 */
export const buildDemoResumePdfBuffer = (spec) => {
  const {
    candidateName = 'Demo Candidate',
    headline = 'Software Engineer',
    contactLine = 'Bengaluru, India | demo@careertrack.dev | github.com/careertrack',
    summary = '',
    skills = [],
    experience = [],
    projects = [],
    education = [],
    certifications = [],
  } = spec;

  const ops = [];
  let y = 748;

  const drawText = (text, x, posY, fontKey, size, rgb = '0.06 0.09 0.16') => {
    ops.push('BT');
    ops.push(`/${fontKey} ${size} Tf`);
    ops.push(`${rgb} rg`);
    ops.push(`1 0 0 1 ${x.toFixed(2)} ${posY.toFixed(2)} Tm`);
    ops.push(`(${escapePdfText(text)}) Tj`);
    ops.push('ET');
  };

  const drawRule = (posY, rgb = '0.05 0.65 0.91', lineWidth = 1.0) => {
    ops.push('q');
    ops.push(`${rgb} RG`);
    ops.push(`${lineWidth} w`);
    ops.push(`${MARGIN_X} ${posY.toFixed(2)} m`);
    ops.push(`${PDF_PAGE_WIDTH - MARGIN_X} ${posY.toFixed(2)} l`);
    ops.push('S');
    ops.push('Q');
  };

  const drawSectionHeading = (title) => {
    y -= 10;
    drawText(title.toUpperCase(), MARGIN_X, y, 'F2', 9.5, '0.01 0.52 0.78');
    y -= 4;
    drawRule(y, '0.80 0.85 0.91', 0.65);
    y -= 13;
  };

  const drawBullet = (text) => {
    const wrapped = wrapText(text, 9.2, CONTENT_WIDTH - 14);
    wrapped.forEach((line, idx) => {
      if (y < 42) return;
      if (idx === 0) {
        drawText('-', MARGIN_X + 4, y, 'F2', 9.2, '0.05 0.65 0.91');
      }
      drawText(line, MARGIN_X + 14, y, 'F1', 9.2, '0.15 0.21 0.30');
      y -= 12.2;
    });
  };

  // Accent bar at top edge
  ops.push('q');
  ops.push('0.055 0.647 0.914 rg');
  ops.push(`0 ${PDF_PAGE_HEIGHT - 8} ${PDF_PAGE_WIDTH} 8 re f`);
  ops.push('Q');

  // Header
  drawText(candidateName, MARGIN_X, y, 'F2', 19, '0.06 0.09 0.16');
  y -= 16;
  drawText(headline, MARGIN_X, y, 'F2', 10.5, '0.01 0.52 0.78');
  y -= 13;
  drawText(contactLine, MARGIN_X, y, 'F1', 8.8, '0.35 0.42 0.52');
  y -= 8;
  drawRule(y, '0.055 0.647 0.914', 1.1);
  y -= 8;

  // Summary
  if (summary) {
    drawSectionHeading('Professional Summary');
    for (const line of wrapText(summary, 9.3, CONTENT_WIDTH)) {
      drawText(line, MARGIN_X, y, 'F1', 9.3, '0.15 0.21 0.30');
      y -= 12.5;
    }
  }

  // Technical Skills
  if (skills.length > 0) {
    drawSectionHeading('Technical Skills');
    for (const row of skills) {
      const label = `${row.label}: `;
      const itemsText = `${label}${row.items.join(', ')}`;
      for (const [idx, line] of wrapText(itemsText, 9.2, CONTENT_WIDTH).entries()) {
        drawText(line, MARGIN_X, y, idx === 0 ? 'F1' : 'F1', 9.2, '0.15 0.21 0.30');
        y -= 12.2;
      }
    }
  }

  // Experience
  if (experience.length > 0) {
    drawSectionHeading('Experience');
    for (const exp of experience) {
      drawText(`${exp.role}  |  ${exp.company}`, MARGIN_X, y, 'F2', 9.8, '0.06 0.09 0.16');
      drawText(exp.period, PDF_PAGE_WIDTH - MARGIN_X - 115, y, 'F1', 8.8, '0.35 0.42 0.52');
      y -= 12.5;
      for (const bullet of exp.bullets || []) {
        drawBullet(bullet);
      }
      y -= 3;
    }
  }

  // Projects
  if (projects.length > 0) {
    drawSectionHeading('Selected Engineering & Analytics Projects');
    for (const proj of projects) {
      drawText(`${proj.title}  (${proj.stack})`, MARGIN_X, y, 'F2', 9.6, '0.06 0.09 0.16');
      y -= 12.5;
      for (const bullet of proj.bullets || []) {
        drawBullet(bullet);
      }
      y -= 3;
    }
  }

  // Education & Certifications
  if (education.length > 0 || certifications.length > 0) {
    drawSectionHeading('Education & Certifications');
    for (const edu of education) {
      drawText(`${edu.degree} - ${edu.school}`, MARGIN_X, y, 'F2', 9.4, '0.06 0.09 0.16');
      drawText(edu.period, PDF_PAGE_WIDTH - MARGIN_X - 95, y, 'F1', 8.8, '0.35 0.42 0.52');
      y -= 12.5;
      if (edu.details) {
        drawText(edu.details, MARGIN_X, y, 'F1', 8.9, '0.35 0.42 0.52');
        y -= 12;
      }
    }
    for (const cert of certifications) {
      drawBullet(cert);
    }
  }

  const streamContent = `${ops.join('\n')}\n`;
  const streamLength = Buffer.byteLength(streamContent, 'utf8');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_PAGE_WIDTH} ${PDF_PAGE_HEIGHT}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n`,
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${streamLength} >>\nstream\n${streamContent}endstream\nendobj\n`,
  ];

  const header = '%PDF-1.4\n';
  let body = header;
  const offsets = [0];

  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body, 'utf8'));
    body += obj;
  }

  const xrefOffset = Buffer.byteLength(body, 'utf8');
  let xref = `xref\n0 ${objects.length + 1}\n`;
  xref += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(body + xref + trailer, 'utf8');
};

/** Build curated MERN Developer demo PDFs. */
export const buildMernPrimaryResumePdf = () =>
  buildDemoResumePdfBuffer({
    candidateName: 'Aarav Sharma (Demo Student)',
    headline: 'Full-Stack Software Engineer (MERN) | System Design & DSA Specialist',
    contactLine: 'Bengaluru, India  |  demo@careertrack.dev  |  github.com/demostudent  |  linkedin.com/in/demostudent',
    summary:
      'Final-year B.Tech Computer Science candidate with 2+ production full-stack applications, strong foundations in TypeScript/JavaScript, Node.js, MongoDB, React, and 150+ LeetCode problems solved across graphs, DP, and sliding windows.',
    skills: [
      { label: 'Languages & Core', items: ['JavaScript (ES2024)', 'TypeScript', 'Java', 'SQL', 'HTML5/CSS3'] },
      { label: 'Backend & Data', items: ['Node.js', 'Express.js', 'MongoDB (Mongoose 9)', 'Redis', 'JWT & Cookie Auth', 'Zod'] },
      { label: 'Frontend & Testing', items: ['React 19', 'Vite', 'Tailwind CSS', 'Recharts', 'Vitest', 'Jest', 'Supertest', 'Docker'] },
    ],
    experience: [
      {
        role: 'Software Engineering Intern (Backend & Platform)',
        company: 'CloudScale FinTech Labs',
        period: 'May 2026 - Jul 2026',
        bullets: [
          'Architected Express + MongoDB webhook ingestion pipeline handling 18k+ daily events with p95 latency under 42ms using compound indexes.',
          'Implemented cookie-only JWT rotation with tokenVersion revocation and strict Origin CSRF enforcement, passing external security audit.',
          'Built automated Jest + MongoMemoryServer integration suite covering 30+ API workflows, cutting regression bugs by 60%.',
        ],
      },
    ],
    projects: [
      {
        title: 'CareerTrack - Placement Readiness & Analytics SaaS',
        stack: 'React, Node.js, Express, MongoDB, Tailwind CSS',
        bullets: [
          'Engineered weighted placement readiness engine across DSA sheets, portfolio checklists, job pipelines, and skill self-calibrations.',
          'Built Resume Vault supporting %PDF- magic-byte validated uploads, domain defaults, and application round notifications.',
        ],
      },
      {
        title: 'DevBlog - High-Speed SSR Markdown Publishing Platform',
        stack: 'Next.js, MDX, Tailwind CSS, Vercel',
        bullets: [
          'Achieved 99 Lighthouse performance via static MDX compilation, optimistic UI mutations, and accessible dark/light themes.',
        ],
      },
    ],
    education: [
      {
        degree: 'B.Tech in Computer Science & Engineering',
        school: 'National Institute of Technology',
        period: '2023 - 2027',
        details: 'CGPA: 9.12 / 10.0  |  Coursework: Data Structures, DBMS, Operating Systems, Distributed Systems',
      },
    ],
    certifications: [
      'Meta Back-End Developer Professional Certificate (Coursera) | MongoDB for JavaScript Developers (MongoDB University)',
    ],
  });

export const buildMernBackendResumePdf = () =>
  buildDemoResumePdfBuffer({
    candidateName: 'Aarav Sharma (Demo Student)',
    headline: 'Backend & Distributed Systems Engineer | Node.js, MongoDB, API Security',
    contactLine: 'Bengaluru, India  |  demo@careertrack.dev  |  github.com/demostudent  |  linkedin.com/in/demostudent',
    summary:
      'Backend-focused engineering student specializing in resilient REST APIs, database schema indexing, graceful server draining, concurrency control, and automated contract testing.',
    skills: [
      { label: 'Backend Stack', items: ['Node.js 22', 'Express 4', 'MongoDB 8', 'Mongoose 9', 'Docker', 'Nginx'] },
      { label: 'Security & Reliability', items: ['JWT tokenVersion Revocation', 'CSRF Origin Guards', 'Express Rate Limit', 'Zod Validation', 'SIGTERM Draining'] },
      { label: 'DSA & CS Fundamentals', items: ['Graphs', 'Dynamic Programming', 'Concurrency Locks', 'Indexing', 'Caching'] },
    ],
    experience: [
      {
        role: 'Software Engineering Intern (Core API Team)',
        company: 'CloudScale FinTech Labs',
        period: 'May 2026 - Jul 2026',
        bullets: [
          'Eliminated duplicate plan-creation race conditions using deterministic per-user serialization queues and compound unique MongoDB indexes.',
          'Implemented bounded HTTP keep-alive draining and Cache-Control: no-store middleware across 70+ authenticated endpoints.',
        ],
      },
    ],
    projects: [
      {
        title: 'Production Express + MongoDB Starter & Load Benchmark Suite',
        stack: 'Node.js, Express, MongoDB, Docker, Jest, Supertest',
        bullets: [
          'Designed multi-tier rate limiting, timing-safe SHA-256 cron authentication, and zero-downtime shutdown orchestration.',
        ],
      },
      {
        title: 'Real-Time Collaborative Chat & Presence Engine',
        stack: 'Socket.io, Node.js, MongoDB, Redis Pub/Sub',
        bullets: [
          'Supported 500+ concurrent WebSocket rooms with cursor-paginated history queries and idempotent message delivery.',
        ],
      },
    ],
    education: [
      {
        degree: 'B.Tech in Computer Science & Engineering',
        school: 'National Institute of Technology',
        period: '2023 - 2027',
        details: 'CGPA: 9.12 / 10.0  |  Knight on LeetCode (Top 5%)  |  Published REST Security Reference',
      },
    ],
  });

/** Build curated Data Analyst demo PDFs. */
export const buildAnalystPrimaryResumePdf = () =>
  buildDemoResumePdfBuffer({
    candidateName: 'Ananya Verma (Demo Analyst)',
    headline: 'Data Analyst & Business Intelligence Engineer | SQL, Power BI, Python (pandas)',
    contactLine: 'Hyderabad, India  |  analyst@careertrack.dev  |  github.com/demoanalyst  |  linkedin.com/in/demoanalyst',
    summary:
      'Detail-driven Data & BI Analyst skilled in translating 100k+ row datasets into executive dashboards, star-schema SQL warehouses, cohort retention diagnostics, and KPI automation.',
    skills: [
      { label: 'SQL & Warehousing', items: ['Window Functions (RANK, LEAD/LAG)', 'CTEs', 'Star Schema Modeling', 'Query Optimization', 'BigQuery / PostgreSQL'] },
      { label: 'BI & Visualization', items: ['Power BI (DAX, Row-Level Security)', 'Tableau', 'Excel (Power Query, Pivot Tables)', 'Streamlit'] },
      { label: 'Python & Statistics', items: ['pandas', 'NumPy', 'scikit-learn', 'A/B Testing', 'ANOVA', 'Cohort & Churn Modeling'] },
    ],
    experience: [
      {
        role: 'Business Intelligence & Analytics Intern',
        company: 'FinPulse Commerce Analytics',
        period: 'May 2026 - Jul 2026',
        bullets: [
          'Built executive Power BI gross-margin dashboard across 12 sales territories using DAX time-intelligence measures, saving 9 hrs/week of manual reporting.',
          'Refactored multi-join SQL ETL queries with partitioned CTEs, reducing daily reporting runtime from 14 minutes to 95 seconds.',
          'Uncovered 18% checkout drop-off segment via funnel & cohort analysis in Python, informing a UX fix that lifted conversion by +4.3%.',
        ],
      },
    ],
    projects: [
      {
        title: 'E-Commerce Customer Retention & Churn Prediction',
        stack: 'Python (pandas), SQL, Logistic Regression, Streamlit',
        bullets: [
          'Cleaned 50,000+ raw order logs using IQR outlier trimming and built cohort matrices identifying top 3 churn predictors.',
        ],
      },
      {
        title: 'Healthcare Patient Wait-Time & Capacity Optimization',
        stack: 'Python, Hypothesis Testing, ANOVA, Power BI',
        bullets: [
          'Analyzed ER intake timestamps across 4 clinics, modeling staffing shifts that projected a 22% wait-time reduction.',
        ],
      },
    ],
    education: [
      {
        degree: 'B.Tech in Data Science & Engineering',
        school: 'Indian Institute of Information Technology',
        period: '2023 - 2027',
        details: 'CGPA: 9.05 / 10.0  |  SQL 30 & LeetCode Database Top Performer',
      },
    ],
    certifications: [
      'Microsoft Certified: Power BI Data Analyst Associate (PL-300) | Google Advanced Data Analytics Certificate',
    ],
  });

export const buildAnalystProductResumePdf = () =>
  buildDemoResumePdfBuffer({
    candidateName: 'Ananya Verma (Demo Analyst)',
    headline: 'Product & Growth Analytics Specialist | Experimentation, Funnels & Metrics',
    contactLine: 'Hyderabad, India  |  analyst@careertrack.dev  |  github.com/demoanalyst  |  linkedin.com/in/demoanalyst',
    summary:
      'Product-minded analyst focused on activation funnels, A/B experimentation design, user segmentation, and translating telemetry into actionable product roadmap decisions.',
    skills: [
      { label: 'Experimentation', items: ['A/B Test Sizing', 'Hypothesis Testing', 'Confidence Intervals', 'Retention Cohorts', 'North Star Metrics'] },
      { label: 'Query & Transform', items: ['Advanced SQL', 'Python (pandas, SciPy)', 'JSON Telemetry Parsing', 'Data Quality Audits'] },
      { label: 'Storytelling', items: ['Power BI', 'Executive Memos', 'Root-Cause Trees', 'Streamlit Dashboards'] },
    ],
    experience: [
      {
        role: 'Product Analytics Intern',
        company: 'FinPulse Commerce Analytics',
        period: 'May 2026 - Jul 2026',
        bullets: [
          'Designed experiment scorecard monitoring D7/D30 retention and guardrails for 120k monthly active shoppers.',
          'Automated anomaly alerts in Python flagging funnel conversion drops within 2 hours of release.',
        ],
      },
    ],
    projects: [
      {
        title: 'Streaming Subscription Conversion & Trial-to-Paid Funnel Study',
        stack: 'SQL Window Functions, Python, Cohort Analysis',
        bullets: [
          'Segmented trial users by Day-1 activation depth; identified key playlist action driving 2.6x paid retention.',
        ],
      },
    ],
    education: [
      {
        degree: 'B.Tech in Data Science & Engineering',
        school: 'Indian Institute of Information Technology',
        period: '2023 - 2027',
        details: 'CGPA: 9.05 / 10.0  |  Lead Coordinator, Campus Analytics Society',
      },
    ],
  });
