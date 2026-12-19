import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/common/PageHeader';
import ConfirmDialog from '../components/common/ConfirmDialog';
import NetworkErrorState from '../components/common/NetworkErrorState';
import { SkeletonCard } from '../components/common/Skeleton';
import { useToast } from '../context/ToastContext';
import {
  User as UserIcon,
  Mail,
  Target,
  FileText,
  Globe,
  Award,
  Plus,
  Edit2,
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
} from 'lucide-react';

import { DOMAIN_OPTIONS, getDomain } from '../config/domains';
import {
  resolveUserDomainKey,
  buildProfileFormData,
  hasProfileFormChanges,
  rollbackDomainFields,
  getProfileSaveToastMessage,
} from '../utils/profileDomain';

const TABS = [
  { id: 'profile',  label: 'Profile',  icon: UserIcon },
  { id: 'security', label: 'Security', icon: ShieldCheck },
];

const Account = () => {
  const { user: authUser, updateUser, refreshUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // derive active tab from URL (?tab=security) or default to 'profile'
  const tabParam = searchParams.get('tab');
  const activeTab = TABS.find((t) => t.id === tabParam)?.id ?? 'profile';

  const switchTab = (id) => {
    setSearchParams({ tab: id }, { replace: true });
  };

  // ── Profile tab state ──────────────────────────────────────────────────────
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profileSubmitting, setProfileSubmitting] = useState(false);
  const [profileErrors, setProfileErrors] = useState({});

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
    name: '', organization: '',
    issueDate: new Date().toISOString().split('T')[0],
    credentialUrl: '', relatedSkills: '',
  });

  const demoEmails = ['demo@careertrack.dev', 'analyst@careertrack.dev'];
  const currentUser = authUser || profile;
  const isDemoUser =
    demoEmails.includes((authUser?.email || '').toLowerCase()) ||
    demoEmails.includes((profile?.email || '').toLowerCase());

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
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to fetch profile';
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProfile(); }, []);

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
    if (!hasProfileFormChanges(formData, savedUser)) return;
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
          dsaProblems: Number(formData.dsaTarget) > 0 ? Number(formData.dsaTarget) : (formData.domain === 'data_analyst' ? 100 : 150),
        },
      };
      const res = await API.patch('/me', payload);
      if (res.data.success) {
        const updatedUser = res.data.data;
        if (updateUser) updateUser(updatedUser);
        setProfile(updatedUser);
        setFormData(buildProfileFormData(updatedUser));
        toast.success(getProfileSaveToastMessage(previousDomain, updatedUser));
      }
    } catch (err) {
      setFormData((prev) => rollbackDomainFields(prev, savedUser));
      toast.error(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setProfileSubmitting(false);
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
    setCertFormData({ name: '', organization: '', issueDate: new Date().toISOString().split('T')[0], credentialUrl: '', relatedSkills: '' });
    setIsCertModalOpen(true);
  };

  const handleOpenEditCert = (cert) => {
    setEditingCert(cert);
    setCertErrors({});
    setCertFormData({
      name:          cert.name,
      organization:  cert.organization,
      issueDate:     cert.issueDate ? new Date(cert.issueDate).toISOString().split('T')[0] : '',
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
          ? certFormData.relatedSkills.split(',').map((s) => s.trim()).filter(Boolean)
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
  const isEmailChange = Boolean(normalizedEmailInput && normalizedEmailInput !== savedEmail.toLowerCase());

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
      const payload = { email: normalizedEmailInput };
      if (isEmailChange) {
        payload.currentPassword = emailCurrentPassword;
      }
      const res = await API.put('/settings', payload);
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
    const parts = name.trim().split(' ');
    return parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.slice(0, 2).toUpperCase();
  };

  const certs = profile?.certifications || [];

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <PageHeader title="Account" subtitle="Manage your profile, links, certifications, and security settings." />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (loadError && !profile) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <PageHeader title="Account" subtitle="Manage your profile, links, certifications, and security settings." />
        <NetworkErrorState title="Could not load your account" message={loadError} onRetry={fetchProfile} />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Account"
        subtitle="Manage your profile, links, certifications, and security settings."
      />

      {/* Avatar + name summary */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-indigo-600 text-white font-bold text-xl flex items-center justify-center shadow-xs shrink-0">
              {getInitials(currentUser?.name)}
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                {currentUser?.name || 'Student Candidate'}
              </h2>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                <span className="font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                  {getDomain(resolveUserDomainKey(currentUser)).name}
                </span>
                <span className="flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-slate-500" />
                  {currentUser?.email}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="flex border-b border-slate-200 gap-2">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => switchTab(id)}
            aria-selected={activeTab === id}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              activeTab === id
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* ── Profile tab ──────────────────────────────────────────────────────── */}
      {activeTab === 'profile' && (
        <div className="space-y-6">
          {/* Profile details form */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex items-center gap-2 pb-4 border-b border-slate-100">
              <UserIcon className="w-4 h-4 text-indigo-600" />
              <div>
                <h3 className="text-base font-bold text-slate-900">Personal Information</h3>
                <p className="text-xs text-slate-600 mt-0.5">Your core candidate profile and primary target role</p>
              </div>
            </div>

            <form onSubmit={handleProfileSubmit} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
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
                    className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus-visible:ring-2 outline-none ${
                      profileErrors.name
                        ? 'border-rose-400 focus-visible:ring-rose-500'
                        : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                    }`}
                  />
                  {profileErrors.name && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{profileErrors.name}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    disabled
                    value={formData.email}
                    className="w-full bg-slate-100/70 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-500 cursor-not-allowed outline-none"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Need to change your login email? Update it in the{' '}
                    <button
                      type="button"
                      onClick={() => switchTab('security')}
                      className="text-indigo-600 hover:underline font-semibold cursor-pointer"
                    >
                      Security tab
                    </button>
                    .
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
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
                            dsaTarget: prev.domain !== opt.key ? (opt.key === 'data_analyst' ? 100 : 150) : prev.dsaTarget,
                          }))
                        }
                        className={`flex flex-col text-left p-3.5 rounded-xl border transition-all ${
                          isSelected
                            ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950 shadow-sm ring-1 ring-indigo-500'
                            : 'border-slate-200 bg-slate-50 hover:bg-slate-100/70 text-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className="text-sm font-bold">{opt.name}</span>
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                              isSelected ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500 mt-1">{opt.description}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  {formData.domain === 'data_analyst' ? 'Practice Target (SQL & Python Exercises)' : 'DSA Target (Problems)'}
                </label>
                <input
                  type="number"
                  min="1"
                  max="1000"
                  value={formData.dsaTarget}
                  onChange={(e) => setFormData({ ...formData, dsaTarget: e.target.value })}
                  placeholder={formData.domain === 'data_analyst' ? 'e.g. 100' : 'e.g. 150'}
                  aria-label="Set practice target problems"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none"
                />
                <p className="text-xs text-slate-500 mt-1">
                  Changing domain keeps all your logs and projects, seeds missing domain skills, and recalculates readiness.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Bio / Summary
                </label>
                <textarea
                  rows={3}
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  placeholder="Tell recruiters about yourself and your technical interests..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none resize-none"
                />
              </div>

              {/* External Links */}
              <div className="pt-2 border-t border-slate-100 space-y-4">
                <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Professional & Portfolio Links
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    { key: 'githubUrl',   label: 'GitHub URL',   placeholder: 'https://github.com/…' },
                    { key: 'linkedinUrl', label: 'LinkedIn URL', placeholder: 'https://linkedin.com/in/…' },
                    { key: 'resumeUrl',   label: 'Resume URL',   placeholder: 'https://drive.google.com/…' },
                  ].map(({ key, label, placeholder }) => (
                    <div key={key}>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">{label}</label>
                      <input
                        type="url"
                        value={formData[key]}
                        onChange={(e) => {
                          setFormData({ ...formData, [key]: e.target.value });
                          if (profileErrors[key]) setProfileErrors({ ...profileErrors, [key]: '' });
                        }}
                        placeholder={placeholder}
                        className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus-visible:ring-2 outline-none ${
                          profileErrors[key]
                            ? 'border-rose-400 focus-visible:ring-rose-500'
                            : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                        }`}
                      />
                      {profileErrors[key] && (
                        <p className="text-xs text-rose-600 mt-1 font-medium">{profileErrors[key]}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={profileSubmitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                >
                  {profileSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  {profileSubmitting ? 'Saving…' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>

          {/* Certifications */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Verified Certifications</h3>
                <p className="text-xs text-slate-600 mt-0.5">Certifications strengthen your verified skill ratings</p>
              </div>
              <button
                onClick={handleOpenAddCert}
                aria-label="Add certification"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <Plus className="w-3.5 h-3.5" /> Add Certification
              </button>
            </div>

            {certs.length === 0 ? (
              <div className="text-center py-8 text-slate-600 text-xs">
                <Award className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p>No certifications added yet. Click "+ Add Certification" to verify course credentials.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {certs.map((cert) => (
                  <div
                    key={cert._id}
                    className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-white transition-all flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-bold text-sm text-slate-900 leading-snug">{cert.name}</h4>
                        {cert.credentialUrl && (
                          <a
                            href={cert.credentialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-500 hover:text-indigo-600 transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
                            title="Verify credential"
                            aria-label={`Verify credential for ${cert.name}`}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                      <div className="text-xs text-slate-600">
                        Issuer: <strong className="text-slate-800">{cert.organization}</strong>
                      </div>
                      {cert.issueDate && (
                        <div className="text-xs text-slate-600 flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-slate-500" />
                          Issued: {new Date(cert.issueDate).toLocaleDateString()}
                        </div>
                      )}
                      {cert.relatedSkills?.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {cert.relatedSkills.map((sk, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded text-[11px] font-medium bg-white text-slate-700 border border-slate-200"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-end gap-1 pt-2 border-t border-slate-100">
                      <button
                        onClick={() => handleOpenEditCert(cert)}
                        className="p-1 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                        title="Edit certification"
                        aria-label={`Edit ${cert.name}`}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteCertConfirmId(cert._id)}
                        className="p-1 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                        title="Delete certification"
                        aria-label={`Delete ${cert.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Security tab ─────────────────────────────────────────────────────── */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          {/* Change Email */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex items-center gap-2 pb-4 border-b border-slate-100">
              <Mail className="w-4 h-4 text-indigo-600" />
              <div>
                <h3 className="text-base font-bold text-slate-900">Change Email Address</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Requires your current password and signs out older sessions
                </p>
              </div>
            </div>

            <form onSubmit={handleUpdateEmail} className="space-y-4">
              <div>
                <label
                  htmlFor="settings-email-input"
                  className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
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
                  className={`w-full px-3.5 py-2.5 bg-slate-50 border rounded-xl text-slate-900 text-sm focus:bg-white focus-visible:ring-2 outline-none disabled:bg-slate-100/70 disabled:text-slate-500 disabled:cursor-not-allowed ${
                    emailErrors.email
                      ? 'border-rose-400 focus-visible:ring-rose-500'
                      : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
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
                    className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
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
                    className={`w-full px-3.5 py-2.5 bg-slate-50 border rounded-xl text-slate-900 text-sm focus:bg-white focus-visible:ring-2 outline-none ${
                      emailErrors.currentPassword
                        ? 'border-rose-400 focus-visible:ring-rose-500'
                        : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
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
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-sm rounded-xl transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                >
                  <Mail className="w-4 h-4 text-slate-500" />
                  {isDemoUser ? 'Disabled for Demo Account' : emailLoading ? 'Updating…' : 'Update Email'}
                </button>
              </div>
            </form>
          </div>

          {/* Change Password */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex items-center gap-2 pb-4 border-b border-slate-100">
              <ShieldCheck className="w-4 h-4 text-indigo-600" />
              <div>
                <h3 className="text-base font-bold text-slate-900">Change Password</h3>
                <p className="text-xs text-slate-600 mt-0.5">Use a strong password you don't use elsewhere</p>
              </div>
            </div>

            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Current Password *
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    if (passwordErrors.currentPassword) setPasswordErrors({ ...passwordErrors, currentPassword: '' });
                  }}
                  placeholder="••••••••"
                  className={`w-full px-3.5 py-2.5 bg-slate-50 border rounded-xl text-slate-900 text-sm focus:bg-white focus-visible:ring-2 outline-none ${
                    passwordErrors.currentPassword
                      ? 'border-rose-400 focus-visible:ring-rose-500'
                      : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                  }`}
                />
                {passwordErrors.currentPassword && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{passwordErrors.currentPassword}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    New Password *
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (passwordErrors.newPassword) setPasswordErrors({ ...passwordErrors, newPassword: '' });
                    }}
                    placeholder="At least 6 characters"
                    className={`w-full px-3.5 py-2.5 bg-slate-50 border rounded-xl text-slate-900 text-sm focus:bg-white focus-visible:ring-2 outline-none ${
                      passwordErrors.newPassword
                        ? 'border-rose-400 focus-visible:ring-rose-500'
                        : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                    }`}
                  />
                  {passwordErrors.newPassword && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{passwordErrors.newPassword}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Confirm New Password *
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (passwordErrors.confirmPassword) setPasswordErrors({ ...passwordErrors, confirmPassword: '' });
                    }}
                    placeholder="Repeat new password"
                    className={`w-full px-3.5 py-2.5 bg-slate-50 border rounded-xl text-slate-900 text-sm focus:bg-white focus-visible:ring-2 outline-none ${
                      passwordErrors.confirmPassword
                        ? 'border-rose-400 focus-visible:ring-rose-500'
                        : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                    }`}
                  />
                  {passwordErrors.confirmPassword && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{passwordErrors.confirmPassword}</p>
                  )}
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={passLoading || isDemoUser}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-sm rounded-xl transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                >
                  <Lock className="w-4 h-4 text-slate-500" />
                  {isDemoUser ? 'Disabled for Demo Account' : passLoading ? 'Updating…' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>

          {/* Export Data */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Download className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900">Export Your Data</h3>
              </div>
              <p className="text-xs text-slate-600">
                Download a complete JSON copy of your profile, problems, projects, applications, goals, and test attempts.
              </p>
            </div>
            <button
              id="export-data-btn"
              type="button"
              onClick={handleExportData}
              disabled={exportingData}
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              {exportingData ? 'Exporting…' : 'Download JSON'}
            </button>
          </div>

          {/* Demo User Data Reset (Visible only for demo user) */}
          {isDemoUser && (
            <div className="bg-amber-50/60 rounded-2xl border border-amber-200 p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-amber-600" />
                  <h3 className="text-sm font-bold text-slate-900">Reset Demo Data</h3>
                </div>
                <p className="text-xs text-slate-600">Re-runs the default seed for this demo account, resetting all problems, projects, applications, and goals.</p>
              </div>
              <button
                id="reset-demo-data-btn"
                type="button"
                onClick={() => setIsResetDemoConfirmOpen(true)}
                disabled={resettingDemo}
                className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${resettingDemo ? 'animate-spin' : ''}`} />
                {resettingDemo ? 'Resetting…' : 'Reset Demo Data'}
              </button>
            </div>
          )}

          {/* Sign out */}
          <div className="bg-white rounded-2xl border border-rose-200 p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900">Sign Out of Session</h3>
              <p className="text-xs text-slate-600">Safely terminate your current authenticated session on this browser.</p>
            </div>
            <button
              id="account-sign-out-btn"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>

          {/* Delete Account */}
          <div className="bg-rose-50/40 rounded-2xl border border-rose-200 p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <h3 className="text-sm font-bold text-slate-900">Delete Account</h3>
              </div>
              <p className="text-xs text-slate-600">
                {isDemoUser
                  ? 'Demo accounts cannot be deleted. Use Reset Demo Data above instead.'
                  : 'Permanently delete your account and all problems, projects, applications, goals, and activity records.'}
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

      {/* ── Cert Modal ────────────────────────────────────────────────────────── */}
      {isCertModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cert-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 ct-backdrop-fade"
        >
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-xl p-6 space-y-4 ct-modal-pop">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 id="cert-modal-title" className="text-base font-bold text-slate-900">
                {editingCert ? 'Edit Certification' : 'Add Certification'}
              </h3>
              <button
                onClick={() => setIsCertModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCertSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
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
                  className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus-visible:ring-2 outline-none ${
                    certErrors.name
                      ? 'border-rose-400 focus-visible:ring-rose-500'
                      : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                  }`}
                />
                {certErrors.name && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{certErrors.name}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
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
                  className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus-visible:ring-2 outline-none ${
                    certErrors.organization
                      ? 'border-rose-400 focus-visible:ring-rose-500'
                      : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                  }`}
                />
                {certErrors.organization && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{certErrors.organization}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Issue Date
                  </label>
                  <input
                    type="date"
                    value={certFormData.issueDate}
                    onChange={(e) => setCertFormData({ ...certFormData, issueDate: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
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
                    className={`w-full bg-slate-50 border rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus-visible:ring-2 outline-none ${
                      certErrors.credentialUrl
                        ? 'border-rose-400 focus-visible:ring-rose-500'
                        : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                    }`}
                  />
                  {certErrors.credentialUrl && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{certErrors.credentialUrl}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Related Skills (comma-separated)
                </label>
                <input
                  type="text"
                  placeholder="e.g. AWS, Cloud Computing, Docker"
                  value={certFormData.relatedSkills}
                  onChange={(e) => setCertFormData({ ...certFormData, relatedSkills: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCertModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={profileSubmitting}
                  className="px-4 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                >
                  {profileSubmitting ? 'Saving…' : editingCert ? 'Save Changes' : 'Add Certification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Reusable ConfirmDialog for Certification Deletion ────────────────── */}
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

      {/* ── ConfirmDialog for Demo User Reset ─────────────────────────────────── */}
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

      {/* ── Delete Account Password Confirmation Modal ────────────────────────── */}
      {isDeleteAccountOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 ct-backdrop-fade"
        >
          <div className="bg-white rounded-2xl border border-rose-200 w-full max-w-md shadow-xl p-6 space-y-4 ct-modal-pop">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
                <h3 id="delete-account-modal-title" className="text-base font-bold text-slate-900">
                  Delete Account Permanently
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsDeleteAccountOpen(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              This action is irreversible and removes all your saved problems, projects, job applications, weekly goals, and mock test history. Enter your password to confirm.
            </p>

            <form onSubmit={handleDeleteAccount} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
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
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-rose-500 outline-none"
                />
                {deletePasswordError && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{deletePasswordError}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsDeleteAccountOpen(false)}
                  className="px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-xl cursor-pointer"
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
