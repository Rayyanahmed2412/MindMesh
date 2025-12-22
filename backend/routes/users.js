const express = require("express");
const router = express.Router();
const {
  getUserProfile,
  updateUserProfile,
  deleteUserAccount,
  getUserStats,
  updateSkillsToTeach,
  updateSkillsToLearn,
  updatePreferences,
  uploadProfilePicture,
  removeProfilePicture,
  blockUser,
  unblockUser,
  getBlockedUsers,
} = require("../controllers/userController");
const { getUserPublicFeedback } = require("../controllers/feedbackController");
const { protect, optionalAuth } = require("../middleware/auth");
const { handleProfilePictureUpload } = require("../middleware/upload");
const { uploadLimiter } = require("../middleware/rateLimiter");
const {
  updateProfileValidation,
  updateSkillsToTeachValidation,
  updateSkillsToLearnValidation,
  mongoIdValidation,
} = require("../middleware/validation");

// Public routes (with optional auth for personalized data)
router.get("/:id", optionalAuth, mongoIdValidation("id"), getUserProfile);
router.get("/:id/stats", mongoIdValidation("id"), getUserStats);
router.get("/:id/feedback", mongoIdValidation("id"), getUserPublicFeedback);

// Protected routes
router.use(protect);

// Profile management
router.put(
  "/:id",
  mongoIdValidation("id"),
  updateProfileValidation,
  updateUserProfile
);
router.delete("/:id", mongoIdValidation("id"), deleteUserAccount);

// Skills management
router.put(
  "/:id/skills/teach",
  mongoIdValidation("id"),
  updateSkillsToTeachValidation,
  updateSkillsToTeach
);
router.put(
  "/:id/skills/learn",
  mongoIdValidation("id"),
  updateSkillsToLearnValidation,
  updateSkillsToLearn
);

// Preferences
router.put("/:id/preferences", mongoIdValidation("id"), updatePreferences);

// Profile picture
router.put(
  "/:id/profile-picture",
  uploadLimiter,
  mongoIdValidation("id"),
  handleProfilePictureUpload,
  uploadProfilePicture
);
router.delete(
  "/:id/profile-picture",
  mongoIdValidation("id"),
  removeProfilePicture
);

// Blocking
router.get("/blocked", getBlockedUsers);
router.post("/:id/block", mongoIdValidation("id"), blockUser);
router.delete("/:id/block", mongoIdValidation("id"), unblockUser);

module.exports = router;
