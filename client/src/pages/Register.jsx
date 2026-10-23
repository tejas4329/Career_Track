import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Compass,
  User,
  Mail,
  Lock,
  Target,
  AlertCircle,
  ArrowRight,
  Loader2,
  CheckCircle2,
} from 'lucide-react';

import { DOMAIN_OPTIONS } from '../config/domains';

const Register = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    domain: 'mern',
    targetRole: 'MERN Developer',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState('');
  const [formErrors, setFormErrors] = useState({});

  const { register } = useAuth();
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
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-6">
      <div className="w-full max-w-5xl mx-auto p-4 sm:p-6 lg:p-8">
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[620px]">
          
          {/* Left Side: Brand Identity & Value Props */}
          <div className="lg:col-span-5 bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-950 text-white p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
            <div className="absolute -right-12 -bottom-12 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute top-10 right-10 w-32 h-32 bg-purple-500/10 rounded-full blur-2xl pointer-events-none" />

            <div className="space-y-6 relative z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-600/30">
                  <Compass className="w-5 h-5" />
                </div>
                <div>
                  <span className="font-extrabold text-xl tracking-tight block">CareerTrack</span>
                  <span className="text-xs text-indigo-200 font-medium tracking-wide">
                    Plan • Practice • Get Placed
                  </span>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <h2 className="text-2xl font-bold text-white tracking-tight leading-snug">
                  Build your career placement edge.
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Join student developers preparing for technical campus interviews and off-campus placements.
                </p>
              </div>

              {/* 4 Benefits */}
              <div className="space-y-3.5 pt-4">
                <div className="flex items-center gap-3 text-xs text-slate-200">
                  <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </div>
                  <span>Real-time Readiness Score calibrated to your role</span>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-200">
                  <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </div>
                  <span>Evidence-based skill engine with zero guesswork</span>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-200">
                  <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </div>
                  <span>Structured interview rounds tracking</span>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-200">
                  <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </div>
                  <span>Weekly goal setting for structured consistency</span>
                </div>
              </div>
            </div>

            <div className="pt-6 relative z-10 border-t border-indigo-900/60 mt-6 text-xs text-indigo-200">
              Free student workspace • No credit card required
            </div>
          </div>

          {/* Right Side: Registration Form */}
          <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-center space-y-5">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Create Account
              </h1>
              <p className="text-sm text-slate-600">
                Launch your personal placement preparation workspace.
              </p>
            </div>

            {/* Error Alert */}
            {localError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-sm flex items-center gap-3">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{localError}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Full Name */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Full Name *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                      <User className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="Alex Rivers"
                      aria-label="Full name"
                      className={`w-full bg-slate-50 border rounded-xl pl-9 pr-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none transition-colors focus:bg-white focus-visible:ring-2 ${
                        formErrors.name
                          ? 'border-rose-400 focus-visible:ring-rose-500'
                          : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                      }`}
                    />
                  </div>
                  {formErrors.name && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.name}</p>
                  )}
                </div>

                {/* Email */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Email Address *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="alex@college.edu"
                      aria-label="Email address"
                      className={`w-full bg-slate-50 border rounded-xl pl-9 pr-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none transition-colors focus:bg-white focus-visible:ring-2 ${
                        formErrors.email
                          ? 'border-rose-400 focus-visible:ring-rose-500'
                          : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                      }`}
                    />
                  </div>
                  {formErrors.email && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.email}</p>
                  )}
                </div>
              </div>

              {/* Career Domain Picker */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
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
                        className={`flex flex-col text-left p-3 rounded-xl border transition-all ${
                          isSelected
                            ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950 shadow-sm ring-1 ring-indigo-500'
                            : 'border-slate-200 bg-slate-50 hover:bg-slate-100/70 text-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className="text-sm font-bold">{opt.name}</span>
                          <span
                            className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                              isSelected ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500 mt-1 line-clamp-1">{opt.description}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Password */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Password *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      type="password"
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="At least 6 chars"
                      aria-label="Password"
                      className={`w-full bg-slate-50 border rounded-xl pl-9 pr-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none transition-colors focus:bg-white focus-visible:ring-2 ${
                        formErrors.password
                          ? 'border-rose-400 focus-visible:ring-rose-500'
                          : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                      }`}
                    />
                  </div>
                  {formErrors.password && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.password}</p>
                  )}
                </div>

                {/* Confirm Password */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Confirm Password *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      type="password"
                      name="confirmPassword"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      placeholder="Repeat password"
                      aria-label="Confirm password"
                      className={`w-full bg-slate-50 border rounded-xl pl-9 pr-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none transition-colors focus:bg-white focus-visible:ring-2 ${
                        formErrors.confirmPassword
                          ? 'border-rose-400 focus-visible:ring-rose-500'
                          : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                      }`}
                    />
                  </div>
                  {formErrors.confirmPassword && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.confirmPassword}</p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-4 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer mt-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Creating Account...</span>
                  </>
                ) : (
                  <>
                    <span>Register & Launch Workspace</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Footer Sign in link */}
            <div className="pt-2 text-center text-sm text-slate-600 border-t border-slate-100">
              Already have an account?{' '}
              <Link
                to="/login"
                className="text-indigo-600 hover:text-indigo-800 font-semibold underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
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
