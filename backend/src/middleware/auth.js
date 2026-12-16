const { verifyAccessToken } = require('../utils/jwtUtils');
const { error } = require('../utils/apiResponse');
const User = require('../models/User');

/**
 * Attach the authenticated user to req.user.
 * Rejects if the token is missing, invalid, or the user is deactivated.
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return error(res, 'Authentication required', 401);
    }
    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessToken(token);

    const user = await User.findById(decoded.userId).select('-passwordHash -refreshTokens');
    if (!user) return error(res, 'User not found', 401);
    if (!user.isActive) return error(res, 'Account deactivated', 401);

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') return error(res, 'Token expired', 401);
    return error(res, 'Invalid token', 401);
  }
};

/**
 * Restrict access to specific roles.
 * Usage: authorize('admin'), authorize('partner', 'admin')
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) return error(res, 'Authentication required', 401);
    if (!roles.includes(req.user.role)) {
      return error(res, 'Forbidden: insufficient permissions', 403);
    }
    next();
  };
};

module.exports = { authenticate, authorize };
