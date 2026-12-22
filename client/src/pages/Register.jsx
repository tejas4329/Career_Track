import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  Compass,
  User,
  Mail,
  Lock,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Loader2,
  CheckCircle2,
  Eye,
  EyeOff,
  Sun,
  Moon,
} from 'lucide-react';

import { DOMAIN_OPTIONS } from '../config/domains';

const REGISTER_BENEFITS = [
  'Real-time 4-pillar Readiness Score calibrated to your track',
  'Concept-grouped Core 75 DSA & SQL 30 problem sheets',
  'Jobs Discover matches, pipeline stages & round alerts',
  'Mode-first Prep Hub with timed quizzes & mock exams',
];

const Register = () => {
  const [searchParams] = useSearchParams();
  const initialDomain = DOMAIN_OPTIONS.find(
    (opt) => opt.key === searchParams.get('domain')
  );

  const [formData, setFormData] = useState(() => ({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    domain: initialDomain ? initialDomain.key : 'mern',
    targetRole: initialDomain ? initialDomain.name : 'MERN Developer',
  }));
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState('');
  const [formErrors, setFormErrors] = useState({});

  const { register } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validate = () => {
    const errs = {};
    const { name, email, password, confirmPassword } = formData;

    if (!name.trim()) errs.name = 'Full name is required.';
    if (!email.trim()) {
      errs.email = 'Email address is required.';
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      errs.email = 'Please enter a valid email address.';
    }
    if (!password) {
      errs.password = 'Password is required.';
    } else if (password.length < 6) {
      errs.password = 'Password must be at least 6 characters.';
    }
    if (!confirmPassword) {
      errs.confirmPassword = 'Confirm your password.';
    } else if (password !== confirmPassword) {
      errs.confirmPassword = 'Passwords do not match.';
    }

    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');

    if (!validate()) {
      return;
    }

    try {
      setIsSubmitting(true);
      await register(formData);
      navigate('/dashboard');
    } catch (err) {
      setLocalError(err.message || 'Registration failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-transparent flex flex-col justify-center py-4 sm:py-6">
      <div className="w-full max-w-md lg:max-w-5xl mx-auto px-4 py-3 sm:p-6 lg:p-8 space-y-4">
        {/* Top Utility Strip */}
        <div className="flex items-center justify-between px-1 ct-app-card-enter">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>

          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
            aria-label={
              resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
            }
            className="p-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-[#131B2E] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-2xs transition-colors cursor-pointer"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Centered Minimal Brand Header (Mobile only — desktop uses left split panel) */}
        <div className="flex lg:hidden flex-col items-center text-center gap-1.5 pb-1 ct-app-card-enter">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#0369A1] to-[#0EA5E9] flex items-center justify-center text-white shadow-sm shadow-sky-500/25">
            <Compass className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="font-extrabold text-lg tracking-tight text-slate-900 dark:text-white leading-none mt-1">
            CareerTrack
          </div>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tracking-wide">
            Plan • Practice • Get Placed
          </p>
        </div>

        <div className="bg-white/95 dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-[0_12px_36px_-12px_rgba(15,23,42,0.08)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 lg:min-h-[620px] ct-app-card-enter">
          {/* Left Side on Desktop (Hidden on Mobile for focused sign-up): Brand Identity & Value Props */}
          <div className="hidden lg:flex lg:col-span-5 bg-gradient-to-br from-[#0369A1] via-[#0284C7] to-[#0EA5E9] text-white p-10 flex-col justify-between relative overflow-hidden">
            <div className="absolute -right-12 -bottom-12 w-64 h-64 bg-white/15 rounded-full blur-3xl pointer-events-none ct-blob-drift" />
            <div className="absolute top-10 right-10 w-32 h-32 bg-sky-200/20 rounded-full blur-2xl pointer-events-none" />

            <div className="space-y-6 relative z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-xs border border-white/25 flex items-center justify-center text-white shadow-md">
                  <Compass className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <span className="font-extrabold text-xl tracking-tight block">CareerTrack</span>
                  <span className="text-xs text-sky-100 font-medium tracking-wide">
                    Plan • Practice • Get Placed
                  </span>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <h2 className="text-2xl font-bold text-white tracking-tight leading-snug">
                  Build your career placement edge.
                </h2>
                <p className="text-xs text-sky-50/90 leading-relaxed">
                  Join student developers preparing for technical campus interviews and off-campus placements.
                </p>
              </div>

              {/* 4 Benefits */}
              <div className="space-y-3.5 pt-3">
                {REGISTER_BENEFITS.map((benefit, idx) => (
                  <div
                    key={benefit}
                    style={{ animationDelay: `${120 + idx * 60}ms` }}
                    className="flex items-center gap-3 text-xs text-white/95 ct-app-card-enter"
                  >
                    <div className="w-5 h-5 rounded-full bg-white/20 text-white flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </div>
                    <span>{benefit}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-6 relative z-10 border-t border-white/20 mt-6 text-xs text-sky-100">
              Free student workspace • No credit card required
            </div>
          </div>

          {/* Right Side on Desktop (Full Clean Card on Mobile): Registration Form */}
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-12 flex flex-col justify-center space-y-4 sm:space-y-5">
            <div className="space-y-1 text-center lg:text-left">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Create Account
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Launch your personal placement preparation workspace.
              </p>
            </div>

            {/* Error Alert */}
            {localError && (
              <div className="bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200 px-4 py-3 rounded-xl text-sm flex items-center gap-3 ct-panel-reveal">
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" aria-hidden="true" />
                <span>{localError}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Full Name */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Full Name *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500 dark:text-slate-400">
                      <User className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="Alex Rivers"
                      aria-label="Full name"
                      className={`w-full bg-slate-50 dark:bg-slate-900/70 border rounded-xl pl-9 pr-3.5 py-2 text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none transition-colors focus:bg-white dark:focus:bg-slate-900 focus-visible:ring-2 ${
                        formErrors.name
                          ? 'border-rose-400 focus-visible:ring-rose-500'
                          : 'border-slate-200 dark:border-slate-700 focus:border-[#0EA5E9] focus-visible:ring-[#0EA5E9]'
                      }`}
                    />
                  </div>
                  {formErrors.name && (
                    <p className="text-xs text-rose-600 dark:text-rose-400 mt-1 font-medium">
                      {formErrors.name}
                    </p>
                  )}
                </div>

                {/* Email */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Email Address *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500 dark:text-slate-400">
                      <Mail className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="alex@college.edu"
                      aria-label="Email address"
                      className={`w-full bg-slate-50 dark:bg-slate-900/70 border rounded-xl pl-9 pr-3.5 py-2 text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none transition-colors focus:bg-white dark:focus:bg-slate-900 focus-visible:ring-2 ${
                        formErrors.email
                          ? 'border-rose-400 focus-visible:ring-rose-500'
                          : 'border-slate-200 dark:border-slate-700 focus:border-[#0EA5E9] focus-visible:ring-[#0EA5E9]'
                      }`}
                    />
                  </div>
                  {formErrors.email && (
                    <p className="text-xs text-rose-600 dark:text-rose-400 mt-1 font-medium">
                      {formErrors.email}
                    </p>
                  )}
                </div>
              </div>

              {/* Career Domain Picker */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                  Select Career Domain *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                          }))
                        }
                        className={`flex flex-col text-left p-3 rounded-xl border transition-all cursor-pointer ct-card-hover ${
                          isSelected
                            ? 'border-[#0EA5E9] bg-sky-50/75 dark:bg-sky-500/15 text-sky-950 dark:text-white shadow-sm ring-1 ring-[#0EA5E9]'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 hover:bg-slate-100/70 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className="text-sm font-bold">{opt.name}</span>
                          <span
                            className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center transition-colors ${
                              isSelected
                                ? 'border-[#0EA5E9] bg-[#0EA5E9]'
                                : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                            }`}
                          >
                            {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                          {opt.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Password */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Password *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500 dark:text-slate-400">
                      <Lock className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="At least 6 chars"
                      aria-label="Password"
                      className={`w-full bg-slate-50 dark:bg-slate-900/70 border rounded-xl pl-9 pr-9 py-2 text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none transition-colors focus:bg-white dark:focus:bg-slate-900 focus-visible:ring-2 ${
                        formErrors.password
                          ? 'border-rose-400 focus-visible:ring-rose-500'
                          : 'border-slate-200 dark:border-slate-700 focus:border-[#0EA5E9] focus-visible:ring-[#0EA5E9]'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {formErrors.password && (
                    <p className="text-xs text-rose-600 dark:text-rose-400 mt-1 font-medium">
                      {formErrors.password}
                    </p>
                  )}
                </div>

                {/* Confirm Password */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Confirm Password *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500 dark:text-slate-400">
                      <Lock className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      name="confirmPassword"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      placeholder="Repeat password"
                      aria-label="Confirm password"
                      className={`w-full bg-slate-50 dark:bg-slate-900/70 border rounded-xl pl-9 pr-9 py-2 text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none transition-colors focus:bg-white dark:focus:bg-slate-900 focus-visible:ring-2 ${
                        formErrors.confirmPassword
                          ? 'border-rose-400 focus-visible:ring-rose-500'
                          : 'border-slate-200 dark:border-slate-700 focus:border-[#0EA5E9] focus-visible:ring-[#0EA5E9]'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                      }
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {formErrors.confirmPassword && (
                    <p className="text-xs text-rose-600 dark:text-rose-400 mt-1 font-medium">
                      {formErrors.confirmPassword}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="group w-full bg-[#0EA5E9] hover:bg-[#0284C7] hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-5 rounded-full shadow-xs shadow-sky-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer mt-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] focus-visible:ring-offset-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Creating Account...</span>
                  </>
                ) : (
                  <>
                    <span>Register & Launch Workspace</span>
                    <ArrowRight
                      className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </>
                )}
              </button>
            </form>

            {/* Footer Sign in link */}
            <div className="pt-2 text-center text-sm text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800">
              Already have an account?{' '}
              <Link
                to="/login"
                className="text-[#0284C7] dark:text-sky-400 hover:text-sky-800 dark:hover:text-sky-300 font-semibold underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] rounded"
              >
                Sign in here
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
