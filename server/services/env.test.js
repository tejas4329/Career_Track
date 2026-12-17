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

  it('preserves required env var and production JWT_SECRET checks', () => {
    assert.throws(() => validateEnv({ NODE_ENV: 'production' }), /MONGO_URI, JWT_SECRET, CLIENT_URL/);
    assert.throws(
      () => validateEnv({ ...BASE_PROD_ENV, JWT_SECRET: 'short-jwt' }),
      /JWT_SECRET must be at least 32 characters long in production\./
    );
  });
});
