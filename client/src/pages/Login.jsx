import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  Compass,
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

const BENEFITS = [
  'Track concept-grouped Core 75 DSA & SQL 30 sheets',
  'Verify project portfolios with interactive checklists',
  'Monitor application stages with round notifications',
  'Measure your 4-pillar placement readiness score',
];

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState('');
  const [formErrors, setFormErrors] = useState({});

  const { login } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const navigate = useNavigate();

  const validate = () => {
    const errs = {};
    if (!email.trim()) {
      errs.email = 'Email address is required.';
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      errs.email = 'Please enter a valid email address.';
    }
    if (!password) {
      errs.password = 'Password is required.';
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
      await login(email, password);
      navigate('/dashboard');
    } catch (err) {
      setLocalError(err.message || 'Failed to login');
    } finally {
      setIsSubmitting(false);
    }
  };

  const fillDemo = () => {
    setEmail('demo@careertrack.dev');
    setPassword('Demo@123');
    setFormErrors({});
    setLocalError('');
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

        <div className="bg-white/95 dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-[0_12px_36px_-12px_rgba(15,23,42,0.08)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 lg:min-h-[580px] ct-app-card-enter">
          {/* Left Side on Desktop (Hidden on Mobile for focused single-screen sign-in): Brand Identity & Value Props */}
          <div className="hidden lg:flex lg:col-span-5 bg-gradient-to-br from-[#0369A1] via-[#0284C7] to-[#0EA5E9] text-white p-10 flex-col justify-between relative overflow-hidden">
            {/* Ambient subtle decoration */}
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
                  The placement preparation workspace for engineers.
                </h2>
                <p className="text-xs text-sky-50/90 leading-relaxed">
                  Turn scattered preparation into measurable campus placement readiness with evidence-backed analytics.
                </p>
              </div>

              {/* 4 Benefits */}
              <div className="space-y-3.5 pt-3">
                {BENEFITS.map((benefit, idx) => (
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

            {/* Bottom Demo Student Quick Fill */}
            <div className="pt-8 relative z-10 border-t border-white/20 mt-6">
              <div className="flex items-center justify-between gap-2 text-xs text-sky-50">
                <span>Testing the platform?</span>
                <button
                  type="button"
                  onClick={fillDemo}
                  className="font-semibold text-[#0369A1] bg-white hover:bg-sky-50 px-3.5 py-1.5 rounded-full transition-all hover:-translate-y-0.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white shadow-xs"
                >
                  Fill Demo Account
                </button>
              </div>
            </div>
          </div>

          {/* Right Side on Desktop (Full Clean Card on Mobile): Login Form */}
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-12 flex flex-col justify-center space-y-5 sm:space-y-6">
            <div className="space-y-1 text-center lg:text-left">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Welcome Back
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Sign in to your CareerTrack preparation workspace.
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
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500 dark:text-slate-400">
                    <Mail className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (formErrors.email) setFormErrors({ ...formErrors, email: '' });
                    }}
                    placeholder="student@example.com"
                    aria-label="Email address"
                    className={`w-full bg-slate-50 dark:bg-slate-900/70 border rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 transition-colors outline-none focus:bg-white dark:focus:bg-slate-900 focus-visible:ring-2 ${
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

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Password
                  </label>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500 dark:text-slate-400">
                    <Lock className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (formErrors.password) setFormErrors({ ...formErrors, password: '' });
                    }}
                    placeholder="••••••••"
                    aria-label="Password"
                    className={`w-full bg-slate-50 dark:bg-slate-900/70 border rounded-xl pl-10 pr-10 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 transition-colors outline-none focus:bg-white dark:focus:bg-slate-900 focus-visible:ring-2 ${
                      formErrors.password
                        ? 'border-rose-400 focus-visible:ring-rose-500'
                        : 'border-slate-200 dark:border-slate-700 focus:border-[#0EA5E9] focus-visible:ring-[#0EA5E9]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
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

              <button
                type="submit"
                disabled={isSubmitting}
                className="group w-full bg-[#0EA5E9] hover:bg-[#0284C7] hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-5 rounded-full shadow-xs shadow-sky-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer mt-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] focus-visible:ring-offset-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In to Workspace</span>
                    <ArrowRight
                      className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </>
                )}
              </button>

              {/* Subtle Demo Account Trigger for Mobile */}
              <button
                type="button"
                onClick={fillDemo}
                className="lg:hidden w-full bg-slate-50 dark:bg-slate-900/80 hover:bg-sky-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/90 dark:border-slate-700 font-semibold py-2.5 px-4 rounded-full text-xs transition-colors cursor-pointer"
              >
                Try Demo Account
              </button>
            </form>

            {/* Footer registration link */}
            <div className="pt-2 text-center text-sm text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800">
              Don't have an account yet?{' '}
              <Link
                to="/register"
                className="text-[#0284C7] dark:text-sky-400 hover:text-sky-800 dark:hover:text-sky-300 font-semibold underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] rounded"
              >
                Register here
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
