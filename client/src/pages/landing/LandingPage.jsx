import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import LandingNavbar from './LandingNavbar';
import HeroSection from './HeroSection';
import FeaturesSection from './FeaturesSection';
import HowItWorksSection from './HowItWorksSection';
import TracksSection from './TracksSection';
import ScreenshotsSection from './ScreenshotsSection';
import FaqSection from './FaqSection';
import CtaBanner from './CtaBanner';
import LandingFooter from './LandingFooter';

const LandingPage = () => {
  const { login } = useAuth();
  const { error: showErrorToast } = useToast();
  const navigate = useNavigate();
  const [demoLoading, setDemoLoading] = useState(false);

  const handleTryDemo = async () => {
    if (demoLoading) return;
    try {
      setDemoLoading(true);
      await login('demo@careertrack.dev', 'Demo@123');
      navigate('/dashboard');
    } catch (err) {
      showErrorToast(err.message || 'Unable to sign in to the demo account right now.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F8FAFC] dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100">
      <LandingNavbar />
      <main>
        <HeroSection onTryDemo={handleTryDemo} demoLoading={demoLoading} />
        <FeaturesSection />
        <HowItWorksSection />
        <TracksSection />
        <ScreenshotsSection />
        <FaqSection />
        <CtaBanner onTryDemo={handleTryDemo} demoLoading={demoLoading} />
      </main>
      <LandingFooter />
    </div>
  );
};

export default LandingPage;

