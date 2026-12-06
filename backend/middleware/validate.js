const mongoose = require('mongoose');
const AppError = require('../utils/AppError');

function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(
        new AppError(
          details[0]?.message || 'Invalid request payload.',
          400,
          'VALIDATION_ERROR',
          details
        )
      );
    }
    req.validatedBody = result.data;
    return next();
  };
}

function validateObjectId(...paramNames) {
  return (req, res, next) => {
    for (const name of paramNames) {
      const value = req.params[name];
      if (!value || !mongoose.isValidObjectId(value)) {
        return next(new AppError(`Invalid identifier for ${name}.`, 400, 'INVALID_ID'));
      }
    }
    return next();
  };
}

module.exports = {
  validateBody,
  validateObjectId,
};
