export const routeLoaders = {
  '/': () => import('../pages/landing/LandingPage'),
  '/login': () => import('../pages/Login'),
  '/register': () => import('../pages/Register'),
  '/dashboard': () => import('../pages/Dashboard'),
  '/dsa': () => import('../pages/DSA'),
  '/projects': () => import('../pages/Projects'),
  '/applications': () => import('../pages/Applications'),
  '/resumes': () => import('../pages/Resumes'),
  '/jobs': () => import('../pages/Jobs'),
  '/skills': () => import('../pages/Skills'),
  '/goals': () => import('../pages/Goals'),
  '/interview': () => import('../pages/InterviewPrep'),
  '/analytics': () => import('../pages/Analytics'),
  '/account': () => import('../pages/Account'),
};

const preloadedPaths = new Set();

export const preloadRoute = (path) => {
  if (!path) return;
  const cleanPath = String(path).split('?')[0];
  if (preloadedPaths.has(cleanPath)) return;
  const loader = routeLoaders[cleanPath];
  if (!loader) return;
  preloadedPaths.add(cleanPath);
  Promise.resolve()
    .then(() => loader())
    .catch(() => {
      preloadedPaths.delete(cleanPath);
    });
};

let commonPreloadScheduled = false;

export const preloadCommonRoutes = () => {
  if (commonPreloadScheduled || typeof window === 'undefined') return;
  commonPreloadScheduled = true;

  const paths = [
    '/dashboard',
    '/dsa',
    '/projects',
    '/jobs',
    '/applications',
    '/resumes',
    '/skills',
    '/goals',
    '/interview',
    '/analytics',
    '/account',
  ];

  const run = () => {
    paths.forEach((p, idx) => {
      window.setTimeout(() => preloadRoute(p), idx * 45);
    });
  };

  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(run, { timeout: 1200 });
  } else {
    window.setTimeout(run, 450);
  }
};
