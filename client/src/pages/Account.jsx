import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import ConfirmDialog from '../components/common/ConfirmDialog';
import NetworkErrorState from '../components/common/NetworkErrorState';
import ProfilePhotoModal from '../components/common/ProfilePhotoModal';
import { SkeletonCard } from '../components/common/Skeleton';
import { useToast } from '../context/ToastContext';
import {
  User as UserIcon,
  Mail,
  Award,
  Layers,
  GraduationCap,
  Landmark,
  Eye,
  Plus,
  Edit2,
  Pencil,
  Camera,
  Trash2,
  ExternalLink,
  Save,
  Loader2,
  X,
  Calendar,
  Lock,
  LogOut,
  ShieldCheck,
  RotateCcw,
  Download,
  AlertTriangle,
  SlidersHorizontal,
  History,
  Zap,
  FileText,
  ArrowRight,
  CheckCircle2,
  TrendingUp,
  Trophy,
  Sun,
  Moon,
  Monitor,
  Code2,
  Briefcase,
  Globe,
} from 'lucide-react';

import { DOMAIN_OPTIONS, getDomain } from '../config/domains';
import {
  resolveUserDomainKey,
  buildProfileFormData,
  hasProfileFormChanges,
  rollbackDomainFields,
  getProfileSaveToastMessage,
} from '../utils/profileDomain';

const getCertificationType = (cert) => {
  const haystack = `${cert?.organization || ''} ${cert?.name || ''}`;
  return /\b(university|institute|college|iit|nit|iiit|mit|stanford|harvard|academy)\b/i.test(
    haystack
  )
    ? 'university'
    : 'course';
};

const formatCertIssueDate = (dateInput) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const TABS = [
  { id: 'profile', label: 'Profile', icon: UserIcon },
  { id: 'security', label: 'Security', icon: ShieldCheck },
  { id: 'preferences', label: 'Preferences', icon: SlidersHorizontal },
  { id: 'activity', label: 'Activity', icon: History },
];

const ReadinessDonut = ({ score = 0, size = 104 }) => {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const stroke = 9;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#10B981"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-2xl font-extrabold text-white leading-none">{clamped}%</span>
      </div>
    </div>
  );
};

const Account = () => {
  const { user: authUser, updateUser, refreshUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabParam = searchParams.get('tab');
  const activeTab = TABS.find((t) => t.id === tabParam)?.id ?? 'profile';

  const switchTab = (id) => {
    setSearchParams({ tab: id }, { replace: true });
  };

  // ── Profile & Readiness state ──────────────────────────────────────────────
  const [profile, setProfile] = useState(null);
  const [readiness, setReadiness] = useState(null);
  const [activities, setActivities] = useState([]);
  const [activityLoading, setActivityLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [profileSubmitting, setProfileSubmitting] = useState(false);
  const [profileErrors, setProfileErrors] = useState({});
  const [isEditingPersonal, setIsEditingPersonal] = useState(false);
  const [isEditingCareer, setIsEditingCareer] = useState(false);
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [savingPhoto, setSavingPhoto] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    domain: 'mern',
    targetRole: 'MERN Developer',
    dsaTarget: 150,
    bio: '',
    githubUrl: '',
    linkedinUrl: '',
    resumeUrl: '',
  });

  // Reset Demo Data state
  const [isResetDemoConfirmOpen, setIsResetDemoConfirmOpen] = useState(false);
  const [resettingDemo, setResettingDemo] = useState(false);

  // Load error, Export Data, and Account Deletion state
  const [loadError, setLoadError] = useState('');
  const [exportingData, setExportingData] = useState(false);
  const [isDeleteAccountOpen, setIsDeleteAccountOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletePasswordError, setDeletePasswordError] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Certifications
  const [isCertModalOpen, setIsCertModalOpen] = useState(false);
  const [editingCert, setEditingCert] = useState(null);
  const [deleteCertConfirmId, setDeleteCertConfirmId] = useState(null);
  const [certErrors, setCertErrors] = useState({});
  const [certFormData, setCertFormData] = useState({
    name: '',
    organization: '',
    issueDate: new Date().toISOString().split('T')[0],
    credentialUrl: '',
    relatedSkills: '',
  });
  const [certFilter, setCertFilter] = useState('all');

  const demoEmails = ['demo@careertrack.dev', 'analyst@careertrack.dev'];
  const currentUser = profile ? { ...authUser, ...profile } : authUser;
  const isDemoUser =
    demoEmails.includes((authUser?.email || '').toLowerCase()) ||
    demoEmails.includes((profile?.email || '').toLowerCase());

  const fetchReadinessSummary = async () => {
    try {
      const res = await API.get('/readiness');
      if (res?.data?.success) {
        setReadiness(res.data.data);
      }
    } catch {
      // Non-blocking readiness widget fallback
    }
  };

  const fetchActivities = async () => {
    try {
      setActivityLoading(true);
      const res = await API.get('/activity?limit=15');
      if (res?.data?.success) {
        setActivities(res.data.data || []);
      }
    } catch {
      // Non-blocking activity feed fallback
    } finally {
      setActivityLoading(false);
    }
  };

  const fetchProfile = async () => {
    try {
      setLoading(true);
      setLoadError('');
      const res = await API.get('/profile');
      if (res.data.success) {
        const d = res.data.data;
        setProfile(d);
        if (updateUser) updateUser(d);
        setFormData(buildProfileFormData(d));
        fetchReadinessSummary();
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to fetch profile';
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  useEffect(() => {
    if (activeTab === 'activity' && activities.length === 0) {
      fetchActivities();
    }
  }, [activeTab]);

  useEffect(() => {
    if (!authUser) return;
    const syncedDomain = resolveUserDomainKey(authUser);
    setFormData((prev) => ({
      ...prev,
      domain: syncedDomain,
      targetRole: getDomain(syncedDomain).name,
      dsaTarget: authUser?.targets?.dsaProblems || (syncedDomain === 'data_analyst' ? 100 : 150),
    }));
  }, [authUser?.domain, authUser?.targets?.dsaProblems]);

  const validateProfile = () => {
    const errs = {};
    if (!formData.name.trim()) errs.name = 'Full name is required';
    if (formData.githubUrl && !/^https?:\/\//i.test(formData.githubUrl)) {
      errs.githubUrl = 'Must start with http:// or https://';
    }
    if (formData.linkedinUrl && !/^https?:\/\//i.test(formData.linkedinUrl)) {
      errs.linkedinUrl = 'Must start with http:// or https://';
    }
    if (formData.resumeUrl && !/^https?:\/\//i.test(formData.resumeUrl)) {
      errs.resumeUrl = 'Must start with http:// or https://';
    }
    setProfileErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (profileSubmitting) return;

    const savedUser = authUser || profile;
    if (!hasProfileFormChanges(formData, savedUser)) {
      setIsEditingPersonal(false);
      setIsEditingCareer(false);
      return;
    }
    if (!validateProfile()) return;

    const previousDomain = resolveUserDomainKey(savedUser);

    try {
      setProfileSubmitting(true);
      const payload = {
        name: formData.name,
        domain: formData.domain,
        targetRole: formData.targetRole,
        bio: formData.bio,
        githubUrl: formData.githubUrl,
        linkedinUrl: formData.linkedinUrl,
        resumeUrl: formData.resumeUrl,
        targets: {
          dsaProblems:
            Number(formData.dsaTarget) > 0
              ? Number(formData.dsaTarget)
              : formData.domain === 'data_analyst'
              ? 100
              : 150,
        },
      };
      const res = await API.patch('/me', payload);
      if (res.data.success) {
        const updatedUser = res.data.data;
        if (updateUser) updateUser(updatedUser);
        setProfile(updatedUser);
        setFormData(buildProfileFormData(updatedUser));
        setIsEditingPersonal(false);
        setIsEditingCareer(false);
        fetchReadinessSummary();

        const toastMsg = getProfileSaveToastMessage(previousDomain, updatedUser);
        toast.success(toastMsg);
      }
    } catch (err) {
      setFormData((prev) => rollbackDomainFields(prev, savedUser));
      toast.error(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setProfileSubmitting(false);
    }
  };

  const handleSavePhoto = async (avatarUrl) => {
    try {
      setSavingPhoto(true);
      const res = await API.patch('/me', { avatarUrl });
      if (res.data.success) {
        const updatedUser = res.data.data;
        if (updateUser) updateUser(updatedUser);
        setProfile(updatedUser);
        setIsPhotoModalOpen(false);
        toast.success('Profile picture updated!');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save profile picture');
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    try {
      setSavingPhoto(true);
      const res = await API.patch('/me', { avatarUrl: '' });
      if (res.data.success) {
        const updatedUser = res.data.data;
        if (updateUser) updateUser(updatedUser);
        setProfile(updatedUser);
        setIsPhotoModalOpen(false);
        toast.success('Profile picture removed!');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove profile picture');
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleResetDemo = async () => {
    try {
      setResettingDemo(true);
      const res = await API.post('/settings/reset-demo');
      if (res.data.success) {
        toast.success('Demo data reset successfully!');
        setIsResetDemoConfirmOpen(false);
        fetchProfile();
        if (refreshUser) await refreshUser();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reset demo data');
    } finally {
      setResettingDemo(false);
    }
  };

  // cert helpers
  const handleOpenAddCert = () => {
    setEditingCert(null);
    setCertErrors({});
    setCertFormData({
      name: '',
      organization: '',
      issueDate: new Date().toISOString().split('T')[0],
      credentialUrl: '',
      relatedSkills: '',
    });
    setIsCertModalOpen(true);
  };

  const handleOpenEditCert = (cert) => {
    setEditingCert(cert);
    setCertErrors({});
    setCertFormData({
      name: cert.name,
      organization: cert.organization,
      issueDate: cert.issueDate ? new Date(cert.issueDate).toISOString().split('T')[0] : '',
      credentialUrl: cert.credentialUrl || '',
      relatedSkills: Array.isArray(cert.relatedSkills) ? cert.relatedSkills.join(', ') : '',
    });
    setIsCertModalOpen(true);
  };

  const validateCert = () => {
    const errs = {};
    if (!certFormData.name.trim()) errs.name = 'Certification name is required';
    if (!certFormData.organization.trim()) errs.organization = 'Issuing organization is required';
    if (certFormData.credentialUrl && !/^https?:\/\//i.test(certFormData.credentialUrl)) {
      errs.credentialUrl = 'Credential URL must start with http:// or https://';
    }
    setCertErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleCertSubmit = async (e) => {
    e.preventDefault();
    if (!validateCert()) return;

    try {
      setProfileSubmitting(true);
      const payload = {
        ...certFormData,
        relatedSkills: certFormData.relatedSkills
          ? certFormData.relatedSkills
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
      };
      if (editingCert) {
        await API.put(`/profile/certifications/${editingCert._id}`, payload);
        toast.success('Certification updated successfully!');
      } else {
        await API.post('/profile/certifications', payload);
        toast.success('Certification added to your profile!');
      }
      setIsCertModalOpen(false);
      fetchProfile();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save certification');
    } finally {
      setProfileSubmitting(false);
    }
  };

  const handleDeleteCert = async (id) => {
    try {
      setProfileSubmitting(true);
      await API.delete(`/profile/certifications/${id}`);
      toast.success('Certification removed!');
      setDeleteCertConfirmId(null);
      fetchProfile();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete certification');
    } finally {
      setProfileSubmitting(false);
    }
  };

  // ── Security tab state ─────────────────────────────────────────────────────
  const [emailDraft, setEmailDraft] = useState(null);
  const [emailCurrentPassword, setEmailCurrentPassword] = useState('');
  const [emailErrors, setEmailErrors] = useState({});
  const [emailLoading, setEmailLoading] = useState(false);

  const savedEmail = (currentUser?.email || '').trim();
  const emailInputValue = emailDraft ?? savedEmail;
  const normalizedEmailInput = emailInputValue.trim().toLowerCase();
  const isEmailChange = Boolean(
    normalizedEmailInput && normalizedEmailInput !== savedEmail.toLowerCase()
  );

  const validateEmailChange = () => {
    const errs = {};
    if (!emailInputValue.trim()) {
      errs.email = 'Email address is required';
    } else if (!/\S+@\S+\.\S+/.test(emailInputValue.trim())) {
      errs.email = 'Please enter a valid email address';
    } else if (!isEmailChange) {
      errs.email = 'Enter a different email address to update';
    }

    if (isEmailChange && !emailCurrentPassword) {
      errs.currentPassword = 'Current password is required to change your email address';
    }

    setEmailErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleUpdateEmail = async (e) => {
    e.preventDefault();
    if (isDemoUser) return;
    if (!validateEmailChange()) return;

    try {
      setEmailLoading(true);
      const res = await API.put('/settings', {
        email: normalizedEmailInput,
        currentPassword: emailCurrentPassword,
      });
      if (res.data.success) {
        const updated = res.data.data || {};
        const nextEmail = updated.email || normalizedEmailInput;
        if (updateUser) updateUser({ email: nextEmail });
        setProfile((prev) => (prev ? { ...prev, email: nextEmail } : prev));
        setFormData((prev) => ({ ...prev, email: nextEmail }));
        setEmailDraft(null);
        setEmailCurrentPassword('');
        setEmailErrors({});
        toast.success('Email address updated successfully!');
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update email address';
      if (msg.toLowerCase().includes('password')) {
        setEmailErrors((prev) => ({ ...prev, currentPassword: msg }));
      } else {
        setEmailErrors((prev) => ({ ...prev, email: msg }));
      }
      toast.error(msg);
    } finally {
      setEmailLoading(false);
    }
  };

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passLoading, setPassLoading] = useState(false);

  const validatePassword = () => {
    const errs = {};
    if (!currentPassword) errs.currentPassword = 'Current password is required';
    if (!newPassword) {
      errs.newPassword = 'New password is required';
    } else if (newPassword.length < 6) {
      errs.newPassword = 'New password must be at least 6 characters';
    }
    if (newPassword !== confirmPassword) {
      errs.confirmPassword = 'New passwords do not match';
    }
    setPasswordErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    if (!validatePassword()) return;

    try {
      setPassLoading(true);
      const res = await API.put('/settings', { currentPassword, newPassword });
      if (res.data.success) {
        toast.success('Password updated successfully!');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setPasswordErrors({});
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update password');
    } finally {
      setPassLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleExportData = async () => {
    try {
      setExportingData(true);
      const res = await API.get('/me/export', { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'careertrack-export.json');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Account data exported as JSON!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to export account data');
    } finally {
      setExportingData(false);
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    if (!deletePassword) {
      setDeletePasswordError('Enter your password to confirm deletion');
      return;
    }

    try {
      setDeletingAccount(true);
      setDeletePasswordError('');
      await API.delete('/me', { data: { password: deletePassword } });
      await logout();
      toast.success('Account permanently deleted.');
      navigate('/');
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to delete account';
      setDeletePasswordError(msg);
      toast.error(msg);
    } finally {
      setDeletingAccount(false);
    }
  };

  const getInitials = (name) => {
    if (!name) return 'CT';
    const parts = name.trim().split(/\s+/);
    return parts.length >= 2
      ? (parts[0][0] + parts[1][0]).toUpperCase()
      : name.slice(0, 2).toUpperCase();
  };

  const certs = profile?.certifications || [];
  const courseCount = certs.filter((c) => getCertificationType(c) === 'course').length;
  const universityCount = certs.length - courseCount;
  const latestCertYear = certs.reduce((latest, cert) => {
    if (!cert.issueDate) return latest;
    const yr = new Date(cert.issueDate).getFullYear();
    return Number.isFinite(yr) && yr > latest ? yr : latest;
  }, 0);
  const filteredCerts =
    certFilter === 'all' ? certs : certs.filter((c) => getCertificationType(c) === certFilter);

  const profileCompletion = useMemo(() => {
    const checks = [
      Boolean(currentUser?.name?.trim()),
      Boolean(currentUser?.email?.trim()),
      Boolean(currentUser?.bio?.trim()),
      Boolean(currentUser?.githubUrl?.trim()),
      Boolean(currentUser?.linkedinUrl?.trim()),
      Boolean(currentUser?.resumeUrl?.trim()),
      certs.length > 0,
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [currentUser, certs.length]);

  const domainInfo = getDomain(resolveUserDomainKey(currentUser));
  const readinessScore = Math.round(readiness?.overallScore ?? 0);

  const readinessHighlights = useMemo(() => {
    if (!readiness?.breakdown) {
      return [
        'Track practice sheets cleanly',
        'Showcase verified projects',
        'Sync domain skill evidence',
      ];
    }
    const entries = [
      { label: 'Active coding & sheet practice', score: readiness.breakdown.dsa ?? 0 },
      { label: 'Strong portfolio project coverage', score: readiness.breakdown.projects ?? 0 },
      { label: 'Real job application momentum', score: readiness.breakdown.applications ?? 0 },
      { label: 'Core domain skill evidence', score: readiness.breakdown.skills ?? 0 },
    ];
    return [...entries]
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((e) => e.label);
  }, [readiness]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (loadError && !profile) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <NetworkErrorState
          title="Could not load your account"
          message={loadError}
          onRetry={fetchProfile}
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* ── Top Dark Navy-Azure Profile Hero Banner ── */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F172A] via-[#0B2347] to-[#0E3A6E] text-white p-6 sm:p-8 shadow-md ct-app-card-enter">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-64 h-64 rounded-full bg-sky-400/20 blur-3xl"
        />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="relative shrink-0">
              <div className="w-20 h-20 rounded-full overflow-hidden bg-gradient-to-br from-[#0EA5E9] to-[#0284C7] text-white font-extrabold text-2xl flex items-center justify-center shadow-lg ring-4 ring-white/15">
                {currentUser?.avatarUrl ? (
                  <img
                    src={currentUser.avatarUrl}
                    alt={`${currentUser?.name || 'User'} profile`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  getInitials(currentUser?.name)
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsPhotoModalOpen(true)}
                aria-label="Change profile photo"
                className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-white text-[#0284C7] hover:bg-sky-50 shadow-sm flex items-center justify-center transition-colors cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                {currentUser?.name || 'Student Candidate'}
              </h1>
              <p className="text-xs sm:text-sm text-sky-200 font-medium">
                {domainInfo.name} • {currentUser?.targetRole || 'Placement Candidate'}
              </p>
              <div className="inline-flex items-center gap-2 text-xs text-slate-300">
                <Mail className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span>{currentUser?.email}</span>
              </div>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-6 pr-2 border-l border-white/15 pl-8">
            <p className="text-sm italic font-medium text-sky-100/90 tracking-wide">
              &ldquo;Build. Learn. Grow.&rdquo;
            </p>
          </div>
        </div>
      </section>

      {/* ── Navigation Pills (Profile | Security | Preferences | Activity — balanced single row on mobile) ── */}
      <div className="flex sm:inline-flex items-center gap-1 sm:gap-1.5 p-1 bg-white/90 dark:bg-[#131B2E] border border-slate-200/80 dark:border-slate-800 rounded-full overflow-x-auto ct-no-scrollbar w-full sm:w-auto shadow-2xs">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => switchTab(id)}
              aria-selected={active}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] ${
                active
                  ? 'bg-[#0369A1] text-white shadow-xs shadow-sky-600/20'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-sky-50/60 dark:hover:bg-slate-800/70'
              }`}
            >
              <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* ── Profile Tab ──────────────────────────────────────────────────────── */}
      {activeTab === 'profile' && (
        <div key="tab-profile" className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start ct-section-enter">
          {/* Left Column: Personal Info + Career Details + Certifications */}
          <div className="xl:col-span-8 space-y-6">
            {/* 1. Personal Information Card */}
            <section className="bg-white/95 dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-400 flex items-center justify-center shrink-0">
                    <UserIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Personal Information
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Your basic details
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsEditingPersonal((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-slate-50 dark:bg-slate-900 hover:bg-sky-50 text-slate-700 dark:text-slate-200 hover:text-[#0284C7] border border-slate-200/90 dark:border-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{isEditingPersonal ? 'Close Edit' : 'Edit Profile'}</span>
                </button>
              </div>

              {!isEditingPersonal ? (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center pt-1">
                  {/* Avatar Tile */}
                  <div className="md:col-span-3 flex flex-col items-center justify-center gap-2">
                    <div className="relative">
                      <div className="w-20 h-20 rounded-full overflow-hidden bg-gradient-to-br from-[#0EA5E9] to-[#0284C7] text-white font-extrabold text-2xl flex items-center justify-center shadow-sm">
                        {currentUser?.avatarUrl ? (
                          <img
                            src={currentUser.avatarUrl}
                            alt={`${currentUser?.name || 'User'} avatar`}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          getInitials(currentUser?.name)
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsPhotoModalOpen(true)}
                        aria-label="Upload or crop profile picture"
                        className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-[#0284C7] flex items-center justify-center shadow-xs cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsPhotoModalOpen(true)}
                      className="text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      Change Photo
                    </button>
                  </div>

                  {/* Clean Details Table */}
                  <div className="md:col-span-5 space-y-2.5 text-xs sm:text-sm">
                    <div className="flex items-center justify-between gap-3 py-1 border-b border-slate-100 dark:border-slate-800/80">
                      <span className="text-slate-500 dark:text-slate-400">Full Name</span>
                      <span className="font-semibold text-slate-900 dark:text-white text-right">
                        {currentUser?.name || '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-1 border-b border-slate-100 dark:border-slate-800/80">
                      <span className="text-slate-500 dark:text-slate-400">Email Address</span>
                      <span className="font-medium text-slate-800 dark:text-slate-200 text-right truncate max-w-[180px]">
                        {currentUser?.email || '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-1 border-b border-slate-100 dark:border-slate-800/80">
                      <span className="text-slate-500 dark:text-slate-400">Career Domain</span>
                      <span className="font-semibold text-[#0284C7] dark:text-sky-400 text-right">
                        {domainInfo.name}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-1">
                      <span className="text-slate-500 dark:text-slate-400">Target Role</span>
                      <span className="font-medium text-slate-800 dark:text-slate-200 text-right">
                        {currentUser?.targetRole || domainInfo.name}
                      </span>
                    </div>
                  </div>

                  {/* Profile Complete Widget */}
                  <div className="md:col-span-4 rounded-2xl bg-sky-50/75 dark:bg-sky-500/10 border border-sky-200/70 dark:border-sky-500/30 p-4 text-center space-y-2">
                    <div className="w-9 h-9 rounded-xl bg-amber-100/90 dark:bg-amber-500/20 text-amber-600 flex items-center justify-center mx-auto">
                      <Trophy className="w-4 h-4" />
                    </div>
                    <p className="text-2xl font-extrabold text-slate-900 dark:text-white leading-none">
                      {profileCompletion}%
                    </p>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Profile Complete
                    </p>
                    <div className="h-2 rounded-full bg-white dark:bg-slate-800 overflow-hidden border border-sky-100 dark:border-slate-700">
                      <div
                        className="h-full rounded-full bg-[#0284C7] transition-all duration-500"
                        style={{ width: `${profileCompletion}%` }}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleProfileSubmit} className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        value={formData.name}
                        onChange={(e) => {
                          setFormData({ ...formData, name: e.target.value });
                          if (profileErrors.name) setProfileErrors({ ...profileErrors, name: '' });
                        }}
                        placeholder="Your Full Name"
                        className={`w-full bg-slate-50 dark:bg-slate-900 border rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:bg-white outline-none ${
                          profileErrors.name
                            ? 'border-rose-400'
                            : 'border-slate-200 dark:border-slate-700 focus:border-[#0EA5E9]'
                        }`}
                      />
                      {profileErrors.name && (
                        <p className="text-xs text-rose-600 mt-1 font-medium">{profileErrors.name}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                        {formData.domain === 'data_analyst'
                          ? 'Practice Target (SQL & Python)'
                          : 'DSA Target (Problems)'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="1000"
                        value={formData.dsaTarget}
                        onChange={(e) => setFormData({ ...formData, dsaTarget: e.target.value })}
                        placeholder={formData.domain === 'data_analyst' ? 'e.g. 100' : 'e.g. 150'}
                        aria-label="Set practice target problems"
                        className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-[#0EA5E9] outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                      Career Domain & Target Role
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {DOMAIN_OPTIONS.map((opt) => {
                        const isSelected = formData.domain === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                domain: opt.key,
                                targetRole: opt.name,
                                dsaTarget:
                                  prev.domain !== opt.key
                                    ? opt.key === 'data_analyst'
                                      ? 100
                                      : 150
                                    : prev.dsaTarget,
                              }))
                            }
                            className={`flex flex-col text-left p-3 rounded-xl border transition-all cursor-pointer ${
                              isSelected
                                ? 'border-[#0EA5E9] bg-sky-50/70 dark:bg-sky-500/15 text-sky-950 dark:text-white ring-1 ring-[#0EA5E9]'
                                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            <span className="text-sm font-bold">{opt.name}</span>
                            <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              {opt.description}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setFormData(buildProfileFormData(currentUser));
                        setIsEditingPersonal(false);
                      }}
                      className="px-4 py-2 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={profileSubmitting}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-xs font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {profileSubmitting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      <span>{profileSubmitting ? 'Saving…' : 'Save Profile'}</span>
                    </button>
                  </div>
                </form>
              )}
            </section>

            {/* 2. Career, Bio & Portfolio Links Card */}
            <section className="bg-white/95 dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-400 flex items-center justify-center shrink-0">
                    <GraduationCap className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Career &amp; Portfolio Details
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Your placement background, summary, and external links
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsEditingCareer((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-slate-50 dark:bg-slate-900 hover:bg-sky-50 text-slate-700 dark:text-slate-200 hover:text-[#0284C7] border border-slate-200/90 dark:border-slate-700 transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{isEditingCareer ? 'Close' : 'Update Details'}</span>
                </button>
              </div>

              {!isEditingCareer ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                    <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                      <Briefcase className="w-4 h-4 text-[#0284C7] mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          Target Track
                        </p>
                        <p className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                          {domainInfo.name}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                      <Code2 className="w-4 h-4 text-[#0284C7] mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          Practice Goal
                        </p>
                        <p className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                          {currentUser?.targets?.dsaProblems ||
                            (domainInfo.key === 'data_analyst' ? 100 : 150)}{' '}
                          Problems
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                      <Globe className="w-4 h-4 text-[#0284C7] mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          Portfolio Links
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          {currentUser?.githubUrl && (
                            <a
                              href={currentUser.githubUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-semibold text-[#0284C7] hover:underline inline-flex items-center gap-0.5"
                            >
                              GitHub <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          {currentUser?.linkedinUrl && (
                            <a
                              href={currentUser.linkedinUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-semibold text-[#0284C7] hover:underline inline-flex items-center gap-0.5"
                            >
                              LinkedIn <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          {!currentUser?.githubUrl && !currentUser?.linkedinUrl && (
                            <span className="text-xs text-slate-400">None added</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {currentUser?.bio && (
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 bg-slate-50/60 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800 rounded-2xl p-3.5 leading-relaxed">
                      {currentUser.bio}
                    </p>
                  )}
                </div>
              ) : (
                <form onSubmit={handleProfileSubmit} className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                      Bio / Summary
                    </label>
                    <textarea
                      rows={3}
                      value={formData.bio}
                      onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                      placeholder="Tell recruiters about yourself and your technical interests..."
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-[#0EA5E9] outline-none resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {[
                      { key: 'githubUrl', label: 'GitHub URL', placeholder: 'https://github.com/…' },
                      { key: 'linkedinUrl', label: 'LinkedIn URL', placeholder: 'https://linkedin.com/in/…' },
                      { key: 'resumeUrl', label: 'Resume URL', placeholder: 'https://drive.google.com/…' },
                    ].map(({ key, label, placeholder }) => (
                      <div key={key}>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                          {label}
                        </label>
                        <input
                          type="url"
                          value={formData[key]}
                          onChange={(e) => {
                            setFormData({ ...formData, [key]: e.target.value });
                            if (profileErrors[key]) setProfileErrors({ ...profileErrors, [key]: '' });
                          }}
                          placeholder={placeholder}
                          className={`w-full bg-slate-50 dark:bg-slate-900 border rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white outline-none ${
                            profileErrors[key]
                              ? 'border-rose-400'
                              : 'border-slate-200 dark:border-slate-700 focus:border-[#0EA5E9]'
                          }`}
                        />
                        {profileErrors[key] && (
                          <p className="text-xs text-rose-600 mt-1 font-medium">{profileErrors[key]}</p>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setFormData(buildProfileFormData(currentUser));
                        setIsEditingCareer(false);
                      }}
                      className="px-4 py-2 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={profileSubmitting}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-xs font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {profileSubmitting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      <span>{profileSubmitting ? 'Saving…' : 'Save Career Details'}</span>
                    </button>
                  </div>
                </form>
              )}
            </section>

            {/* 3. Certifications Showcase */}
            <section className="bg-white/95 dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-5">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200/80 dark:border-sky-500/30 flex items-center justify-center text-[#0284C7] dark:text-sky-400 shrink-0 shadow-2xs">
                      <Award className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                        Certifications
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Showcase your verified learning and skill development.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleOpenAddCert}
                    aria-label="Add certification"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#0284C7] hover:bg-[#0369A1] text-white shadow-xs shadow-sky-500/20 transition-colors cursor-pointer shrink-0 ml-auto whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Certification</span>
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="inline-flex items-center gap-1 p-1 rounded-full bg-slate-100/80 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                    {[
                      { key: 'all', label: `All (${certs.length})` },
                      { key: 'course', label: `Course (${courseCount})` },
                      { key: 'university', label: `University (${universityCount})` },
                    ].map((tab) => {
                      const active = certFilter === tab.key;
                      return (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setCertFilter(tab.key)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                            active
                              ? 'bg-[#0369A1] text-white shadow-2xs'
                              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 rounded-2xl bg-slate-50/80 dark:bg-slate-900/55 border border-slate-200/75 dark:border-slate-800 p-4 sm:px-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-sky-100/80 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-400 flex items-center justify-center shrink-0">
                    <Layers className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-lg font-extrabold text-slate-900 dark:text-white leading-none">
                      {certs.length}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 whitespace-nowrap">
                      Total Certificates
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-sky-100/80 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-400 flex items-center justify-center shrink-0">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-lg font-extrabold text-slate-900 dark:text-white leading-none">
                      {courseCount}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 whitespace-nowrap">
                      Course Certs
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100/80 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Landmark className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-lg font-extrabold text-slate-900 dark:text-white leading-none">
                      {universityCount}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 whitespace-nowrap">
                      University Certs
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-sky-100/80 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-400 flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-lg font-extrabold text-slate-900 dark:text-white leading-none">
                      {latestCertYear || '—'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Latest Earned
                    </p>
                  </div>
                </div>
              </div>

              {certs.length === 0 ? (
                <div className="text-center py-10 text-slate-600 dark:text-slate-400 text-xs rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                  <Award className="w-9 h-9 text-slate-400 mx-auto mb-2.5" />
                  <p className="font-semibold text-sm text-slate-800 dark:text-slate-200">
                    No certifications added yet
                  </p>
                  <p className="mt-1">
                    Click &quot;Add Certification&quot; to showcase verified course and university credentials.
                  </p>
                </div>
              ) : filteredCerts.length === 0 ? (
                <div className="text-center py-10 text-slate-600 dark:text-slate-400 text-xs rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 space-y-2.5">
                  <p className="font-semibold text-sm text-slate-800 dark:text-slate-200">
                    No {certFilter === 'university' ? 'University' : 'Course'} certifications found
                  </p>
                  <button
                    type="button"
                    onClick={() => setCertFilter('all')}
                    className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-sky-50 text-[#0284C7] border border-sky-200 hover:bg-sky-100 cursor-pointer"
                  >
                    Show All Certifications
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredCerts.map((cert) => {
                    const certType = getCertificationType(cert);
                    const isUniversity = certType === 'university';
                    const formattedDate = formatCertIssueDate(cert.issueDate);

                    return (
                      <article
                        key={cert._id}
                        className="p-5 rounded-2xl border border-slate-200/85 dark:border-slate-800 bg-white dark:bg-[#0F172A]/70 hover:border-sky-200/90 dark:hover:border-sky-500/40 shadow-xs ct-card-hover flex flex-col justify-between space-y-4 transition-all"
                      >
                        <div className="space-y-3.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              <div
                                className={`w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs ${
                                  isUniversity ? 'bg-emerald-600' : 'bg-[#0284C7]'
                                }`}
                              >
                                {isUniversity ? (
                                  <Landmark className="w-5 h-5" />
                                ) : (
                                  <GraduationCap className="w-5 h-5" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-bold text-[15px] text-slate-900 dark:text-white leading-snug">
                                  {cert.name}
                                </h4>
                                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                                  <span className="truncate font-medium">{cert.organization}</span>
                                  {cert.credentialUrl && (
                                    <a
                                      href={cert.credentialUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-slate-400 hover:text-[#0284C7] transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] rounded"
                                      title="Verify credential"
                                      aria-label={`Verify credential for ${cert.name}`}
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                  )}
                                </div>
                              </div>
                            </div>

                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${
                                isUniversity
                                  ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-500/30'
                                  : 'bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 border-sky-200/80 dark:border-sky-500/30'
                              }`}
                            >
                              {isUniversity ? 'University' : 'Course'}
                            </span>
                          </div>

                          {formattedDate && (
                            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>Issued on: {formattedDate}</span>
                            </div>
                          )}

                          {cert.relatedSkills?.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {cert.relatedSkills.map((sk, idx) => (
                                <span
                                  key={idx}
                                  className="px-2.5 py-0.5 rounded-lg text-[11px] font-medium bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700"
                                >
                                  {sk}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                          {cert.credentialUrl ? (
                            <a
                              href={cert.credentialUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5 text-[#0284C7] dark:text-sky-400" />
                              <span>View Credential</span>
                              <ExternalLink className="w-3 h-3 text-slate-400" />
                            </a>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
                              <Eye className="w-3.5 h-3.5" />
                              <span>No credential link</span>
                            </span>
                          )}

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenEditCert(cert)}
                              className="p-1.5 text-slate-500 hover:text-[#0284C7] hover:bg-sky-50 dark:hover:bg-sky-500/15 rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                              title="Edit certification"
                              aria-label={`Edit ${cert.name}`}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteCertConfirmId(cert._id)}
                              className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                              title="Delete certification"
                              aria-label={`Delete ${cert.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Dark Placement Readiness + Quick Actions */}
          <div className="xl:col-span-4 space-y-6">
            {/* Dark Navy-Azure Placement Readiness Card */}
            <aside className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F172A] via-[#0B2347] to-[#0E3A6E] text-white p-6 shadow-md space-y-5">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -bottom-10 w-40 h-40 rounded-full bg-sky-400/20 blur-2xl"
              />

              <div className="relative z-10 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-sky-300" />
                <h2 className="text-base font-bold text-white">Placement Readiness</h2>
              </div>

              <div className="relative z-10 flex items-center gap-4">
                <ReadinessDonut score={readinessScore} />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-white">
                    {readinessScore >= 60
                      ? "You're on track!"
                      : readinessScore >= 30
                      ? 'Building momentum!'
                      : 'Getting started'}
                  </p>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Weighted across {domainInfo.name} practice, projects, applications, and skills.
                  </p>
                </div>
              </div>

              <div className="relative z-10 flex items-end justify-between gap-3 pt-1">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-sky-200">Key Highlights</p>
                  <ul className="space-y-1.5 text-xs text-slate-200">
                    {readinessHighlights.map((hl) => (
                      <li key={hl} className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{hl}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => navigate('/analytics')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white shadow-sm transition-colors cursor-pointer shrink-0"
                >
                  <span>View Insights</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </aside>

            {/* Quick Actions Card */}
            <aside className="bg-white/95 dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#0284C7]" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Quick Actions
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/resumes')}
                  className="p-3 rounded-2xl bg-sky-50/75 dark:bg-sky-500/10 hover:bg-sky-100/80 dark:hover:bg-sky-500/20 border border-sky-200/70 dark:border-sky-500/30 text-left flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-[#0284C7] shrink-0" />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Resume Vault
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/resumes?tab=checker')}
                  className="p-3 rounded-2xl bg-sky-50/75 dark:bg-sky-500/10 hover:bg-sky-100/80 dark:hover:bg-sky-500/20 border border-sky-200/70 dark:border-sky-500/30 text-left flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-[#0284C7] shrink-0" />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Run ATS Check
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsEditingPersonal(true)}
                  className="p-3 rounded-2xl bg-sky-50/75 dark:bg-sky-500/10 hover:bg-sky-100/80 dark:hover:bg-sky-500/20 border border-sky-200/70 dark:border-sky-500/30 text-left flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <Pencil className="w-4 h-4 text-[#0284C7] shrink-0" />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Update Profile
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => switchTab('activity')}
                  className="p-3 rounded-2xl bg-sky-50/75 dark:bg-sky-500/10 hover:bg-sky-100/80 dark:hover:bg-sky-500/20 border border-sky-200/70 dark:border-sky-500/30 text-left flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <History className="w-4 h-4 text-[#0284C7] shrink-0" />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    View Activity
                  </span>
                </button>
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* ── Security tab ─────────────────────────────────────────────────────── */}
      {activeTab === 'security' && (
        <div key="tab-security" className="space-y-6 ct-section-enter">
          {/* Change Email */}
          <div className="bg-white dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex items-center gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
              <Mail className="w-4 h-4 text-[#0284C7]" />
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Change Email Address
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Requires your current password and signs out older sessions
                </p>
              </div>
            </div>

            <form onSubmit={handleUpdateEmail} className="space-y-4">
              <div>
                <label
                  htmlFor="settings-email-input"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5"
                >
                  Email Address *
                </label>
                <input
                  id="settings-email-input"
                  type="email"
                  disabled={isDemoUser}
                  value={emailInputValue}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setEmailDraft(nextVal);
                    if (nextVal.trim().toLowerCase() === savedEmail.toLowerCase()) {
                      setEmailCurrentPassword('');
                    }
                    if (emailErrors.email || emailErrors.currentPassword) {
                      setEmailErrors({});
                    }
                  }}
                  placeholder="you@example.com"
                  className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border rounded-xl text-slate-900 dark:text-white text-sm focus:bg-white outline-none disabled:bg-slate-100/70 disabled:text-slate-500 disabled:cursor-not-allowed ${
                    emailErrors.email
                      ? 'border-rose-400'
                      : 'border-slate-200 dark:border-slate-700 focus:border-[#0EA5E9]'
                  }`}
                />
                {emailErrors.email && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{emailErrors.email}</p>
                )}
              </div>

              {isEmailChange && !isDemoUser && (
                <div>
                  <label
                    htmlFor="settings-email-current-password"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5"
                  >
                    Current Password (to confirm email change) *
                  </label>
                  <input
                    id="settings-email-current-password"
                    type="password"
                    value={emailCurrentPassword}
                    onChange={(e) => {
                      setEmailCurrentPassword(e.target.value);
                      if (emailErrors.currentPassword) {
                        setEmailErrors({ ...emailErrors, currentPassword: '' });
                      }
                    }}
                    placeholder="Enter your current password"
                    className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border rounded-xl text-slate-900 dark:text-white text-sm focus:bg-white outline-none ${
                      emailErrors.currentPassword
                        ? 'border-rose-400'
                        : 'border-slate-200 dark:border-slate-700 focus:border-[#0EA5E9]'
                    }`}
                  />
                  {emailErrors.currentPassword && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">
                      {emailErrors.currentPassword}
                    </p>
                  )}
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={emailLoading || isDemoUser}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 text-slate-700 dark:text-slate-200 font-semibold text-sm rounded-xl transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Mail className="w-4 h-4 text-slate-500" />
                  {isDemoUser
                    ? 'Disabled for Demo Account'
                    : emailLoading
                    ? 'Updating…'
                    : 'Update Email'}
                </button>
              </div>
            </form>
          </div>

          {/* Change Password */}
          <div className="bg-white dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex items-center gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
              <ShieldCheck className="w-4 h-4 text-[#0284C7]" />
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Change Password
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Use a strong password you don&apos;t use elsewhere
                </p>
              </div>
            </div>

            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Current Password *
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    if (passwordErrors.currentPassword)
                      setPasswordErrors({ ...passwordErrors, currentPassword: '' });
                  }}
                  placeholder="••••••••"
                  className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border rounded-xl text-slate-900 dark:text-white text-sm focus:bg-white outline-none ${
                    passwordErrors.currentPassword
                      ? 'border-rose-400'
                      : 'border-slate-200 dark:border-slate-700 focus:border-[#0EA5E9]'
                  }`}
                />
                {passwordErrors.currentPassword && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">
                    {passwordErrors.currentPassword}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    New Password *
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (passwordErrors.newPassword)
                        setPasswordErrors({ ...passwordErrors, newPassword: '' });
                    }}
                    placeholder="At least 6 characters"
                    className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border rounded-xl text-slate-900 dark:text-white text-sm focus:bg-white outline-none ${
                      passwordErrors.newPassword
                        ? 'border-rose-400'
                        : 'border-slate-200 dark:border-slate-700 focus:border-[#0EA5E9]'
                    }`}
                  />
                  {passwordErrors.newPassword && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">
                      {passwordErrors.newPassword}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Confirm New Password *
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (passwordErrors.confirmPassword)
                        setPasswordErrors({ ...passwordErrors, confirmPassword: '' });
                    }}
                    placeholder="Repeat new password"
                    className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border rounded-xl text-slate-900 dark:text-white text-sm focus:bg-white outline-none ${
                      passwordErrors.confirmPassword
                        ? 'border-rose-400'
                        : 'border-slate-200 dark:border-slate-700 focus:border-[#0EA5E9]'
                    }`}
                  />
                  {passwordErrors.confirmPassword && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">
                      {passwordErrors.confirmPassword}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={passLoading || isDemoUser}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 text-slate-700 dark:text-slate-200 font-semibold text-sm rounded-xl transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Lock className="w-4 h-4 text-slate-500" />
                  {isDemoUser
                    ? 'Disabled for Demo Account'
                    : passLoading
                    ? 'Updating…'
                    : 'Update Password'}
                </button>
              </div>
            </form>
          </div>

          {/* Export Data */}
          <div className="bg-white/95 dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Download className="w-4 h-4 text-[#0284C7]" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Export Your Data
                </h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Download a complete JSON copy of your profile, problems, projects, applications, resumes, and analyses.
              </p>
            </div>
            <button
              id="export-data-btn"
              type="button"
              onClick={handleExportData}
              disabled={exportingData}
              className="inline-flex items-center gap-2 px-4 py-2 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 rounded-full text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              {exportingData ? 'Exporting…' : 'Download JSON'}
            </button>
          </div>

          {/* Demo User Data Reset */}
          {isDemoUser && (
            <div className="bg-amber-50/60 dark:bg-amber-500/10 rounded-3xl border border-amber-200 dark:border-amber-500/30 p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-amber-600" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Reset Demo Data
                  </h3>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Re-runs the default seed for this demo account, restoring problems, projects, applications, goals, and Resume Vault items.
                </p>
              </div>
              <button
                id="reset-demo-data-btn"
                type="button"
                onClick={() => setIsResetDemoConfirmOpen(true)}
                disabled={resettingDemo}
                className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${resettingDemo ? 'animate-spin' : ''}`} />
                {resettingDemo ? 'Resetting…' : 'Reset Demo Data'}
              </button>
            </div>
          )}

          {/* Sign out */}
          <div className="bg-white dark:bg-[#131B2E] rounded-3xl border border-rose-200 dark:border-rose-500/30 p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Sign Out of Session
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Safely terminate your current authenticated session on this browser.
              </p>
            </div>
            <button
              id="account-sign-out-btn"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>

          {/* Delete Account */}
          <div className="bg-rose-50/40 dark:bg-rose-500/10 rounded-3xl border border-rose-200 dark:border-rose-500/30 p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Delete Account
                </h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {isDemoUser
                  ? 'Demo accounts cannot be deleted. Use Reset Demo Data above instead.'
                  : 'Permanently delete your account and all problems, projects, applications, goals, resumes, and activity records.'}
              </p>
            </div>
            <button
              id="delete-account-btn"
              type="button"
              disabled={isDemoUser}
              onClick={() => {
                setDeletePassword('');
                setDeletePasswordError('');
                setIsDeleteAccountOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Trash2 className="w-4 h-4" /> Delete Account
            </button>
          </div>
        </div>
      )}

      {/* ── Preferences tab ──────────────────────────────────────────────────── */}
      {activeTab === 'preferences' && (
        <div key="tab-preferences" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start ct-section-enter">
          <form
            onSubmit={handleProfileSubmit}
            className="lg:col-span-7 bg-white dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-5"
          >
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
              <SlidersHorizontal className="w-4 h-4 text-[#0284C7]" />
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Domain &amp; Practice Preferences
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Switch active career tracks without losing your logged history
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {DOMAIN_OPTIONS.map((opt) => {
                const isSelected = formData.domain === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        domain: opt.key,
                        targetRole: opt.name,
                        dsaTarget:
                          prev.domain !== opt.key
                            ? opt.key === 'data_analyst'
                              ? 100
                              : 150
                            : prev.dsaTarget,
                      }))
                    }
                    className={`flex flex-col text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#0EA5E9] bg-sky-50/70 dark:bg-sky-500/15 text-sky-950 dark:text-white ring-1 ring-[#0EA5E9]'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <span className="text-sm font-bold">{opt.name}</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {opt.description}
                    </span>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                {formData.domain === 'data_analyst'
                  ? 'SQL & Python Exercise Target'
                  : 'DSA Problem Target'}
              </label>
              <input
                type="number"
                min="1"
                max="1000"
                value={formData.dsaTarget}
                onChange={(e) => setFormData({ ...formData, dsaTarget: e.target.value })}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#0EA5E9] outline-none"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={profileSubmitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{profileSubmitting ? 'Saving…' : 'Save Preferences'}</span>
              </button>
            </div>
          </form>

          <div className="lg:col-span-5 bg-white dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Workspace Appearance
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Choose your preferred theme across all CareerTrack views.
            </p>
            <div className="grid grid-cols-3 gap-2.5 pt-1">
              {[
                { key: 'light', label: 'Light', icon: Sun },
                { key: 'dark', label: 'Dark', icon: Moon },
                { key: 'system', label: 'System', icon: Monitor },
              ].map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTheme(key)}
                  className={`p-3 rounded-2xl border flex flex-col items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    theme === key
                      ? 'border-[#0EA5E9] bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Activity tab ─────────────────────────────────────────────────────── */}
      {activeTab === 'activity' && (
        <section key="tab-activity" className="bg-white dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-5 ct-section-enter">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <History className="w-4 h-4 text-[#0284C7]" />
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Recent Account Activity
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Your latest milestones across DSA, Projects, Resumes, and Applications
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={fetchActivities}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-sky-50 text-[#0284C7] hover:bg-sky-100 border border-sky-200/80 cursor-pointer"
            >
              Refresh
            </button>
          </div>

          {activityLoading ? (
            <div className="space-y-3">
              <SkeletonCard />
            </div>
          ) : activities.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              No recent activity logged yet. Start solving problems, tracking applications, or running ATS checks!
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {activities.map((item) => (
                <li
                  key={item._id}
                  className="py-3 flex items-center justify-between gap-4 text-xs sm:text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 border border-sky-200/80 shrink-0">
                      {item.type}
                    </span>
                    <span className="text-slate-800 dark:text-slate-200 font-medium truncate">
                      {item.message}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {new Date(item.createdAt).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* ── Cert Modal ────────────────────────────────────────────────────────── */}
      {isCertModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cert-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 ct-backdrop-fade"
        >
          <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md max-h-[90dvh] overflow-y-auto shadow-xl p-5 sm:p-6 space-y-4 ct-modal-pop">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 id="cert-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                {editingCert ? 'Edit Certification' : 'Add Certification'}
              </h3>
              <button
                onClick={() => setIsCertModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCertSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Certification Name *
                </label>
                <input
                  type="text"
                  value={certFormData.name}
                  onChange={(e) => {
                    setCertFormData({ ...certFormData, name: e.target.value });
                    if (certErrors.name) setCertErrors({ ...certErrors, name: '' });
                  }}
                  placeholder="e.g. AWS Certified Developer"
                  className={`w-full bg-slate-50 dark:bg-slate-900 border rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white outline-none ${
                    certErrors.name ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700 focus:border-[#0EA5E9]'
                  }`}
                />
                {certErrors.name && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{certErrors.name}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Issuing Organization *
                </label>
                <input
                  type="text"
                  value={certFormData.organization}
                  onChange={(e) => {
                    setCertFormData({ ...certFormData, organization: e.target.value });
                    if (certErrors.organization) setCertErrors({ ...certErrors, organization: '' });
                  }}
                  placeholder="e.g. Amazon Web Services / Coursera"
                  className={`w-full bg-slate-50 dark:bg-slate-900 border rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white outline-none ${
                    certErrors.organization ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700 focus:border-[#0EA5E9]'
                  }`}
                />
                {certErrors.organization && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{certErrors.organization}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Issue Date
                  </label>
                  <input
                    type="date"
                    value={certFormData.issueDate}
                    onChange={(e) => setCertFormData({ ...certFormData, issueDate: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-[#0EA5E9] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Credential Link
                  </label>
                  <input
                    type="url"
                    placeholder="https://…"
                    value={certFormData.credentialUrl}
                    onChange={(e) => {
                      setCertFormData({ ...certFormData, credentialUrl: e.target.value });
                      if (certErrors.credentialUrl) setCertErrors({ ...certErrors, credentialUrl: '' });
                    }}
                    className={`w-full bg-slate-50 dark:bg-slate-900 border rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white outline-none ${
                      certErrors.credentialUrl ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700 focus:border-[#0EA5E9]'
                    }`}
                  />
                  {certErrors.credentialUrl && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{certErrors.credentialUrl}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Related Skills (comma-separated)
                </label>
                <input
                  type="text"
                  placeholder="e.g. AWS, Cloud Computing, Docker"
                  value={certFormData.relatedSkills}
                  onChange={(e) => setCertFormData({ ...certFormData, relatedSkills: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-[#0EA5E9] outline-none"
                />
              </div>

              <div className="flex items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCertModalOpen(false)}
                  className="px-4 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={profileSubmitting}
                  className="px-5 py-1.5 text-xs font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white rounded-full shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {profileSubmitting ? 'Saving…' : editingCert ? 'Save Changes' : 'Add Certification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ConfirmDialogs & Delete Account Modal */}
      <ConfirmDialog
        isOpen={Boolean(deleteCertConfirmId)}
        title="Delete Certification?"
        message="Delete this certification? This cannot be undone."
        confirmLabel="Delete Certification"
        isDestructive={true}
        loading={profileSubmitting}
        onConfirm={() => handleDeleteCert(deleteCertConfirmId)}
        onCancel={() => setDeleteCertConfirmId(null)}
      />

      <ConfirmDialog
        isOpen={isResetDemoConfirmOpen}
        title="Reset Demo Data"
        message="Are you sure you want to reset all mock data for this demo account? This will restore the default problems, projects, applications, and activity history."
        confirmLabel="Reset Everything"
        isDestructive={true}
        loading={resettingDemo}
        onConfirm={handleResetDemo}
        onCancel={() => setIsResetDemoConfirmOpen(false)}
      />

      <ProfilePhotoModal
        isOpen={isPhotoModalOpen}
        currentAvatarUrl={currentUser?.avatarUrl || ''}
        initials={getInitials(currentUser?.name)}
        saving={savingPhoto}
        onSave={handleSavePhoto}
        onRemove={handleRemovePhoto}
        onClose={() => setIsPhotoModalOpen(false)}
      />

      {isDeleteAccountOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 ct-backdrop-fade"
        >
          <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-rose-200 dark:border-rose-500/40 w-full max-w-md max-h-[90dvh] overflow-y-auto shadow-xl p-5 sm:p-6 space-y-4 ct-modal-pop">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
                <h3 id="delete-account-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                  Delete Account Permanently
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsDeleteAccountOpen(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              This action is irreversible and removes all your saved problems, projects, job applications, weekly goals, and mock test history. Enter your password to confirm.
            </p>

            <form onSubmit={handleDeleteAccount} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Current Password *
                </label>
                <input
                  type="password"
                  value={deletePassword}
                  onChange={(e) => {
                    setDeletePassword(e.target.value);
                    if (deletePasswordError) setDeletePasswordError('');
                  }}
                  placeholder="Enter your password"
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-rose-500 outline-none"
                />
                {deletePasswordError && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{deletePasswordError}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsDeleteAccountOpen(false)}
                  className="px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deletingAccount}
                  className="px-4 py-1.5 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {deletingAccount ? 'Deleting…' : 'Delete My Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Account;
