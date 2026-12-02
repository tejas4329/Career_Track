import { ZodError } from 'zod';

const formatZodIssues = (issues = [], prefix = '') =>
  issues.map((issue) => {
    const pathParts = [...issue.path];
    if (prefix && pathParts.length === 0) pathParts.push(prefix);
    return {
      field: pathParts.length > 0 ? pathParts.join('.') : prefix || 'request',
      message: issue.message || 'Invalid value',
    };
  });

/**
 * Middleware validating req.body, req.query, and req.params with Zod schemas.
 * Returns { success: false, message, errors: [{ field, message }] } on failure.
 */
export const validate = ({ body, query, params } = {}) => {
  return (req, res, next) => {
    const errors = [];

    if (params) {
      const parsed = params.safeParse(req.params || {});
      if (!parsed.success) {
        errors.push(...formatZodIssues(parsed.error.issues, 'params'));
      } else {
        req.params = parsed.data;
      }
    }

    if (query) {
      const parsed = query.safeParse(req.query || {});
      if (!parsed.success) {
        errors.push(...formatZodIssues(parsed.error.issues, 'query'));
      } else if (req.query && typeof req.query === 'object') {
        Object.keys(req.query).forEach((k) => delete req.query[k]);
        Object.assign(req.query, parsed.data);
      }
    }

    if (body) {
      const parsed = body.safeParse(req.body ?? {});
      if (!parsed.success) {
        errors.push(...formatZodIssues(parsed.error.issues, 'body'));
      } else {
        req.body = parsed.data;
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: errors[0]?.message || 'Validation failed',
        errors,
      });
    }

    return next();
  };
};

export { ZodError };

