import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import ErrorBoundary from './components/common/ErrorBoundary';
import ServerWakeBanner from './components/common/ServerWakeBanner';
import AppLayout from './components/AppLayout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import DSA from './pages/DSA';
import Projects from './pages/Projects';
import Applications from './pages/Applications';
import Jobs from './pages/Jobs';
import Account from './pages/Account';
import Skills from './pages/Skills';
import Goals from './pages/Goals';
import InterviewPrep from './pages/InterviewPrep';
import Analytics from './pages/Analytics';
import NotFound from './pages/NotFound';

const LandingPage = lazy(() => import('./pages/landing/LandingPage'));

const PageBoundary = ({ children }) => {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary key={pathname} scope="page">
      {children}
    </ErrorBoundary>
  );
};

const HomeRedirect = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/dashboard" replace />;
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19] flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-[#6c5ce7] border-t-transparent animate-spin" />
        </div>
      }
    >
      <LandingPage />
    </Suspense>
  );
};

function App() {
  return (
    <ErrorBoundary scope="app">
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <Router>
              <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans selection:bg-indigo-600 selection:text-white">
                <ServerWakeBanner />
                <Routes>
                  <Route path="/" element={<PageBoundary><HomeRedirect /></PageBoundary>} />
                  <Route path="/login" element={<PageBoundary><Login /></PageBoundary>} />
                  <Route path="/register" element={<PageBoundary><Register /></PageBoundary>} />

                  {/* Protected Routes wrapped in AppLayout */}
                  <Route element={<ProtectedRoute />}>
                    <Route element={<AppLayout />}>
                      <Route path="/dashboard"    element={<PageBoundary><Dashboard /></PageBoundary>} />
                      <Route path="/dsa"          element={<PageBoundary><DSA /></PageBoundary>} />
                      <Route path="/projects"     element={<PageBoundary><Projects /></PageBoundary>} />
                      <Route path="/applications" element={<PageBoundary><Applications /></PageBoundary>} />
                      <Route path="/jobs"         element={<PageBoundary><Jobs /></PageBoundary>} />
                      <Route path="/skills"       element={<PageBoundary><Skills /></PageBoundary>} />
                      <Route path="/goals"        element={<PageBoundary><Goals /></PageBoundary>} />
                      <Route path="/interview"    element={<PageBoundary><InterviewPrep /></PageBoundary>} />
                      <Route path="/analytics"    element={<PageBoundary><Analytics /></PageBoundary>} />
                      <Route path="/account"      element={<PageBoundary><Account /></PageBoundary>} />

                      {/* Redirect old routes to /account with matching tab */}
                      <Route path="/profile"  element={<Navigate to="/account?tab=profile"  replace />} />
                      <Route path="/settings" element={<Navigate to="/account?tab=security" replace />} />
                    </Route>
                  </Route>

                  {/* 404 Not Found */}
                  <Route path="*" element={<PageBoundary><NotFound /></PageBoundary>} />
                </Routes>
              </div>
            </Router>
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
