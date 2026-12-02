import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveUserDomainKey,
  buildProfileFormData,
  hasProfileFormChanges,
  rollbackDomainFields,
  getProfileSaveToastMessage,
} from './profileDomain.js';

describe('profileDomain helpers', () => {
  it('resolves domain keys and builds synced form data from user', () => {
    assert.equal(resolveUserDomainKey({ domain: 'data_analyst' }), 'data_analyst');
    assert.equal(resolveUserDomainKey({ targetRole: 'Data Analyst' }), 'data_analyst');
    assert.equal(resolveUserDomainKey({ domain: 'mern' }), 'mern');

    const form = buildProfileFormData({
      name: 'Alice',
      email: 'alice@example.com',
      domain: 'data_analyst',
      targets: { dsaProblems: 100 },
    });
    assert.equal(form.domain, 'data_analyst');
    assert.equal(form.targetRole, 'Data Analyst');
    assert.equal(form.dsaTarget, 100);
  });

  it('prevents no-op submit when domain and profile fields match current user', () => {
    const savedUser = {
      name: 'Alice',
      email: 'alice@example.com',
      domain: 'mern',
      targetRole: 'MERN Developer',
      targets: { dsaProblems: 150 },
      bio: '',
      githubUrl: '',
      linkedinUrl: '',
      resumeUrl: '',
    };
    const unchangedForm = buildProfileFormData(savedUser);
    assert.equal(hasProfileFormChanges(unchangedForm, savedUser), false);

    const switchedForm = {
      ...unchangedForm,
      domain: 'data_analyst',
      targetRole: 'Data Analyst',
      dsaTarget: 100,
    };
    assert.equal(hasProfileFormChanges(switchedForm, savedUser), true);
  });

  it('rolls back domain fields to previous user on failed request and preserves non-domain fields', () => {
    const previousUser = {
      name: 'Alice',
      domain: 'mern',
      targets: { dsaProblems: 150 },
    };
    const optimisticForm = {
      name: 'Alice',
      domain: 'data_analyst',
      targetRole: 'Data Analyst',
      dsaTarget: 100,
      bio: 'Updated bio draft',
    };

    const rolledBack = rollbackDomainFields(optimisticForm, previousUser);
    assert.equal(rolledBack.domain, 'mern');
    assert.equal(rolledBack.targetRole, 'MERN Developer');
    assert.equal(rolledBack.dsaTarget, 150);
    assert.equal(rolledBack.bio, 'Updated bio draft');
  });

  it('formats domain-specific toast message when domain changed', () => {
    assert.equal(
      getProfileSaveToastMessage('mern', { domain: 'data_analyst' }),
      'Domain changed to Data Analyst'
    );
    assert.equal(
      getProfileSaveToastMessage('mern', { domain: 'mern' }),
      'Profile updated successfully!'
    );
  });
});

