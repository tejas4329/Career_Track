const DEFAULT_TTL_MS = 30 * 1000;

const notificationCache = new Map();
const inFlightRequests = new Map();

export const getNotificationCacheKey = (user) =>
  user?._id ? `${String(user._id)}:${user?.domain || 'mern'}` : null;

export const getCachedNotifications = (cacheKey, ttlMs = DEFAULT_TTL_MS) => {
  if (!cacheKey) return null;
  const entry = notificationCache.get(cacheKey);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > ttlMs) {
    notificationCache.delete(cacheKey);
    return null;
  }
  return entry.items;
};

export const setCachedNotifications = (cacheKey, items) => {
  if (!cacheKey) return;
  notificationCache.set(cacheKey, { items, timestamp: Date.now() });
};

export const getInFlightNotificationPromise = (cacheKey) =>
  cacheKey ? inFlightRequests.get(cacheKey) || null : null;

export const setInFlightNotificationPromise = (cacheKey, promise) => {
  if (!cacheKey) return;
  if (promise) {
    inFlightRequests.set(cacheKey, promise);
  } else {
    inFlightRequests.delete(cacheKey);
  }
};

export const clearNotificationCache = () => {
  notificationCache.clear();
  inFlightRequests.clear();
};
