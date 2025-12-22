const {
  protect,
  optionalAuth,
  authorize,
  checkOwnership,
  requireVerifiedEmail,
} = require("./auth");
const {
  errorHandler,
  ErrorResponse,
  asyncHandler,
  notFound,
} = require("./errorHandler");
const {
  handleProfilePictureUpload,
  handleAttachmentUpload,
  getFileUrl,
  deleteFile,
} = require("./upload");
const {
  apiLimiter,
  authLimiter,
  passwordResetLimiter,
  emailVerificationLimiter,
  messageLimiter,
  connectionRequestLimiter,
  uploadLimiter,
} = require("./rateLimiter");
const validation = require("./validation");

module.exports = {
  // Auth middleware
  protect,
  optionalAuth,
  authorize,
  checkOwnership,
  requireVerifiedEmail,

  // Error handling
  errorHandler,
  ErrorResponse,
  asyncHandler,
  notFound,

  // File upload
  handleProfilePictureUpload,
  handleAttachmentUpload,
  getFileUrl,
  deleteFile,

  // Rate limiting
  apiLimiter,
  authLimiter,
  passwordResetLimiter,
  emailVerificationLimiter,
  messageLimiter,
  connectionRequestLimiter,
  uploadLimiter,

  // Validation
  validation,
};
