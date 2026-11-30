import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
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

const HomeRedirect = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? <Navigate to="/dashboard" replace /> : <Navigate to="/login" replace />;
};

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider>
          <Router>
            <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans selection:bg-indigo-600 selection:text-white">
            <Routes>
              <Route path="/" element={<HomeRedirect />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />

              {/* Protected Routes wrapped in AppLayout */}
              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  <Route path="/dashboard"    element={<Dashboard />} />
                  <Route path="/dsa"          element={<DSA />} />
                  <Route path="/projects"     element={<Projects />} />
                  <Route path="/applications" element={<Applications />} />
                  <Route path="/jobs"         element={<Jobs />} />
                  <Route path="/skills"       element={<Skills />} />
                  <Route path="/goals"        element={<Goals />} />
                  <Route path="/interview"    element={<InterviewPrep />} />
                  <Route path="/analytics"    element={<Analytics />} />
                  <Route path="/account"      element={<Account />} />

                  {/* Redirect old routes to /account with matching tab */}
                  <Route path="/profile"  element={<Navigate to="/account?tab=profile"  replace />} />
                  <Route path="/settings" element={<Navigate to="/account?tab=security" replace />} />
                </Route>
              </Route>

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </Router>
      </ToastProvider>
    </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
