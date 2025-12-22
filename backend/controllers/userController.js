const User = require("../models/User");
const { Session, Connection, Feedback } = require("../models");
const { asyncHandler, ErrorResponse } = require("../middleware/errorHandler");
const { getFileUrl, deleteFile } = require("../middleware/upload");
const { sanitizeUser, calculateUserStats } = require("../utils/helpers");

/**
 * @desc    Get user profile by ID
 * @route   GET /api/users/:id
 * @access  Public
 */
exports.getUserProfile = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.params.id).select(
    "-password -resetPasswordToken -resetPasswordExpire -emailVerificationToken -emailVerificationExpire -blockedUsers"
  );

  if (!user) {
    return next(new ErrorResponse("User not found", 404));
  }

  if (!user.isActive) {
    return next(new ErrorResponse("User account is not active", 404));
  }

  res.status(200).json({
    success: true,
    data: user,
  });
});

/**
 * @desc    Update user profile
 * @route   PUT /api/users/:id
 * @access  Private
 */
exports.updateUserProfile = asyncHandler(async (req, res, next) => {
  // Check if user is updating their own profile
  if (req.params.id !== req.user.id && req.user.role !== "admin") {
    return next(
      new ErrorResponse("Not authorized to update this profile", 403)
    );
  }

  const allowedFields = [
    "name",
    "bio",
    "timezone",
    "languages",
    "preferredSessionLength",
    "availability",
  ];
  const updateData = {};

  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) {
      updateData[field] = req.body[field];
    }
  });

  const user = await User.findByIdAndUpdate(req.params.id, updateData, {
    new: true,
    runValidators: true,
  });

  if (!user) {
    return next(new ErrorResponse("User not found", 404));
  }

  res.status(200).json({
    success: true,
    data: sanitizeUser(user),
    message: "Profile updated successfully",
  });
});

/**
 * @desc    Delete user account
 * @route   DELETE /api/users/:id
 * @access  Private
 */
exports.deleteUserAccount = asyncHandler(async (req, res, next) => {
  // Check if user is deleting their own account
  if (req.params.id !== req.user.id && req.user.role !== "admin") {
    return next(
      new ErrorResponse("Not authorized to delete this account", 403)
    );
  }

  const user = await User.findById(req.params.id);

  if (!user) {
    return next(new ErrorResponse("User not found", 404));
  }

  // Soft delete - just deactivate the account
  user.isActive = false;
  user.email = `deleted_${Date.now()}_${user.email}`; // Free up the email
  await user.save();

  res.status(200).json({
    success: true,
    data: {},
    message: "Account deleted successfully",
  });
});

/**
 * @desc    Get user statistics
 * @route   GET /api/users/:id/stats
 * @access  Public
 */
exports.getUserStats = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    return next(new ErrorResponse("User not found", 404));
  }

  const stats = await calculateUserStats(req.params.id, {
    Session,
    Connection,
    Feedback,
  });

  res.status(200).json({
    success: true,
    data: {
      sessionsCompleted: user.sessionsCompleted,
      averageRating: user.averageRating,
      totalRatings: user.totalRatings,
      ...stats,
    },
  });
});

/**
 * @desc    Update skills to teach
 * @route   PUT /api/users/:id/skills/teach
 * @access  Private
 */
exports.updateSkillsToTeach = asyncHandler(async (req, res, next) => {
  if (req.params.id !== req.user.id) {
    return next(
      new ErrorResponse("Not authorized to update this profile", 403)
    );
  }

  const { skillsToTeach } = req.body;

  if (!Array.isArray(skillsToTeach)) {
    return next(new ErrorResponse("Skills to teach must be an array", 400));
  }

  // Validate each skill object
  for (const skill of skillsToTeach) {
    if (!skill.skill || typeof skill.skill !== "string") {
      return next(new ErrorResponse("Each skill must have a name", 400));
    }
    if (
      skill.proficiency &&
      !["Beginner", "Intermediate", "Advanced", "Expert"].includes(
        skill.proficiency
      )
    ) {
      return next(new ErrorResponse("Invalid proficiency level", 400));
    }
  }

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { skillsToTeach },
    { new: true, runValidators: true }
  );

  res.status(200).json({
    success: true,
    data: user.skillsToTeach,
    message: "Skills to teach updated successfully",
  });
});

/**
 * @desc    Update skills to learn
 * @route   PUT /api/users/:id/skills/learn
 * @access  Private
 */
exports.updateSkillsToLearn = asyncHandler(async (req, res, next) => {
  if (req.params.id !== req.user.id) {
    return next(
      new ErrorResponse("Not authorized to update this profile", 403)
    );
  }

  const { skillsToLearn } = req.body;

  if (!Array.isArray(skillsToLearn)) {
    return next(new ErrorResponse("Skills to learn must be an array", 400));
  }

  // Validate each skill object
  for (const skill of skillsToLearn) {
    if (!skill.skill || typeof skill.skill !== "string") {
      return next(new ErrorResponse("Each skill must have a name", 400));
    }
    if (
      skill.currentLevel &&
      !["Complete Beginner", "Some Knowledge", "Intermediate"].includes(
        skill.currentLevel
      )
    ) {
      return next(new ErrorResponse("Invalid current level", 400));
    }
  }

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { skillsToLearn },
    { new: true, runValidators: true }
  );

  res.status(200).json({
    success: true,
    data: user.skillsToLearn,
    message: "Skills to learn updated successfully",
  });
});

/**
 * @desc    Update user preferences
 * @route   PUT /api/users/:id/preferences
 * @access  Private
 */
exports.updatePreferences = asyncHandler(async (req, res, next) => {
  if (req.params.id !== req.user.id) {
    return next(
      new ErrorResponse("Not authorized to update this profile", 403)
    );
  }

  const { availability, timezone, languages, preferredSessionLength } =
    req.body;
  const updateData = {};

  if (availability !== undefined) {
    updateData.availability = availability;
  }
  if (timezone !== undefined) {
    updateData.timezone = timezone;
  }
  if (languages !== undefined) {
    updateData.languages = languages;
  }
  if (preferredSessionLength !== undefined) {
    if (![30, 45, 60, 90, 120].includes(preferredSessionLength)) {
      return next(new ErrorResponse("Invalid session length", 400));
    }
    updateData.preferredSessionLength = preferredSessionLength;
  }

  const user = await User.findByIdAndUpdate(req.params.id, updateData, {
    new: true,
    runValidators: true,
  });

  res.status(200).json({
    success: true,
    data: {
      availability: user.availability,
      timezone: user.timezone,
      languages: user.languages,
      preferredSessionLength: user.preferredSessionLength,
    },
    message: "Preferences updated successfully",
  });
});

/**
 * @desc    Upload profile picture
 * @route   PUT /api/users/:id/profile-picture
 * @access  Private
 */
exports.uploadProfilePicture = asyncHandler(async (req, res, next) => {
  if (req.params.id !== req.user.id) {
    return next(
      new ErrorResponse("Not authorized to update this profile", 403)
    );
  }

  if (!req.file) {
    return next(new ErrorResponse("Please upload a file", 400));
  }

  const user = await User.findById(req.params.id);

  // Delete old profile picture if exists
  if (user.profilePicture) {
    await deleteFile(user.profilePicture);
  }

  // Get file URL
  const fileUrl = getFileUrl(req.file);

  user.profilePicture = fileUrl;
  await user.save();

  res.status(200).json({
    success: true,
    data: { profilePicture: fileUrl },
    message: "Profile picture updated successfully",
  });
});

/**
 * @desc    Remove profile picture
 * @route   DELETE /api/users/:id/profile-picture
 * @access  Private
 */
exports.removeProfilePicture = asyncHandler(async (req, res, next) => {
  if (req.params.id !== req.user.id) {
    return next(
      new ErrorResponse("Not authorized to update this profile", 403)
    );
  }

  const user = await User.findById(req.params.id);

  if (user.profilePicture) {
    await deleteFile(user.profilePicture);
    user.profilePicture = "";
    await user.save();
  }

  res.status(200).json({
    success: true,
    data: {},
    message: "Profile picture removed successfully",
  });
});

/**
 * @desc    Block a user
 * @route   POST /api/users/:id/block
 * @access  Private
 */
exports.blockUser = asyncHandler(async (req, res, next) => {
  const userToBlock = await User.findById(req.params.id);

  if (!userToBlock) {
    return next(new ErrorResponse("User not found", 404));
  }

  if (req.params.id === req.user.id) {
    return next(new ErrorResponse("You cannot block yourself", 400));
  }

  const currentUser = await User.findById(req.user.id);

  // Check if already blocked
  if (currentUser.blockedUsers.includes(req.params.id)) {
    return next(new ErrorResponse("User is already blocked", 400));
  }

  // Add to blocked list
  currentUser.blockedUsers.push(req.params.id);

  // Remove from connections if connected
  currentUser.connections = currentUser.connections.filter(
    (conn) => conn.toString() !== req.params.id
  );

  await currentUser.save();

  // Update any existing connection to blocked status
  await Connection.updateMany(
    {
      users: { $all: [req.user.id, req.params.id] },
    },
    {
      status: "blocked",
      blockedAt: new Date(),
    }
  );

  res.status(200).json({
    success: true,
    message: "User blocked successfully",
  });
});

/**
 * @desc    Unblock a user
 * @route   DELETE /api/users/:id/block
 * @access  Private
 */
exports.unblockUser = asyncHandler(async (req, res, next) => {
  const currentUser = await User.findById(req.user.id);

  if (!currentUser.blockedUsers.includes(req.params.id)) {
    return next(new ErrorResponse("User is not blocked", 400));
  }

  currentUser.blockedUsers = currentUser.blockedUsers.filter(
    (id) => id.toString() !== req.params.id
  );
  await currentUser.save();

  res.status(200).json({
    success: true,
    message: "User unblocked successfully",
  });
});

/**
 * @desc    Get blocked users list
 * @route   GET /api/users/blocked
 * @access  Private
 */
exports.getBlockedUsers = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user.id).populate(
    "blockedUsers",
    "name email profilePicture"
  );

  res.status(200).json({
    success: true,
    data: user.blockedUsers,
  });
});
