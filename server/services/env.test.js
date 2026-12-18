import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateEnv } from '../config/env.js';

const BASE_PROD_ENV = {
  NODE_ENV: 'production',
  MONGO_URI: 'mongodb://localhost:27017/careertrack',
  JWT_SECRET: 'a'.repeat(32),
  CLIENT_URL: 'https://careertrack.example.com',
};

describe('Environment validation (validateEnv)', () => {
  it('rejects a 31-character CRON_SECRET in production', () => {
    assert.throws(
      () => validateEnv({ ...BASE_PROD_ENV, CRON_SECRET: 'c'.repeat(31) }),
      /CRON_SECRET must be at least 32 characters long when configured in production\./
    );
  });

  it('accepts a 32-character or longer CRON_SECRET in production', () => {
    assert.doesNotThrow(() =>
      validateEnv({ ...BASE_PROD_ENV, CRON_SECRET: 'c'.repeat(32) })
    );
    assert.doesNotThrow(() =>
      validateEnv({ ...BASE_PROD_ENV, CRON_SECRET: 'c'.repeat(64) })
    );
  });

  it('rejects the exact example CRON_SECRET placeholder in production', () => {
    assert.throws(
      () =>
        validateEnv({
          ...BASE_PROD_ENV,
          CRON_SECRET: 'replace_with_a_random_cron_secret',
        }),
      /CRON_SECRET must not use the example placeholder value in production\./
    );
  });

  it('keeps CRON_SECRET optional when omitted, empty, or whitespace-only in production', () => {
    assert.doesNotThrow(() => validateEnv({ ...BASE_PROD_ENV }));
    assert.doesNotThrow(() => validateEnv({ ...BASE_PROD_ENV, CRON_SECRET: '' }));
    assert.doesNotThrow(() => validateEnv({ ...BASE_PROD_ENV, CRON_SECRET: '   \t  ' }));
  });

  it('retains existing non-production behavior for short CRON_SECRET values', () => {
    assert.doesNotThrow(() =>
      validateEnv({
        ...BASE_PROD_ENV,
        NODE_ENV: 'development',
        CRON_SECRET: 'short',
      })
    );
    assert.doesNotThrow(() =>
      validateEnv({
        ...BASE_PROD_ENV,
        NODE_ENV: 'test',
        CRON_SECRET: 'replace_with_a_random_cron_secret',
      })
    );
  });

  it('preserves required env var and production JWT_SECRET checks and validates URL/placeholder formats', () => {
    assert.throws(() => validateEnv({ NODE_ENV: 'production' }), /MONGO_URI, JWT_SECRET, CLIENT_URL/);
    assert.throws(
      () => validateEnv({ ...BASE_PROD_ENV, JWT_SECRET: 'short-jwt' }),
      /JWT_SECRET must be at least 32 characters long in production\./
    );
    assert.throws(
      () =>
        validateEnv({
          ...BASE_PROD_ENV,
          JWT_SECRET: 'replace_with_a_long_random_secret',
        }),
      /JWT_SECRET must not use the example placeholder value in production\./
    );
    assert.throws(
      () => validateEnv({ ...BASE_PROD_ENV, MONGO_URI: 'http://not-mongo' }),
      /MONGO_URI must start with mongodb:\/\/ or mongodb\+srv:\/\/ in production\./
    );
    assert.throws(
      () => validateEnv({ ...BASE_PROD_ENV, CLIENT_URL: '*' }),
      /CLIENT_URL must contain valid comma-separated http\(s\) origins/
    );
    assert.throws(
      () => validateEnv({ ...BASE_PROD_ENV, CLIENT_URL: 'not-a-valid-url' }),
      /CLIENT_URL must contain valid comma-separated http\(s\) origins/
    );
    assert.doesNotThrow(() =>
      validateEnv({
        ...BASE_PROD_ENV,
        MONGO_URI: 'mongodb+srv://cluster.example.com/careertrack',
        CLIENT_URL: 'https://careertrack.example.com, https://app.careertrack.example.com',
      })
    );
  });
});
