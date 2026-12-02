export const notFound = (req, res, next) => {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  error.statusCode = 404;
  res.status(404);
  next(error);
};

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode =
    err.statusCode || (res.statusCode && res.statusCode !== 200 ? res.statusCode : 500);
  let message = err.message || 'Internal Server Error';
  let errors;

  // Handle malformed JSON bodies and oversized payloads
  if (err.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request payload exceeds the 100kb size limit.';
  } else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    message = 'Malformed JSON in request body.';
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path || 'ID'} format.`;
    errors = [{ field: err.path || 'id', message }];
  } else if (err.name === 'ValidationError' && err.errors) {
    statusCode = 400;
    errors = Object.values(err.errors).map((e) => ({
      field: e.path || 'request',
      message: e.message,
    }));
    message = errors[0]?.message || 'Validation failed';
  } else if (err.code === 11000) {
    statusCode = 409;
    const dupField = err.keyPattern ? Object.keys(err.keyPattern)[0] : 'record';
    message = `Duplicate value for ${dupField}.`;
    errors = [{ field: dupField, message }];
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Not authorized, token failed or expired';
  }

  const isDev = process.env.NODE_ENV === 'development';
  if (!isDev && statusCode >= 500) {
    message = 'Internal Server Error';
  }

  return res.status(statusCode).json({
    success: false,
    message,
    ...(errors ? { errors } : {}),
    ...(isDev && { stack: err.stack }),
  });
};
