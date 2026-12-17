import { isDemoEmail } from '../config/limits.js';

/**
 * Verifies currentPassword against the user's stored bcrypt hash.
 */
export const verifyCurrentPassword = async (
  user,
  currentPassword,
  missingMessage = 'Current password is required'
) => {
  if (typeof currentPassword !== 'string' || currentPassword.length === 0) {
    return { ok: false, status: 400, message: missingMessage };
  }

  const isMatch = await user.matchPassword(currentPassword);
  if (!isMatch) {
    return { ok: false, status: 400, message: 'Current password is incorrect' };
  }

  return { ok: true };
};

/**
 * Increments a user's tokenVersion (defaulting missing/legacy values to 0).
 */
export const bumpTokenVersion = (user) => {
  const currentVersion =
    typeof user.tokenVersion === 'number' && Number.isInteger(user.tokenVersion)
      ? user.tokenVersion
      : 0;
  user.tokenVersion = currentVersion + 1;
  return user.tokenVersion;
};

/**
 * Validates and stages email and/or password changes on a User document.
 * Enforces demo restrictions, currentPassword verification, duplicate email check,
 * and increments tokenVersion so prior JWTs are revoked on credential changes.
 */
export const prepareCredentialUpdates = async ({
  user,
  email,
  newPassword,
  currentPassword,
  findDuplicateEmail,
}) => {
  const currentEmail = String(user.email || '').trim().toLowerCase();
  const normalizedEmail =
    typeof email === 'string' && email.trim() ? email.trim().toLowerCase() : '';
  const isEmailChange = Boolean(normalizedEmail && normalizedEmail !== currentEmail);
  const isPasswordChange = Boolean(newPassword);

  if (isDemoEmail(user.email) && (isEmailChange || isPasswordChange)) {
    return {
      ok: false,
      status: 403,
      message: 'Email and password changes are disabled for demo accounts.',
    };
  }

  if (!isEmailChange && !isPasswordChange) {
    return {
      ok: true,
      isEmailChange: false,
      isPasswordChange: false,
      shouldRotateToken: false,
    };
  }

  const missingMessage =
    isEmailChange && !isPasswordChange
      ? 'Current password is required to change your email address'
      : 'Current password is required to set a new password';

  const passwordCheck = await verifyCurrentPassword(user, currentPassword, missingMessage);
  if (!passwordCheck.ok) {
    return passwordCheck;
  }

  if (isPasswordChange && newPassword.length < 6) {
    return {
      ok: false,
      status: 400,
      message: 'New password must be at least 6 characters long',
    };
  }

  if (isEmailChange) {
    const taken = await findDuplicateEmail(normalizedEmail, user._id);
    if (taken) {
      return {
        ok: false,
        status: 409,
        message: 'Another account already uses this email address',
      };
    }
    user.email = normalizedEmail;
  }

  if (isPasswordChange) {
    user.password = newPassword;
  }

  bumpTokenVersion(user);

  return {
    ok: true,
    isEmailChange,
    isPasswordChange,
    shouldRotateToken: true,
  };
};
