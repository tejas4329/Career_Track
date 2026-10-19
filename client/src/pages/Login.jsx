import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Compass,
  Mail,
  Lock,
  AlertCircle,
  ArrowRight,
  Loader2,
  CheckCircle2,
} from 'lucide-react';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState('');
  const [formErrors, setFormErrors] = useState({});

  const { login } = useAuth();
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
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center">
      <div className="w-full max-w-5xl mx-auto p-4 sm:p-6 lg:p-8">
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[580px]">
          
          {/* Left Side: Brand Identity & Value Props */}
          <div className="lg:col-span-5 bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-950 text-white p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
            {/* Background subtle decoration */}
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
                  The placement preparation workspace for engineers.
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Turn random preparation into measurable campus placement readiness with evidence-backed skill analytics.
                </p>
              </div>

              {/* 4 Benefits */}
              <div className="space-y-3.5 pt-4">
                <div className="flex items-center gap-3 text-xs text-slate-200">
                  <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </div>
                  <span>Track DSA progress and maintain problem streaks</span>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-200">
                  <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </div>
                  <span>Manage project portfolio with verified code links</span>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-200">
                  <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </div>
                  <span>Track job applications and interview rounds</span>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-200">
                  <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </div>
                  <span>Measure empirical placement readiness score</span>
                </div>
              </div>
            </div>

            {/* Bottom Demo Student Quick Fill */}
            <div className="pt-8 relative z-10 border-t border-indigo-900/60 mt-6">
              <div className="flex items-center justify-between text-xs text-indigo-200">
                <span>Testing the platform?</span>
                <button
                  type="button"
                  onClick={fillDemo}
                  className="font-semibold text-white bg-indigo-600/40 hover:bg-indigo-600/60 border border-indigo-400/30 px-2.5 py-1 rounded-lg transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                >
                  Fill Demo Account
                </button>
              </div>
            </div>
          </div>

          {/* Right Side: Clean Login Form */}
          <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-center space-y-6">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Welcome Back
              </h1>
              <p className="text-sm text-slate-600">
                Sign in to your CareerTrack preparation workspace.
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
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <Mail className="w-4 h-4" />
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
                    className={`w-full bg-slate-50 border rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition-colors outline-none focus:bg-white focus-visible:ring-2 ${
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

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                    Password
                  </label>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (formErrors.password) setFormErrors({ ...formErrors, password: '' });
                    }}
                    placeholder="••••••••"
                    aria-label="Password"
                    className={`w-full bg-slate-50 border rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition-colors outline-none focus:bg-white focus-visible:ring-2 ${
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

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-4 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer mt-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In to Workspace</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Footer registration link */}
            <div className="pt-2 text-center text-sm text-slate-600 border-t border-slate-100">
              Don't have an account yet?{' '}
              <Link
                to="/register"
                className="text-indigo-600 hover:text-indigo-800 font-semibold underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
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
