import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import PageHeader from '../components/common/PageHeader';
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
  CheckCircle2,
  AlertCircle,
  Save,
  X,
  Calendar,
  Lock,
  LogOut,
  ShieldCheck,
} from 'lucide-react';

// ─── constants ────────────────────────────────────────────────────────────────

const TARGET_ROLES = [
  'MERN Developer',
  'Frontend Developer',
  'Backend Developer',
  'Full Stack Developer',
  'Java Backend Developer',
  'Data Analyst',
  'Software Developer',
];

const TABS = [
  { id: 'profile',  label: 'Profile',  icon: UserIcon },
  { id: 'security', label: 'Security', icon: ShieldCheck },
];

// ─── small Toast component ────────────────────────────────────────────────────

const Toast = ({ message, type = 'success', onDismiss }) => {
  if (!message) return null;
  const isSuccess = type === 'success';
  return (
    <div
      className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm border ${
        isSuccess
          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
          : 'bg-rose-50 border-rose-200 text-rose-800'
      }`}
    >
      {isSuccess ? (
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
      ) : (
        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
      )}
      <span className="flex-1">{message}</span>
      <button
        onClick={onDismiss}
        className="text-current opacity-50 hover:opacity-80 transition-opacity"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

// ─── main component ────────────────────────────────────────────────────────────

const Account = () => {
  const { user: authUser, checkAuthStatus, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // derive active tab from URL (?tab=security) or default to 'profile'
  const tabParam = searchParams.get('tab');
  const activeTab = TABS.find((t) => t.id === tabParam)?.id ?? 'profile';

  const switchTab = (id) => {
    setSearchParams({ tab: id }, { replace: true });
    // clear messages when switching tabs
    setProfileMsg(''); setProfileErr('');
    setPassMsg('');    setPassErr('');
  };

  // ── Profile tab state ──────────────────────────────────────────────────────

  const [profile, setProfile]         = useState(null);
  const [loading, setLoading]         = useState(true);
  const [profileSubmitting, setProfileSubmitting] = useState(false);
  const [profileMsg, setProfileMsg]   = useState('');
  const [profileErr, setProfileErr]   = useState('');

  const [formData, setFormData] = useState({
    name: '', email: '', targetRole: 'MERN Developer',
    bio: '', githubUrl: '', linkedinUrl: '', resumeUrl: '',
  });

  // Certifications
  const [isCertModalOpen,     setIsCertModalOpen]     = useState(false);
  const [editingCert,         setEditingCert]         = useState(null);
  const [deleteCertConfirmId, setDeleteCertConfirmId] = useState(null);
  const [certFormData, setCertFormData] = useState({
    name: '', organization: '',
    issueDate: new Date().toISOString().split('T')[0],
    credentialUrl: '', relatedSkills: '',
  });

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const res = await API.get('/profile');
      if (res.data.success) {
        const d = res.data.data;
        setProfile(d);
        setFormData({
          name:        d.name        || '',
          email:       d.email       || '',
          targetRole:  d.targetRole  || 'MERN Developer',
          bio:         d.bio         || '',
          githubUrl:   d.githubUrl   || '',
          linkedinUrl: d.linkedinUrl || '',
          resumeUrl:   d.resumeUrl   || '',
        });
      }
    } catch (err) {
      setProfileErr(err.response?.data?.message || 'Failed to fetch profile');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProfile(); }, []);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    try {
      setProfileSubmitting(true); setProfileErr('');
      const res = await API.put('/profile', formData);
      if (res.data.success) {
        setProfileMsg('Profile information updated successfully!');
        if (checkAuthStatus) await checkAuthStatus();
        fetchProfile();
        setTimeout(() => setProfileMsg(''), 4000);
      }
    } catch (err) {
      setProfileErr(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setProfileSubmitting(false);
    }
  };

  // cert helpers
  const handleOpenAddCert = () => {
    setEditingCert(null);
    setCertFormData({ name: '', organization: '', issueDate: new Date().toISOString().split('T')[0], credentialUrl: '', relatedSkills: '' });
    setIsCertModalOpen(true);
  };

  const handleOpenEditCert = (cert) => {
    setEditingCert(cert);
    setCertFormData({
      name:          cert.name,
      organization:  cert.organization,
      issueDate:     cert.issueDate ? new Date(cert.issueDate).toISOString().split('T')[0] : '',
      credentialUrl: cert.credentialUrl || '',
      relatedSkills: Array.isArray(cert.relatedSkills) ? cert.relatedSkills.join(', ') : '',
    });
    setIsCertModalOpen(true);
  };

  const handleCertSubmit = async (e) => {
    e.preventDefault();
    try {
      setProfileSubmitting(true); setProfileErr('');
      const payload = {
        ...certFormData,
        relatedSkills: certFormData.relatedSkills
          ? certFormData.relatedSkills.split(',').map((s) => s.trim()).filter(Boolean)
          : [],
      };
      if (editingCert) {
        await API.put(`/profile/certifications/${editingCert._id}`, payload);
        setProfileMsg('Certification updated!');
      } else {
        await API.post('/profile/certifications', payload);
        setProfileMsg('Certification added!');
      }
      setIsCertModalOpen(false);
      fetchProfile();
      setTimeout(() => setProfileMsg(''), 4000);
    } catch (err) {
      setProfileErr(err.response?.data?.message || 'Failed to save certification');
    } finally {
      setProfileSubmitting(false);
    }
  };

  const handleDeleteCert = async (id) => {
    try {
      setProfileSubmitting(true);
      await API.delete(`/profile/certifications/${id}`);
      setProfileMsg('Certification removed!');
      setDeleteCertConfirmId(null);
      fetchProfile();
      setTimeout(() => setProfileMsg(''), 4000);
    } catch (err) {
      setProfileErr(err.response?.data?.message || 'Failed to delete certification');
    } finally {
      setProfileSubmitting(false);
    }
  };

  // ── Security tab state ─────────────────────────────────────────────────────

  const [currentPassword,  setCurrentPassword]  = useState('');
  const [newPassword,      setNewPassword]      = useState('');
  const [confirmPassword,  setConfirmPassword]  = useState('');
  const [passMsg,          setPassMsg]          = useState('');
  const [passErr,          setPassErr]          = useState('');
  const [passLoading,      setPassLoading]      = useState(false);

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setPassMsg(''); setPassErr('');
    if (!currentPassword || !newPassword) {
      setPassErr('Please provide both current and new password'); return;
    }
    if (newPassword.length < 6) {
      setPassErr('New password must be at least 6 characters'); return;
    }
    if (newPassword !== confirmPassword) {
      setPassErr('New passwords do not match'); return;
    }
    try {
      setPassLoading(true);
      const res = await API.put('/settings', { currentPassword, newPassword });
      if (res.data.success) {
        setPassMsg('Password updated successfully!');
        setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
        setTimeout(() => setPassMsg(''), 4000);
      }
    } catch (err) {
      setPassErr(err.response?.data?.message || 'Failed to update password');
    } finally {
      setPassLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  // ── helpers ────────────────────────────────────────────────────────────────

  const getInitials = (name) => {
    if (!name) return 'CT';
    const parts = name.trim().split(' ');
    return parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.slice(0, 2).toUpperCase();
  };

  const certs = profile?.certifications || [];

  if (loading) return <LoadingSpinner fullScreen={false} label="Loading account…" />;

  // ── render ─────────────────────────────────────────────────────────────────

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
              {getInitials(profile?.name)}
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                {profile?.name || 'Student Candidate'}
              </h2>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <span className="font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                  {profile?.targetRole || 'Software Developer'}
                </span>
                <span className="flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  {profile?.email}
                </span>
              </div>
            </div>
          </div>

          {/* Quick links */}
          <div className="flex flex-wrap items-center gap-2 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100">
            {profile?.githubUrl && (
              <a href={profile.githubUrl} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200/80 transition-colors">
                GitHub <ExternalLink className="w-3 h-3 text-slate-400" />
              </a>
            )}
            {profile?.linkedinUrl && (
              <a href={profile.linkedinUrl} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors">
                LinkedIn <ExternalLink className="w-3 h-3 text-blue-400" />
              </a>
            )}
            {profile?.resumeUrl && (
              <a href={profile.resumeUrl} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors">
                <FileText className="w-3.5 h-3.5 text-emerald-600" />
                Resume <ExternalLink className="w-3 h-3 text-emerald-400" />
              </a>
            )}
            {profile?.readinessScore !== undefined && (
              <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800">
                Readiness: <strong className="text-indigo-600">{profile.readinessScore}/100</strong>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            id={`account-tab-${id}`}
            onClick={() => switchTab(id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
              activeTab === id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-700'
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
          <Toast message={profileMsg} type="success" onDismiss={() => setProfileMsg('')} />
          <Toast message={profileErr} type="error"   onDismiss={() => setProfileErr('')} />

          {/* Profile form */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Profile Information</h3>
                <p className="text-xs text-slate-500 mt-0.5">Update your personal details and placement targets</p>
              </div>
            </div>

            <form onSubmit={handleProfileSubmit} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Full Name */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text" required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                  />
                </div>

                {/* Email (read-only) */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email" disabled
                    value={formData.email}
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-500 cursor-not-allowed"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">Email cannot be changed</p>
                </div>
              </div>

              {/* Target Role */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Target Career Role *
                </label>
                <select
                  value={formData.targetRole}
                  onChange={(e) => setFormData({ ...formData, targetRole: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none cursor-pointer"
                >
                  {TARGET_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>

              {/* Bio */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Candidate Bio
                </label>
                <textarea
                  rows={3}
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  placeholder="Brief summary of your academic background, career goals, and specializations…"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none resize-none"
                />
              </div>

              {/* Professional Links */}
              <div className="pt-4 border-t border-slate-100 space-y-4">
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Professional Links &amp; Resume
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    { key: 'githubUrl',   label: 'GitHub Profile URL',          placeholder: 'https://github.com/username' },
                    { key: 'linkedinUrl', label: 'LinkedIn Profile URL',         placeholder: 'https://linkedin.com/in/username' },
                    { key: 'resumeUrl',   label: 'Resume Link (PDF / Drive)',     placeholder: 'https://drive.google.com/…' },
                  ].map(({ key, label, placeholder }) => (
                    <div key={key}>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">{label}</label>
                      <input
                        type="url"
                        value={formData[key]}
                        onChange={(e) => setFormData({ ...formData, [key]: e.target.value })}
                        placeholder={placeholder}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit" disabled={profileSubmitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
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
                <p className="text-xs text-slate-500 mt-0.5">Certifications strengthen your verified skill ratings</p>
              </div>
              <button
                onClick={handleOpenAddCert}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Certification
              </button>
            </div>

            {certs.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-xs">
                <Award className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p>No certifications added yet. Click "+ Add Certification" to verify course credentials.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {certs.map((cert) => (
                  <div key={cert._id}
                    className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-white transition-all flex flex-col justify-between space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-bold text-sm text-slate-900 leading-snug">{cert.name}</h4>
                        {cert.credentialUrl && (
                          <a href={cert.credentialUrl} target="_blank" rel="noopener noreferrer"
                            className="text-slate-400 hover:text-indigo-600 transition-colors shrink-0" title="Verify credential">
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        Issuer: <strong className="text-slate-700">{cert.organization}</strong>
                      </div>
                      {cert.issueDate && (
                        <div className="text-xs text-slate-400 flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          Issued: {new Date(cert.issueDate).toLocaleDateString()}
                        </div>
                      )}
                      {cert.relatedSkills?.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {cert.relatedSkills.map((sk, idx) => (
                            <span key={idx}
                              className="px-2 py-0.5 rounded text-[11px] font-medium bg-white text-slate-600 border border-slate-200">
                              {sk}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-end gap-1 pt-2 border-t border-slate-100">
                      <button onClick={() => handleOpenEditCert(cert)}
                        className="p-1 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-colors cursor-pointer" title="Edit">
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => setDeleteCertConfirmId(cert._id)}
                        className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer" title="Delete">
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
          <Toast message={passMsg} type="success" onDismiss={() => setPassMsg('')} />
          <Toast message={passErr} type="error"   onDismiss={() => setPassErr('')} />

          {/* Change Password */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex items-center gap-2 pb-4 border-b border-slate-100">
              <ShieldCheck className="w-4 h-4 text-indigo-600" />
              <div>
                <h3 className="text-base font-bold text-slate-900">Change Password</h3>
                <p className="text-xs text-slate-500 mt-0.5">Use a strong password you don't use elsewhere</p>
              </div>
            </div>

            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Current Password
                </label>
                <input
                  type="password" required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-sm focus:bg-white focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    New Password
                  </label>
                  <input
                    type="password" required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-sm focus:bg-white focus:border-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Confirm New Password
                  </label>
                  <input
                    type="password" required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-sm focus:bg-white focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit" disabled={passLoading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-sm rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Lock className="w-4 h-4 text-slate-500" />
                  {passLoading ? 'Updating…' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>

          {/* Sign out */}
          <div className="bg-white rounded-2xl border border-rose-200 p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900">Sign Out of Session</h3>
              <p className="text-xs text-slate-500">Safely terminate your current authenticated session on this browser.</p>
            </div>
            <button
              id="account-sign-out-btn"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>
        </div>
      )}

      {/* ── Cert Modal ────────────────────────────────────────────────────────── */}
      {isCertModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {editingCert ? 'Edit Certification' : 'Add Certification'}
              </h3>
              <button onClick={() => setIsCertModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCertSubmit} className="space-y-3.5">
              {[
                { key: 'name',         label: 'Certification Name *', type: 'text', required: true,  placeholder: 'e.g. AWS Certified Developer' },
                { key: 'organization', label: 'Issuing Organization *', type: 'text', required: true, placeholder: 'e.g. Amazon Web Services / Coursera' },
              ].map(({ key, label, type, required, placeholder }) => (
                <div key={key}>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">{label}</label>
                  <input type={type} required={required} placeholder={placeholder}
                    value={certFormData[key]}
                    onChange={(e) => setCertFormData({ ...certFormData, [key]: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                  />
                </div>
              ))}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Issue Date</label>
                  <input type="date" value={certFormData.issueDate}
                    onChange={(e) => setCertFormData({ ...certFormData, issueDate: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Credential Link</label>
                  <input type="url" placeholder="https://…" value={certFormData.credentialUrl}
                    onChange={(e) => setCertFormData({ ...certFormData, credentialUrl: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Related Skills (comma-separated)
                </label>
                <input type="text" placeholder="e.g. AWS, Cloud Computing, Docker"
                  value={certFormData.relatedSkills}
                  onChange={(e) => setCertFormData({ ...certFormData, relatedSkills: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setIsCertModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={profileSubmitting}
                  className="px-4 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50">
                  {profileSubmitting ? 'Saving…' : editingCert ? 'Save Changes' : 'Add Certification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Delete Cert Confirm ───────────────────────────────────────────────── */}
      {deleteCertConfirmId && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-sm shadow-xl p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900">Delete Certification?</h3>
              <p className="text-xs text-slate-500">
                Are you sure you want to remove this certification? This will recalibrate related skill scores.
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button type="button" onClick={() => setDeleteCertConfirmId(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer">
                Cancel
              </button>
              <button type="button" disabled={profileSubmitting}
                onClick={() => handleDeleteCert(deleteCertConfirmId)}
                className="px-4 py-2 text-sm font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Account;
