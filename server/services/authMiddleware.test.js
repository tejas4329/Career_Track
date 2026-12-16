import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';
import {
  protect,
  getAllowedClientOrigins,
  isTrustedOrigin,
} from '../middleware/authMiddleware.js';

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function createMockReq({
  method = 'POST',
  headers = {},
  cookies = {},
} = {}) {
  const normalizedHeaders = {};
  for (const [k, v] of Object.entries(headers)) {
    normalizedHeaders[k.toLowerCase()] = v;
  }
  return {
    method,
    headers: normalizedHeaders,
    cookies,
    get(name) {
      return this.headers[String(name).toLowerCase()];
    },
  };
}

test('getAllowedClientOrigins parses comma-separated CLIENT_URL and ignores wildcards and invalid entries', () => {
  const allowed = getAllowedClientOrigins(
    'http://localhost:5173/, https://app.careertrack.dev/dashboard, *, https://*.evil.com, javascript:alert(1), http://user@localhost:5173'
  );
  assert.deepEqual(Array.from(allowed).sort(), [
    'https://app.careertrack.dev',
    'http://localhost:5173',
  ].sort());
});

test('isTrustedOrigin validates exact origin and rejects null, paths, credentials, and subdomain spoofs', () => {
  const clientUrl = 'http://localhost:5173, https://careertrack.app';

  assert.equal(isTrustedOrigin('http://localhost:5173', clientUrl), true);
  assert.equal(isTrustedOrigin('HTTP://LOCALHOST:5173', clientUrl), true);
  assert.equal(isTrustedOrigin('https://careertrack.app', clientUrl), true);

  assert.equal(isTrustedOrigin(undefined, clientUrl), false);
  assert.equal(isTrustedOrigin('', clientUrl), false);
  assert.equal(isTrustedOrigin('null', clientUrl), false);
  assert.equal(isTrustedOrigin('*', clientUrl), false);
  assert.equal(isTrustedOrigin('http://localhost:5173/', clientUrl), false);
  assert.equal(isTrustedOrigin('http://localhost:5173/evil', clientUrl), false);
  assert.equal(isTrustedOrigin('http://localhost:5173.evil.com', clientUrl), false);
  assert.equal(isTrustedOrigin('http://user:pass@localhost:5173', clientUrl), false);
  assert.equal(isTrustedOrigin('https://evil.com', clientUrl), false);
});

test('protect enforces CSRF Origin checks only on unsafe cookie-authenticated requests and preserves Bearer auth', async () => {
  const origFindById = User.findById;
  const origJwtSecret = process.env.JWT_SECRET;
  const origClientUrl = process.env.CLIENT_URL;

  const userId = new mongoose.Types.ObjectId();
  const fakeUser = { _id: userId, email: 'alice@example.com', domain: 'mern' };

  process.env.JWT_SECRET = 'unit-test-secret-at-least-32-chars!!';
  process.env.CLIENT_URL = 'http://localhost:5173';
  const token = jwt.sign({ id: userId.toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });

  User.findById = () => ({
    select: async () => fakeUser,
  });

  try {
    // 1. Cookie POST with trusted Origin -> allowed
    {
      let nextCalled = false;
      const req = createMockReq({
        method: 'POST',
        headers: { origin: 'http://localhost:5173' },
        cookies: { token },
      });
      const res = createMockRes();
      await protect(req, res, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, true);
      assert.equal(req.user.email, 'alice@example.com');
    }

    // 2. Cookie unsafe methods with missing Origin (even if Referer or X-Forwarded-Host is spoofed) -> 403
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      let nextCalled = false;
      const req = createMockReq({
        method,
        headers: {
          referer: 'http://localhost:5173/dsa',
          'x-forwarded-host': 'localhost:5173',
        },
        cookies: { token },
      });
      const res = createMockRes();
      await protect(req, res, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, false, `${method} without Origin must not call next`);
      assert.equal(res.statusCode, 403);
      assert.equal(res.body.success, false);
    }

    // 3. Cookie POST with untrusted / null Origin -> 403
    for (const badOrigin of ['https://evil.example', 'null', 'http://localhost:5173.evil.example']) {
      let nextCalled = false;
      const req = createMockReq({
        method: 'POST',
        headers: { origin: badOrigin },
        cookies: { token },
      });
      const res = createMockRes();
      await protect(req, res, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, false);
      assert.equal(res.statusCode, 403);
      assert.equal(res.body.success, false);
    }

    // 4. Safe cookie methods (GET, HEAD, OPTIONS) without Origin -> allowed
    for (const method of ['GET', 'HEAD', 'OPTIONS']) {
      let nextCalled = false;
      const req = createMockReq({
        method,
        cookies: { token },
      });
      const res = createMockRes();
      await protect(req, res, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, true, `${method} with cookie and no Origin must succeed`);
    }

    // 5. Bearer POST without Origin -> allowed
    {
      let nextCalled = false;
      const req = createMockReq({
        method: 'POST',
        headers: { authorization: `Bearer ${token}` },
      });
      const res = createMockRes();
      await protect(req, res, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, true);
    }

    // 6. Bearer POST with untrusted Origin -> allowed by protect (Bearer auth preserved)
    {
      let nextCalled = false;
      const req = createMockReq({
        method: 'POST',
        headers: {
          authorization: `Bearer ${token}`,
          origin: 'https://other-client.example',
        },
      });
      const res = createMockRes();
      await protect(req, res, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, true);
    }

    // 7. Malformed empty Bearer header does not silently fall back to cookie
    {
      let nextCalled = false;
      const req = createMockReq({
        method: 'GET',
        headers: { authorization: 'Bearer ' },
        cookies: { token },
      });
      const res = createMockRes();
      await protect(req, res, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, false);
      assert.equal(res.statusCode, 401);
    }
  } finally {
    User.findById = origFindById;
    if (origJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = origJwtSecret;
    if (origClientUrl === undefined) delete process.env.CLIENT_URL;
    else process.env.CLIENT_URL = origClientUrl;
  }
});
