const express = require("express");
const router = express.Router();
const {
  register,
  login,
  logout,
  getMe,
  updateDetails,
  updatePassword,
  forgotPassword,
  resetPassword,
  verifyEmail,
  resendVerification,
} = require("../controllers/authController");
const { protect } = require("../middleware/auth");
const {
  authLimiter,
  passwordResetLimiter,
  emailVerificationLimiter,
} = require("../middleware/rateLimiter");
const {
  registerValidation,
  loginValidation,
  forgotPasswordValidation,
  resetPasswordValidation,
} = require("../middleware/validation");

// Public routes
router.post("/register", authLimiter, registerValidation, register);
router.post("/login", authLimiter, loginValidation, login);
router.post(
  "/forgot-password",
  passwordResetLimiter,
  forgotPasswordValidation,
  forgotPassword
);
router.post(
  "/reset-password/:token",
  passwordResetLimiter,
  resetPasswordValidation,
  resetPassword
);
router.get("/verify-email/:token", emailVerificationLimiter, verifyEmail);

// Protected routes
router.use(protect);
router.post("/logout", logout);
router.get("/me", getMe);
router.put("/updatedetails", updateDetails);
router.put("/updatepassword", updatePassword);
router.post(
  "/resend-verification",
  emailVerificationLimiter,
  resendVerification
);

module.exports = router;
