import mongoose from 'mongoose';
import Resume from '../models/Resume.js';
import ResumeAnalysis from '../models/ResumeAnalysis.js';
import Application from '../models/Application.js';
import { logActivity } from '../utils/createActivity.js';
import {
  analyzeResumeCompatibility,
  computeAnalysisAnalytics,
} from '../services/resumeAtsService.js';
import {
  USER_RESOURCE_LIMITS,
  MAX_RESUME_PDF_BYTES,
  checkUserResourceLimit,
} from '../config/limits.js';

const escapeRegex = (s = '') => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const sanitizePdfFilename = (rawName = 'resume.pdf') => {
  const leaf = String(rawName || 'resume.pdf')
    .split(/[/\\]/)
    .filter(Boolean)
    .pop();
  const base = (leaf || 'resume.pdf')
    .replace(/\.\.+/g, '.')
    .replace(/[^\w.\- ]+/g, '_')
    .trim();
  const stripped = base.replace(/^_+/, '') || 'resume';
  return stripped.toLowerCase().endsWith('.pdf') ? stripped : `${stripped}.pdf`;
};

export const normalizeTags = (rawTags) => {
  if (!rawTags) return [];
  const arr = Array.isArray(rawTags) ? rawTags : String(rawTags).split(',');
  return Array.from(
    new Set(
      arr
        .map((t) => String(t).trim())
        .filter(Boolean)
        .slice(0, 15)
    )
  );
};

export const parsePdfBase64 = (rawBase64) => {
  if (typeof rawBase64 !== 'string' || !rawBase64.trim()) {
    return { error: 'PDF file content is required for uploaded resumes.' };
  }

  let base64Payload = rawBase64.trim();
  if (base64Payload.startsWith('data:')) {
    const commaIdx = base64Payload.indexOf(',');
    if (commaIdx === -1) {
      return { error: 'Malformed PDF data URL.' };
    }
    const header = base64Payload.slice(5, commaIdx).toLowerCase();
    if (!header.startsWith('application/pdf')) {
      return { error: 'Only PDF files are supported in Resume Vault.' };
    }
    base64Payload = base64Payload.slice(commaIdx + 1);
  }

  const normalized = base64Payload.replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(normalized) || normalized.length % 4 !== 0) {
    return { error: 'Invalid base64 encoding for PDF file.' };
  }

  const buffer = Buffer.from(normalized, 'base64');
  if (buffer.length === 0) {
    return { error: 'Uploaded PDF file is empty.' };
  }
  if (buffer.length > MAX_RESUME_PDF_BYTES) {
    return { error: 'PDF file exceeds the 2 MB size limit.' };
  }
  if (buffer.length < 5 || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    return { error: 'Uploaded file does not appear to be a valid PDF document.' };
  }

  return { buffer };
};

const toPublicResume = (doc) => {
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete plain.fileData;
  return plain;
};

// @desc    Get all resumes for authenticated user (optional domain/search filter)
// @route   GET /api/resumes
// @access  Private
export const getResumes = async (req, res, next) => {
  try {
    const { domain, search } = req.query;
    const query = { userId: req.user._id };

    if (domain && domain !== 'all') {
      query.domain = domain;
    }

    if (search) {
      const safe = escapeRegex(search);
      query.$or = [
        { title: { $regex: safe, $options: 'i' } },
        { targetRole: { $regex: safe, $options: 'i' } },
        { notes: { $regex: safe, $options: 'i' } },
        { tags: { $elemMatch: { $regex: safe, $options: 'i' } } },
      ];
    }

    const resumes = await Resume.find(query)
      .select('-fileData')
      .sort({ isDefault: -1, updatedAt: -1 })
      .lean();

    return res.json({
      success: true,
      count: resumes.length,
      data: resumes,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a resume entry (uploaded PDF or external link)
// @route   POST /api/resumes
// @access  Private
export const createResume = async (req, res, next) => {
  try {
    const limitErr = await checkUserResourceLimit(
      Resume,
      req.user._id,
      USER_RESOURCE_LIMITS.resumes,
      'vault resumes'
    );
    if (limitErr) {
      return res.status(limitErr.status).json({ success: false, message: limitErr.message });
    }

    const {
      title,
      domain = 'mern',
      storageType,
      fileUrl = '',
      fileName = '',
      dataBase64 = '',
      versionLabel = 'v1',
      targetRole = '',
      tags,
      notes = '',
      isDefault,
    } = req.body;

    let cleanUrl = '';
    let cleanFileName = '';
    let mimeType = '';
    let fileSize = 0;
    let fileData = null;

    if (storageType === 'link') {
      if (!fileUrl || !fileUrl.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a resume link URL (http:// or https://).',
        });
      }
      cleanUrl = fileUrl.trim();
    } else {
      const parsed = parsePdfBase64(dataBase64);
      if (parsed.error) {
        return res.status(400).json({ success: false, message: parsed.error });
      }
      fileData = parsed.buffer;
      fileSize = parsed.buffer.length;
      mimeType = 'application/pdf';
      cleanFileName = sanitizePdfFilename(fileName || title);
    }

    const existingInDomain = await Resume.countDocuments({ userId: req.user._id, domain });
    const shouldBeDefault = isDefault === true || existingInDomain === 0;

    if (shouldBeDefault) {
      await Resume.updateMany({ userId: req.user._id, domain }, { $set: { isDefault: false } });
    }

    const created = await Resume.create({
      userId: req.user._id,
      title,
      domain,
      storageType,
      fileUrl: cleanUrl,
      fileName: cleanFileName,
      mimeType,
      fileSize,
      fileData,
      versionLabel: versionLabel || 'v1',
      targetRole: targetRole || '',
      tags: normalizeTags(tags),
      notes: notes || '',
      isDefault: shouldBeDefault,
    });

    await logActivity(
      req.user._id,
      'resume',
      'created',
      `Added ${domain} resume to vault: ${title}`
    );

    return res.status(201).json({
      success: true,
      message: 'Resume added to vault!',
      data: toPublicResume(created),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update an existing resume entry
// @route   PUT /api/resumes/:id
// @access  Private
export const updateResume = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid resume ID format' });
    }

    const resume = await Resume.findOne({ _id: id, userId: req.user._id }).select('+fileData');
    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found or unauthorized' });
    }

    const prevDomain = resume.domain;
    const prevTitle = resume.title;
    const {
      title,
      domain,
      storageType,
      fileUrl,
      fileName,
      dataBase64,
      versionLabel,
      targetRole,
      tags,
      notes,
      isDefault,
    } = req.body;

    const nextDomain = domain || resume.domain;
    const nextStorageType = storageType || resume.storageType;

    if (nextStorageType === 'link') {
      const candidateUrl = fileUrl !== undefined ? fileUrl.trim() : resume.fileUrl;
      if (!candidateUrl) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a resume link URL (http:// or https://).',
        });
      }
      resume.storageType = 'link';
      resume.fileUrl = candidateUrl;
      resume.fileData = null;
      resume.fileName = '';
      resume.mimeType = '';
      resume.fileSize = 0;
    } else if (dataBase64) {
      const parsed = parsePdfBase64(dataBase64);
      if (parsed.error) {
        return res.status(400).json({ success: false, message: parsed.error });
      }
      resume.storageType = 'pdf';
      resume.fileUrl = '';
      resume.fileData = parsed.buffer;
      resume.fileSize = parsed.buffer.length;
      resume.mimeType = 'application/pdf';
      resume.fileName = sanitizePdfFilename(fileName || title || resume.fileName || resume.title);
    } else if (storageType === 'pdf' && !resume.fileData) {
      return res.status(400).json({
        success: false,
        message: 'PDF file content is required when switching storage type to PDF.',
      });
    } else if (fileName && resume.storageType === 'pdf') {
      resume.fileName = sanitizePdfFilename(fileName);
    }

    if (title !== undefined) resume.title = title;
    resume.domain = nextDomain;
    if (versionLabel !== undefined) resume.versionLabel = versionLabel || 'v1';
    if (targetRole !== undefined) resume.targetRole = targetRole;
    if (tags !== undefined) resume.tags = normalizeTags(tags);
    if (notes !== undefined) resume.notes = notes;

    const targetDefault =
      isDefault !== undefined ? Boolean(isDefault) : resume.isDefault;

    if (targetDefault) {
      await Resume.updateMany(
        { userId: req.user._id, domain: nextDomain, _id: { $ne: resume._id } },
        { $set: { isDefault: false } }
      );
      resume.isDefault = true;
    } else {
      resume.isDefault = false;
    }

    await resume.save();

    if (resume.title !== prevTitle) {
      await Promise.all([
        Application.updateMany(
          { userId: req.user._id, resumeId: resume._id },
          { $set: { resumeTitle: resume.title } }
        ),
        ResumeAnalysis.updateMany(
          { userId: req.user._id, resumeId: resume._id },
          { $set: { resumeTitle: resume.title } }
        ),
      ]);
    }

    // If domain changed and left the previous domain with no default, promote one cleanly
    if (nextDomain !== prevDomain) {
      const hasPrevDefault = await Resume.exists({
        userId: req.user._id,
        domain: prevDomain,
        isDefault: true,
      });
      if (!hasPrevDefault) {
        const fallback = await Resume.findOne({ userId: req.user._id, domain: prevDomain }).sort({
          updatedAt: -1,
        });
        if (fallback) {
          fallback.isDefault = true;
          await fallback.save();
        }
      }
    }

    return res.json({
      success: true,
      message: 'Resume updated!',
      data: toPublicResume(resume),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark a resume as default for its domain
// @route   PATCH /api/resumes/:id/default
// @access  Private
export const setDefaultResume = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid resume ID format' });
    }

    const resume = await Resume.findOne({ _id: id, userId: req.user._id }).select('-fileData');
    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found or unauthorized' });
    }

    await Resume.updateMany(
      { userId: req.user._id, domain: resume.domain, _id: { $ne: resume._id } },
      { $set: { isDefault: false } }
    );

    resume.isDefault = true;
    await resume.save();

    return res.json({
      success: true,
      message: `Set "${resume.title}" as default`,
      data: resume,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a resume from the vault
// @route   DELETE /api/resumes/:id
// @access  Private
export const deleteResume = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid resume ID format' });
    }

    const deleted = await Resume.findOneAndDelete({ _id: id, userId: req.user._id }).select(
      '-fileData'
    );
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Resume not found or unauthorized' });
    }

    // Clear references on linked job applications and analysis history
    await Promise.all([
      Application.updateMany(
        { userId: req.user._id, resumeId: deleted._id },
        { $set: { resumeId: null, resumeTitle: '' } }
      ),
      ResumeAnalysis.deleteMany({ userId: req.user._id, resumeId: deleted._id }),
    ]);

    // Promote another resume in the same domain if deleted was default
    if (deleted.isDefault) {
      const nextDefault = await Resume.findOne({
        userId: req.user._id,
        domain: deleted.domain,
      }).sort({ updatedAt: -1 });
      if (nextDefault) {
        nextDefault.isDefault = true;
        await nextDefault.save();
      }
    }

    return res.json({
      success: true,
      message: 'Resume deleted from vault!',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Serve/download an uploaded PDF resume securely
// @route   GET /api/resumes/:id/file
// @access  Private
export const serveResumeFile = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid resume ID format' });
    }

    const resume = await Resume.findOne({ _id: id, userId: req.user._id }).select('+fileData');
    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found or unauthorized' });
    }

    if (resume.storageType !== 'pdf' || !resume.fileData) {
      return res.status(400).json({
        success: false,
        message: 'This resume entry uses an external URL instead of an uploaded PDF.',
      });
    }

    const safeName = sanitizePdfFilename(resume.fileName || resume.title);
    const disposition = req.query.download === 'true' ? 'attachment' : 'inline';

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeName}"`);
    res.setHeader('Content-Length', resume.fileData.length);

    return res.send(resume.fileData);
  } catch (error) {
    next(error);
  }
};

// @desc    Analyze ATS compatibility for a vault resume against a job description
// @route   POST /api/resumes/:id/analyze
// @access  Private
export const analyzeResume = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid resume ID format' });
    }

    const resume = await Resume.findOne({ _id: id, userId: req.user._id }).select('+fileData');
    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found or unauthorized' });
    }

    const { jobTitle = '', jobDescription = '' } = req.body || {};
    const result = analyzeResumeCompatibility(resume, { jobTitle, jobDescription });

    const analysis = await ResumeAnalysis.create({
      userId: req.user._id,
      resumeId: resume._id,
      resumeTitle: resume.title,
      domain: resume.domain,
      jobTitle: result.jobTitle,
      jobDescriptionSnippet: result.jobDescriptionSnippet,
      extractionMode: result.extractionMode,
      keywordSource: result.keywordSource,
      overallScore: result.overallScore,
      keywordScore: result.keywordScore,
      qualityScore: result.qualityScore,
      impactScore: result.impactScore,
      matchedKeywords: result.matchedKeywords,
      missingKeywords: result.missingKeywords,
      qualityChecks: result.qualityChecks,
      suggestions: result.suggestions,
      analyzedAt: new Date(),
    });

    resume.latestAtsScore = result.overallScore;
    resume.lastAnalyzedAt = analysis.analyzedAt;
    await resume.save();

    await logActivity(
      req.user._id,
      'resume',
      'completed',
      `Analyzed resume "${resume.title}" (${result.overallScore}% compatibility)`
    );

    return res.status(201).json({
      success: true,
      message: `ATS compatibility score: ${result.overallScore}%`,
      data: analysis,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get ATS analysis history and aggregate analytics for authenticated user
// @route   GET /api/resumes/analyses
// @access  Private
export const getResumeAnalyses = async (req, res, next) => {
  try {
    const days = Number(req.query.days) || 90;

    const [analyses, resumes] = await Promise.all([
      ResumeAnalysis.find({ userId: req.user._id }).sort({ analyzedAt: -1 }).lean(),
      Resume.find({ userId: req.user._id }).select('_id title domain latestAtsScore').lean(),
    ]);

    const summary = computeAnalysisAnalytics(analyses, resumes, days);

    return res.json({
      success: true,
      count: analyses.length,
      summary,
      data: analyses,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a single ATS analysis history entry
// @route   DELETE /api/resumes/analyses/:analysisId
// @access  Private
export const deleteResumeAnalysis = async (req, res, next) => {
  try {
    const { analysisId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(analysisId)) {
      return res.status(400).json({ success: false, message: 'Invalid analysis ID format' });
    }

    const deleted = await ResumeAnalysis.findOneAndDelete({
      _id: analysisId,
      userId: req.user._id,
    });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Analysis entry not found or unauthorized' });
    }

    // Re-sync latestAtsScore on parent resume if any earlier analysis remains
    const latestRemaining = await ResumeAnalysis.findOne({
      userId: req.user._id,
      resumeId: deleted.resumeId,
    })
      .sort({ analyzedAt: -1 })
      .lean();

    await Resume.updateOne(
      { _id: deleted.resumeId, userId: req.user._id },
      {
        $set: {
          latestAtsScore: latestRemaining ? latestRemaining.overallScore : null,
          lastAnalyzedAt: latestRemaining ? latestRemaining.analyzedAt : null,
        },
      }
    );

    return res.json({
      success: true,
      message: 'Analysis removed from history!',
    });
  } catch (error) {
    next(error);
  }
};
