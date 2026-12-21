import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizePdfFilename,
  normalizeTags,
  parsePdfBase64,
} from '../controllers/resumeController.js';
import { createResumeBodySchema } from '../validators/schemas.js';
import { MAX_RESUME_PDF_BYTES } from '../config/limits.js';
import {
  buildMernPrimaryResumePdf,
  buildMernBackendResumePdf,
  buildAnalystPrimaryResumePdf,
  buildAnalystProductResumePdf,
} from './demoResumePdf.js';
import {
  extractPdfText,
  extractJobKeywords,
  analyzeResumeCompatibility,
  computeAnalysisAnalytics,
} from './resumeAtsService.js';

test('sanitizePdfFilename strips unsafe path segments and ensures .pdf extension', () => {
  assert.equal(sanitizePdfFilename('../../secret\\MERN Resume?.pdf'), 'MERN Resume_.pdf');
  assert.equal(sanitizePdfFilename('Data Analyst CV'), 'Data Analyst CV.pdf');
  assert.equal(sanitizePdfFilename(''), 'resume.pdf');
});

test('normalizeTags accepts arrays or CSV strings, trims, deduplicates, and caps at 15', () => {
  assert.deepEqual(normalizeTags('React, Node.js, React,  SQL '), ['React', 'Node.js', 'SQL']);
  assert.deepEqual(normalizeTags(['ATS', 'ATS', '']), ['ATS']);
  const many = Array.from({ length: 20 }, (_, i) => `Tag-${i}`);
  assert.equal(normalizeTags(many).length, 15);
});

test('parsePdfBase64 accepts valid %PDF- payloads and rejects spoofed or oversized files', () => {
  const validPdfB64 = `data:application/pdf;base64,${Buffer.from('%PDF-1.4\n1 0 obj\n%%EOF').toString('base64')}`;
  const valid = parsePdfBase64(validPdfB64);
  assert.ok(Buffer.isBuffer(valid.buffer));
  assert.equal(valid.buffer.subarray(0, 5).toString('ascii'), '%PDF-');

  const spoofedPngB64 = `data:application/pdf;base64,${Buffer.from('\x89PNG\r\n\x1a\nfake').toString('base64')}`;
  assert.match(parsePdfBase64(spoofedPngB64).error, /valid PDF document/);

  const wrongDataMime = `data:text/html;base64,${Buffer.from('%PDF-1.4').toString('base64')}`;
  assert.match(parsePdfBase64(wrongDataMime).error, /Only PDF files/);

  const oversized = Buffer.alloc(MAX_RESUME_PDF_BYTES + 1, 0x41);
  oversized.write('%PDF-', 0, 'ascii');
  assert.match(parsePdfBase64(oversized.toString('base64')).error, /2 MB/);

  assert.match(parsePdfBase64('').error, /required/);
});

test('createResumeBodySchema validates domains, storageType, and external URL format', () => {
  const validLink = createResumeBodySchema.safeParse({
    title: 'Data Analyst CV',
    domain: 'data_analyst',
    storageType: 'link',
    fileUrl: 'https://drive.google.com/file/d/123',
  });
  assert.equal(validLink.success, true);

  const invalidDomain = createResumeBodySchema.safeParse({
    title: 'Bad Domain',
    domain: 'rust',
    storageType: 'link',
    fileUrl: 'https://example.com/cv.pdf',
  });
  assert.equal(invalidDomain.success, false);

  const invalidUrl = createResumeBodySchema.safeParse({
    title: 'JS Url',
    domain: 'mern',
    storageType: 'link',
    fileUrl: 'javascript:alert(1)',
  });
  assert.equal(invalidUrl.success, false);
});

test('demoResumePdf builders generate valid single-page ATS PDF 1.4 documents under 2 MB', () => {
  const builders = [
    { fn: buildMernPrimaryResumePdf, keyword: 'CareerTrack' },
    { fn: buildMernBackendResumePdf, keyword: 'Distributed Systems' },
    { fn: buildAnalystPrimaryResumePdf, keyword: 'Business Intelligence' },
    { fn: buildAnalystProductResumePdf, keyword: 'Experimentation' },
  ];

  for (const { fn, keyword } of builders) {
    const buf = fn();
    assert.ok(Buffer.isBuffer(buf));
    assert.ok(buf.length > 1000 && buf.length <= MAX_RESUME_PDF_BYTES);
    const text = buf.toString('utf8');
    assert.equal(text.startsWith('%PDF-1.4\n'), true);
    assert.ok(text.includes('\nxref\n'));
    assert.ok(text.includes('\nstartxref\n'));
    assert.equal(text.trimEnd().endsWith('%%EOF'), true);
    assert.ok(text.includes(keyword));
  }
});

test('resumeAtsService extracts text from generated PDFs, matches JD keywords, and computes summary analytics', () => {
  const mernPdf = buildMernPrimaryResumePdf();
  const extracted = extractPdfText(mernPdf);
  assert.ok(extracted.includes('CareerTrack'));
  assert.ok(extracted.includes('Node.js'));

  const jd = 'Looking for a Full Stack Engineer with React, Node.js, MongoDB, Express, TypeScript, and Kubernetes.';
  const { keywords, keywordSource } = extractJobKeywords(jd, 'mern');
  assert.equal(keywordSource, 'job_description');
  assert.ok(keywords.includes('React'));
  assert.ok(keywords.includes('Kubernetes'));

  const result = analyzeResumeCompatibility(
    {
      title: 'MERN Full-Stack Master Resume',
      domain: 'mern',
      storageType: 'pdf',
      fileSize: mernPdf.length,
      fileData: mernPdf,
      targetRole: 'Software Engineer / Full-Stack (MERN)',
      tags: ['React', 'Node.js', 'MongoDB', 'TypeScript'],
      notes: '1-page full-stack resume',
    },
    { jobTitle: 'Full Stack Software Engineer', jobDescription: jd }
  );

  assert.equal(result.extractionMode, 'pdf_text');
  assert.ok(result.matchedKeywords.includes('React'));
  assert.ok(result.missingKeywords.includes('Kubernetes'));
  assert.ok(result.overallScore >= 60 && result.overallScore <= 100);
  assert.equal(result.qualityChecks.length, 5);
  assert.ok(result.suggestions.length >= 1);

  const summary = computeAnalysisAnalytics(
    [
      { _id: 'a1', resumeId: 'r1', resumeTitle: 'R1', jobTitle: 'Role 1', overallScore: 70, analyzedAt: new Date(Date.now() - 10 * 86400000) },
      { _id: 'a2', resumeId: 'r1', resumeTitle: 'R1', jobTitle: 'Role 2', overallScore: 88, analyzedAt: new Date() },
    ],
    [{ _id: 'r1' }, { _id: 'r2' }],
    90
  );
  assert.equal(summary.totalResumes, 2);
  assert.equal(summary.analyzedCount, 1);
  assert.equal(summary.avgCompatibility, 79);
  assert.equal(summary.improvementDelta, 18);
  assert.equal(summary.trend.length, 2);
});
