import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { RATE_LIMIT_CONFIG, JOB_REPORT_RULES } from '../config/limits.js';
import {
  userOrIpKeyGenerator,
  ipOnlyKeyGenerator,
  shouldSkipRateLimit,
  shouldSkipApiRateLimit,
} from '../middleware/rateLimiters.js';

test('RATE_LIMIT_CONFIG defines positive windowMs, max, and non-empty message for all buckets', () => {
  const expectedKeys = [
    'auth',
    'api',
    'settingsUpdate',
    'passwordChange',
    'accountDelete',
    'demoReset',
    'jobReport',
    'admin',
  ];

  for (const key of expectedKeys) {
    const cfg = RATE_LIMIT_CONFIG[key];
    assert.ok(cfg, `Missing rate limit config for ${key}`);
    assert.equal(typeof cfg.windowMs, 'number');
    assert.ok(cfg.windowMs > 0);
    assert.equal(typeof cfg.max, 'number');
    assert.ok(cfg.max > 0);
    assert.equal(typeof cfg.message, 'string');
    assert.ok(cfg.message.length > 0);
  }

  assert.ok(JOB_REPORT_RULES.brokenThreshold >= 2);
  assert.ok(JOB_REPORT_RULES.maxReportedByStored >= JOB_REPORT_RULES.brokenThreshold);
});

test('userOrIpKeyGenerator uses authenticated user._id and never leaks PII or trusts spoofed headers', () => {
  const userId = new mongoose.Types.ObjectId();
  const key = userOrIpKeyGenerator({
    user: {
      _id: userId,
      email: 'alice@example.com',
      password: 'hashed-password',
    },
    ip: '198.51.100.10',
    headers: {
      'x-user-id': 'spoofed-id',
      'x-forwarded-for': '203.0.113.99',
      authorization: 'Bearer secret-token',
    },
  });

  assert.equal(key, `user:${userId.toString()}`);
  assert.equal(key.includes('alice@example.com'), false);
  assert.equal(key.includes('spoofed-id'), false);
  assert.equal(key.includes('203.0.113.99'), false);
  assert.equal(key.includes('secret-token'), false);

  const fallbackKey = userOrIpKeyGenerator({
    ip: '::ffff:127.0.0.1',
    headers: { 'x-user-id': 'spoofed-id' },
  });
  assert.ok(fallbackKey.startsWith('ip:'));
  assert.equal(fallbackKey.includes('spoofed-id'), false);

  const ipKey = ipOnlyKeyGenerator({
    user: { _id: userId },
    ip: '198.51.100.10',
  });
  assert.equal(ipKey, 'ip:198.51.100.10');
});

test('shouldSkipRateLimit skips only in NODE_ENV=test unless ENABLE_RATE_LIMIT_TESTS=true', () => {
  const origNodeEnv = process.env.NODE_ENV;
  const origFlag = process.env.ENABLE_RATE_LIMIT_TESTS;

  try {
    process.env.NODE_ENV = 'production';
    delete process.env.ENABLE_RATE_LIMIT_TESTS;
    assert.equal(shouldSkipRateLimit(), false);

    process.env.NODE_ENV = 'development';
    assert.equal(shouldSkipRateLimit(), false);

    process.env.NODE_ENV = 'test';
    delete process.env.ENABLE_RATE_LIMIT_TESTS;
    assert.equal(shouldSkipRateLimit(), true);

    process.env.ENABLE_RATE_LIMIT_TESTS = 'true';
    assert.equal(shouldSkipRateLimit(), false);
  } finally {
    if (origNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = origNodeEnv;
    if (origFlag === undefined) delete process.env.ENABLE_RATE_LIMIT_TESTS;
    else process.env.ENABLE_RATE_LIMIT_TESTS = origFlag;
  }
});

test('apiLimiter headroom and auth/health skip behavior prevent auth lockouts after browsing', () => {
  assert.ok(RATE_LIMIT_CONFIG.api.max >= 1000);
  const origNodeEnv = process.env.NODE_ENV;
  const origFlag = process.env.ENABLE_RATE_LIMIT_TESTS;

  try {
    process.env.NODE_ENV = 'production';
    delete process.env.ENABLE_RATE_LIMIT_TESTS;

    assert.equal(shouldSkipApiRateLimit({ path: '/health' }), true);
    assert.equal(shouldSkipApiRateLimit({ path: '/auth/login' }), true);
    assert.equal(shouldSkipApiRateLimit({ path: '/auth/register' }), true);
    assert.equal(shouldSkipApiRateLimit({ path: '/dashboard' }), false);
    assert.equal(shouldSkipApiRateLimit({ path: '/skills' }), false);
  } finally {
    if (origNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = origNodeEnv;
    if (origFlag === undefined) delete process.env.ENABLE_RATE_LIMIT_TESTS;
    else process.env.ENABLE_RATE_LIMIT_TESTS = origFlag;
  }
});
