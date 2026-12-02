import axios from 'axios';

const SLOW_THRESHOLD_MS = 4000;
const slowListeners = new Set();
const activeSlowRequests = new Map();
let isServerWaking = false;

const notifySlowListeners = () => {
  const nextState = activeSlowRequests.size > 0 && Array.from(activeSlowRequests.values()).some(Boolean);
  if (nextState !== isServerWaking) {
    isServerWaking = nextState;
    slowListeners.forEach((cb) => cb(isServerWaking));
  }
};

export const subscribeServerWaking = (callback) => {
  slowListeners.add(callback);
  callback(isServerWaking);
  return () => {
    slowListeners.delete(callback);
  };
};

let requestSeq = 0;

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  timeout: 25000,
  headers: {
    'Content-Type': 'application/json',
  },
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem('careertrack_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  const reqId = ++requestSeq;
  config.__reqId = reqId;
  activeSlowRequests.set(reqId, false);

  config.__slowTimer = setTimeout(() => {
    if (activeSlowRequests.has(reqId)) {
      activeSlowRequests.set(reqId, true);
      notifySlowListeners();
    }
  }, SLOW_THRESHOLD_MS);

  return config;
});

const clearRequestTimer = (config) => {
  if (!config) return;
  if (config.__slowTimer) {
    clearTimeout(config.__slowTimer);
    config.__slowTimer = null;
  }
  if (config.__reqId !== undefined) {
    activeSlowRequests.delete(config.__reqId);
    notifySlowListeners();
  }
};

API.interceptors.response.use(
  (response) => {
    clearRequestTimer(response.config);
    return response;
  },
  (error) => {
    clearRequestTimer(error.config);
    if (!error.response) {
      error.isNetworkError = true;
    }
    return Promise.reject(error);
  }
);

export default API;
