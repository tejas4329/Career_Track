import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import ErrorBoundary from './components/common/ErrorBoundary';
import ServerWakeBanner from './components/common/ServerWakeBanner';
import ScrollToTop from './components/common/ScrollToTop';
import AppLayout from './components/AppLayout';
import ProtectedRoute from './components/ProtectedRoute';
import { routeLoaders } from './utils/routeModules';

const LandingPage = lazy(routeLoaders['/']);
const Login = lazy(routeLoaders['/login']);
const Register = lazy(routeLoaders['/register']);
const Dashboard = lazy(routeLoaders['/dashboard']);
const DSA = lazy(routeLoaders['/dsa']);
const Projects = lazy(routeLoaders['/projects']);
const Applications = lazy(routeLoaders['/applications']);
const Resumes = lazy(routeLoaders['/resumes']);
const Jobs = lazy(routeLoaders['/jobs']);
const Skills = lazy(routeLoaders['/skills']);
const Goals = lazy(routeLoaders['/goals']);
const InterviewPrep = lazy(routeLoaders['/interview']);
const Analytics = lazy(routeLoaders['/analytics']);
const Account = lazy(routeLoaders['/account']);
const NotFound = lazy(() => import('./pages/NotFound'));

const RouteFallback = ({ fullScreen = false }) => (
  <div
    className={
      fullScreen
        ? 'min-h-screen bg-[#F4F7FB] dark:bg-[#0B1120] flex items-center justify-center'
        : 'relative min-h-[45vh] w-full'
    }
    aria-busy="true"
    aria-label="Loading view"
  >
    {fullScreen ? (
      <div className="w-8 h-8 rounded-full border-2 border-[#0EA5E9] border-t-transparent animate-spin" />
    ) : (
      <div className="sticky top-0 left-0 right-0 h-0.5 overflow-hidden bg-sky-100/70 dark:bg-sky-950/60">
        <div className="h-full w-1/2 bg-gradient-to-r from-[#0EA5E9] via-[#38BDF8] to-[#0284C7] ct-route-bar" />
      </div>
    )}
  </div>
);

const PageBoundary = ({ children, fullScreen = false }) => {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary key={pathname} scope="page">
      <Suspense fallback={<RouteFallback fullScreen={fullScreen} />}>
        <div key={pathname} className="ct-page-enter">
          {children}
        </div>
      </Suspense>
    </ErrorBoundary>
  );
};

const HomeRedirect = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/dashboard" replace />;
  return <LandingPage />;
};

function App() {
  return (
    <ErrorBoundary scope="app">
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <Router>
              <ScrollToTop />
              <div className="min-h-screen bg-transparent text-slate-900 dark:text-slate-100 font-sans selection:bg-[#0EA5E9] selection:text-white">
                <ServerWakeBanner />
                <Routes>
                  <Route path="/" element={<PageBoundary fullScreen><HomeRedirect /></PageBoundary>} />
                  <Route path="/login" element={<PageBoundary fullScreen><Login /></PageBoundary>} />
                  <Route path="/register" element={<PageBoundary fullScreen><Register /></PageBoundary>} />

                  {/* Protected Routes wrapped in AppLayout */}
                  <Route element={<ProtectedRoute />}>
                    <Route element={<AppLayout />}>
                      <Route path="/dashboard"    element={<PageBoundary><Dashboard /></PageBoundary>} />
                      <Route path="/dsa"          element={<PageBoundary><DSA /></PageBoundary>} />
                      <Route path="/projects"     element={<PageBoundary><Projects /></PageBoundary>} />
                      <Route path="/applications" element={<PageBoundary><Applications /></PageBoundary>} />
                      <Route path="/resumes"      element={<PageBoundary><Resumes /></PageBoundary>} />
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
