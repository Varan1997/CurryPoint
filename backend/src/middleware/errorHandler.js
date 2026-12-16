const { error } = require('../utils/apiResponse');

// Validation errors from Joi
const handleValidationError = (err, res) => {
  const messages = err.details ? err.details.map((d) => d.message) : [err.message];
  return error(res, 'Validation error', 400, messages);
};

// MongoDB duplicate key
const handleDuplicateKeyError = (err, res) => {
  const field = Object.keys(err.keyValue || {})[0];
  return error(res, `Duplicate value for field: ${field}`, 409);
};

// MongoDB cast error (bad ObjectId)
const handleCastError = (err, res) => {
  return error(res, `Invalid value for field: ${err.path}`, 400);
};

const globalErrorHandler = (err, req, res, next) => {
  console.error('[Error]', err);

  if (err.isJoi) return handleValidationError(err, res);
  if (err.code === 11000) return handleDuplicateKeyError(err, res);
  if (err.name === 'CastError') return handleCastError(err, res);
  if (err.name === 'ValidationError') return handleValidationError(err, res);

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal server error';
  return error(res, message, statusCode);
};

module.exports = globalErrorHandler;
