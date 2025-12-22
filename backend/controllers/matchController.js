const User = require("../models/User");
const Connection = require("../models/Connection");
const { asyncHandler, ErrorResponse } = require("../middleware/errorHandler");
const {
  findMatches,
  calculateCompatibility,
} = require("../utils/matchingAlgorithm");
const { getPopularSkills } = require("../utils/helpers");

/**
 * @desc    Get top matches for current user
 * @route   GET /api/matches
 * @access  Private
 */
exports.getMatches = asyncHandler(async (req, res, next) => {
  const { limit = 10, minScore = 20 } = req.query;

  // Get existing connections to exclude
  const existingConnections = await Connection.find({
    users: req.user.id,
    status: { $in: ["pending", "accepted"] },
  });

  const connectedUserIds = existingConnections.flatMap((conn) =>
    conn.users.filter((id) => id.toString() !== req.user.id)
  );

  const matches = await findMatches(req.user.id, {
    limit: parseInt(limit),
    minScore: parseInt(minScore),
    excludeConnected: true,
    excludeBlocked: true,
  });

  // Filter out users with existing connections
  const filteredMatches = matches.filter(
    (match) =>
      !connectedUserIds.some(
        (id) => id.toString() === match.user._id.toString()
      )
  );

  res.status(200).json({
    success: true,
    count: filteredMatches.length,
    data: filteredMatches,
  });
});

/**
 * @desc    Calculate compatibility with specific user
 * @route   GET /api/matches/:userId/compatibility
 * @access  Private
 */
exports.getCompatibility = asyncHandler(async (req, res, next) => {
  const { userId } = req.params;

  if (userId === req.user.id) {
    return next(
      new ErrorResponse("Cannot calculate compatibility with yourself", 400)
    );
  }

  const targetUser = await User.findById(userId);
  if (!targetUser) {
    return next(new ErrorResponse("User not found", 404));
  }

  if (!targetUser.isActive) {
    return next(new ErrorResponse("User account is not active", 404));
  }

  // Check if blocked
  const currentUser = await User.findById(req.user.id);
  if (
    currentUser.blockedUsers.includes(userId) ||
    targetUser.blockedUsers.includes(req.user.id)
  ) {
    return next(
      new ErrorResponse("Cannot view compatibility with this user", 403)
    );
  }

  const compatibility = await calculateCompatibility(req.user.id, userId);

  res.status(200).json({
    success: true,
    data: {
      user: {
        _id: targetUser._id,
        name: targetUser.name,
        profilePicture: targetUser.profilePicture,
        bio: targetUser.bio,
        skillsToTeach: targetUser.skillsToTeach,
        skillsToLearn: targetUser.skillsToLearn,
        averageRating: targetUser.averageRating,
        sessionsCompleted: targetUser.sessionsCompleted,
      },
      ...compatibility,
    },
  });
});

/**
 * @desc    Get popular skills on platform
 * @route   GET /api/skills/popular
 * @access  Public
 */
exports.getPopularSkills = asyncHandler(async (req, res, next) => {
  const { limit = 20 } = req.query;

  const popularSkills = await getPopularSkills(User, parseInt(limit));

  res.status(200).json({
    success: true,
    count: popularSkills.length,
    data: popularSkills,
  });
});

/**
 * @desc    Get skill suggestions for autocomplete
 * @route   GET /api/skills/suggestions
 * @access  Public
 */
exports.getSkillSuggestions = asyncHandler(async (req, res, next) => {
  const { query } = req.query;

  if (!query || query.length < 2) {
    return res.status(200).json({
      success: true,
      data: [],
    });
  }

  // Search for matching skills in the database
  const regex = new RegExp(query, "i");

  const [teachingMatches, learningMatches] = await Promise.all([
    User.aggregate([
      { $unwind: "$skillsToTeach" },
      { $match: { "skillsToTeach.skill": regex } },
      { $group: { _id: "$skillsToTeach.skill", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
    User.aggregate([
      { $unwind: "$skillsToLearn" },
      { $match: { "skillsToLearn.skill": regex } },
      { $group: { _id: "$skillsToLearn.skill", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
  ]);

  // Combine and deduplicate
  const skillMap = new Map();

  [...teachingMatches, ...learningMatches].forEach((s) => {
    const existing = skillMap.get(s._id.toLowerCase());
    if (existing) {
      skillMap.set(s._id.toLowerCase(), {
        skill: s._id,
        count: existing.count + s.count,
      });
    } else {
      skillMap.set(s._id.toLowerCase(), { skill: s._id, count: s.count });
    }
  });

  const suggestions = Array.from(skillMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 10)
    .map((s) => s.skill);

  // Add common skills if not enough results
  const commonSkills = [
    "JavaScript",
    "Python",
    "React",
    "Node.js",
    "TypeScript",
    "Java",
    "C++",
    "Machine Learning",
    "Data Science",
    "Web Development",
    "UI/UX Design",
    "Graphic Design",
    "Photography",
    "Video Editing",
    "Digital Marketing",
    "SEO",
    "Content Writing",
    "Public Speaking",
    "Guitar",
    "Piano",
    "Drawing",
    "Painting",
    "Cooking",
    "Spanish",
    "French",
    "German",
    "Japanese",
    "Chinese",
    "Yoga",
    "Fitness",
    "Chess",
    "Mathematics",
    "Physics",
  ];

  const matchingCommon = commonSkills.filter(
    (skill) =>
      skill.toLowerCase().includes(query.toLowerCase()) &&
      !suggestions.some((s) => s.toLowerCase() === skill.toLowerCase())
  );

  const finalSuggestions = [...suggestions, ...matchingCommon].slice(0, 10);

  res.status(200).json({
    success: true,
    data: finalSuggestions,
  });
});

/**
 * @desc    Search users by skill
 * @route   GET /api/matches/search
 * @access  Private
 */
exports.searchBySkill = asyncHandler(async (req, res, next) => {
  const { skill, type = "teach", page = 1, limit = 10 } = req.query;

  if (!skill) {
    return next(new ErrorResponse("Please provide a skill to search", 400));
  }

  const regex = new RegExp(skill, "i");
  const skip = (parseInt(page) - 1) * parseInt(limit);

  let query = {
    _id: { $ne: req.user.id },
    isActive: true,
    blockedUsers: { $ne: req.user.id },
  };

  // Get current user's blocked list
  const currentUser = await User.findById(req.user.id);
  query._id.$nin = currentUser.blockedUsers;

  if (type === "teach") {
    query["skillsToTeach.skill"] = regex;
  } else {
    query["skillsToLearn.skill"] = regex;
  }

  const [users, total] = await Promise.all([
    User.find(query)
      .select(
        "name email profilePicture bio skillsToTeach skillsToLearn averageRating sessionsCompleted timezone"
      )
      .skip(skip)
      .limit(parseInt(limit))
      .sort({ averageRating: -1 }),
    User.countDocuments(query),
  ]);

  // Calculate compatibility scores for each user
  const usersWithScores = await Promise.all(
    users.map(async (user) => {
      const compatibility = await calculateCompatibility(req.user.id, user._id);
      return {
        user: user.toObject(),
        ...compatibility,
      };
    })
  );

  // Sort by match score
  usersWithScores.sort((a, b) => b.matchScore - a.matchScore);

  res.status(200).json({
    success: true,
    count: usersWithScores.length,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / parseInt(limit)),
    },
    data: usersWithScores,
  });
});

/**
 * @desc    Get users who want to learn what I teach
 * @route   GET /api/matches/potential-students
 * @access  Private
 */
exports.getPotentialStudents = asyncHandler(async (req, res, next) => {
  const currentUser = await User.findById(req.user.id);

  if (!currentUser.skillsToTeach || currentUser.skillsToTeach.length === 0) {
    return res.status(200).json({
      success: true,
      data: [],
      message: "Add skills you can teach to find potential students",
    });
  }

  const teachingSkills = currentUser.skillsToTeach.map(
    (s) => new RegExp(s.skill, "i")
  );

  const potentialStudents = await User.find({
    _id: { $ne: req.user.id, $nin: currentUser.blockedUsers },
    isActive: true,
    blockedUsers: { $ne: req.user.id },
    "skillsToLearn.skill": { $in: teachingSkills },
  })
    .select("name profilePicture skillsToLearn skillsToTeach averageRating")
    .limit(20);

  res.status(200).json({
    success: true,
    count: potentialStudents.length,
    data: potentialStudents,
  });
});

/**
 * @desc    Get users who can teach what I want to learn
 * @route   GET /api/matches/potential-teachers
 * @access  Private
 */
exports.getPotentialTeachers = asyncHandler(async (req, res, next) => {
  const currentUser = await User.findById(req.user.id);

  if (!currentUser.skillsToLearn || currentUser.skillsToLearn.length === 0) {
    return res.status(200).json({
      success: true,
      data: [],
      message: "Add skills you want to learn to find potential teachers",
    });
  }

  const learningSkills = currentUser.skillsToLearn.map(
    (s) => new RegExp(s.skill, "i")
  );

  const potentialTeachers = await User.find({
    _id: { $ne: req.user.id, $nin: currentUser.blockedUsers },
    isActive: true,
    blockedUsers: { $ne: req.user.id },
    "skillsToTeach.skill": { $in: learningSkills },
  })
    .select("name profilePicture skillsToLearn skillsToTeach averageRating")
    .limit(20);

  res.status(200).json({
    success: true,
    count: potentialTeachers.length,
    data: potentialTeachers,
  });
});
