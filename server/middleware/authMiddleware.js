import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const parseOrigin = (value, { allowPathOrSlash = false } = {}) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'null' || trimmed.includes('*')) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (parsed.username || parsed.password) {
      return null;
    }
    if (
      !allowPathOrSlash &&
      (parsed.pathname !== '/' || parsed.search || parsed.hash || trimmed.endsWith('/'))
    ) {
      return null;
    }
    if (!parsed.origin || parsed.origin === 'null') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
};

export const getAllowedClientOrigins = (clientUrl = process.env.CLIENT_URL) => {
  const allowed = new Set();
  const entries = String(clientUrl || '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  for (const entry of entries) {
    const normalized = parseOrigin(entry, { allowPathOrSlash: true });
    if (normalized) {
      allowed.add(normalized);
    }
  }

  return allowed;
};

export const isTrustedOrigin = (rawOrigin, clientUrl = process.env.CLIENT_URL) => {
  const requestOrigin = parseOrigin(rawOrigin, { allowPathOrSlash: false });
  if (!requestOrigin) return false;
  const allowedOrigins = getAllowedClientOrigins(clientUrl);
  return allowedOrigins.has(requestOrigin);
};

export const protect = async (req, res, next) => {
  let token;
  let authSource = null;

  // Read Bearer token from Authorization header first (primary), fallback to HTTP-only cookie
  if (
    typeof req.headers?.authorization === 'string' &&
    req.headers.authorization.startsWith('Bearer ')
  ) {
    token = req.headers.authorization.slice(7).trim();
    authSource = 'bearer';
  } else if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
    authSource = 'cookie';
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized, no token provided',
    });
  }

  // Enforce strict Origin validation on unsafe methods authenticated via cookie
  const method = String(req.method || 'GET').toUpperCase();
  if (authSource === 'cookie' && !SAFE_METHODS.has(method)) {
    const requestOrigin =
      typeof req.get === 'function' ? req.get('origin') : req.headers?.origin;
    if (!isTrustedOrigin(requestOrigin)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: missing or untrusted request origin',
      });
    }
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User no longer exists',
      });
    }

    const userTokenVersion =
      typeof user.tokenVersion === 'number' && Number.isInteger(user.tokenVersion)
        ? user.tokenVersion
        : 0;

    if (
      typeof decoded.tokenVersion !== 'number' ||
      !Number.isInteger(decoded.tokenVersion) ||
      decoded.tokenVersion !== userTokenVersion
    ) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized, token has been revoked',
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized, token failed or expired',
    });
  }
};
