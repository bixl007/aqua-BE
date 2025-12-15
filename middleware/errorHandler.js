export const errorHandler = (err, req, res, next) => {
  console.error('Error:', err);

  // Default error
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let details = null;

  // Stripe errors
  if (err.type && err.type.startsWith('Stripe')) {
    statusCode = 400;
    message = err.message || 'Payment processing error';
    details = {
      type: err.type,
      code: err.code,
    };
  }

  // Validation errors
  if (err.name === 'ValidationError' || Array.isArray(err.errors)) {
    statusCode = 400;
    message = 'Validation error';
    details = err.errors || err.details;
  }

  // Database errors
  if (err.code === '23505') { // Unique violation
    statusCode = 409;
    message = 'Resource already exists';
  } else if (err.code === '23503') { // Foreign key violation
    statusCode = 400;
    message = 'Invalid reference';
  } else if (err.code === '23502') { // Not null violation
    statusCode = 400;
    message = 'Required field is missing';
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired';
  }

  // Don't leak error details in production
  if (process.env.NODE_ENV === 'production' && statusCode === 500) {
    message = 'Internal Server Error';
    details = null;
  }

  res.status(statusCode).json({
    success: false,
    error: {
      message,
      ...(details && { details }),
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    },
  });
};


