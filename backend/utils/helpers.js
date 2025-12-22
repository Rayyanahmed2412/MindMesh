/**
 * Helper utilities for MindMesh backend
 */

/**
 * Paginate query results
 * @param {Object} model - Mongoose model
 * @param {Object} query - Query object
 * @param {Object} options - Pagination options
 */
const paginate = async (model, query = {}, options = {}) => {
  const page = parseInt(options.page) || 1;
  const limit = parseInt(options.limit) || 10;
  const skip = (page - 1) * limit;
  const sort = options.sort || { createdAt: -1 };
  const select = options.select || "";
  const populate = options.populate || "";

  const [results, total] = await Promise.all([
    model
      .find(query)
      .select(select)
      .populate(populate)
      .sort(sort)
      .skip(skip)
      .limit(limit),
    model.countDocuments(query),
  ]);

  return {
    data: results,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
    },
  };
};

/**
 * Format date for display
 * @param {Date} date - Date to format
 * @param {string} timezone - User's timezone
 */
const formatDate = (date, timezone = "UTC") => {
  try {
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "full",
      timeStyle: "short",
      timeZone: timezone,
    }).format(new Date(date));
  } catch (e) {
    return new Date(date).toLocaleString();
  }
};

/**
 * Format duration in minutes to human readable
 * @param {number} minutes - Duration in minutes
 */
const formatDuration = (minutes) => {
  if (minutes < 60) {
    return `${minutes} minutes`;
  }
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (remainingMinutes === 0) {
    return `${hours} hour${hours > 1 ? "s" : ""}`;
  }
  return `${hours} hour${hours > 1 ? "s" : ""} ${remainingMinutes} minutes`;
};

/**
 * Calculate time until a date
 * @param {Date} date - Target date
 */
const getTimeUntil = (date) => {
  const now = new Date();
  const target = new Date(date);
  const diff = target - now;

  if (diff < 0) return "past";

  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days} day${days > 1 ? "s" : ""}`;
  if (hours > 0) return `${hours} hour${hours > 1 ? "s" : ""}`;
  if (minutes > 0) return `${minutes} minute${minutes > 1 ? "s" : ""}`;
  return "less than a minute";
};

/**
 * Sanitize user object for response (remove sensitive fields)
 * @param {Object} user - User object
 */
const sanitizeUser = (user) => {
  if (!user) return null;

  const userObj = user.toObject ? user.toObject() : { ...user };

  delete userObj.password;
  delete userObj.resetPasswordToken;
  delete userObj.resetPasswordExpire;
  delete userObj.emailVerificationToken;
  delete userObj.emailVerificationExpire;
  delete userObj.__v;

  return userObj;
};

/**
 * Generate random string for tokens
 * @param {number} length - Length of string
 */
const generateRandomString = (length = 32) => {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

/**
 * Normalize skill name for comparison
 * @param {string} skill - Skill name
 */
const normalizeSkill = (skill) => {
  return skill
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ");
};

/**
 * Check if two skills are similar
 * @param {string} skill1 - First skill
 * @param {string} skill2 - Second skill
 */
const skillsAreSimilar = (skill1, skill2) => {
  const normalized1 = normalizeSkill(skill1);
  const normalized2 = normalizeSkill(skill2);

  // Exact match
  if (normalized1 === normalized2) return true;

  // One contains the other
  if (normalized1.includes(normalized2) || normalized2.includes(normalized1))
    return true;

  // Check for common variations
  const variations = {
    javascript: ["js", "javascript", "java script"],
    typescript: ["ts", "typescript", "type script"],
    python: ["python", "py"],
    react: ["react", "reactjs", "react.js"],
    node: ["node", "nodejs", "node.js"],
    vue: ["vue", "vuejs", "vue.js"],
    angular: ["angular", "angularjs", "angular.js"],
    css: ["css", "css3", "cascading style sheets"],
    html: ["html", "html5", "hypertext markup language"],
    sql: ["sql", "mysql", "postgresql", "postgres"],
    "machine learning": ["ml", "machine learning", "machinelearning"],
    "artificial intelligence": ["ai", "artificial intelligence"],
    "user experience": ["ux", "user experience"],
    "user interface": ["ui", "user interface"],
  };

  for (const [key, values] of Object.entries(variations)) {
    if (values.includes(normalized1) && values.includes(normalized2)) {
      return true;
    }
  }

  return false;
};

/**
 * Get popular skills from user database
 * @param {Object} User - User model
 * @param {number} limit - Number of skills to return
 */
const getPopularSkills = async (User, limit = 20) => {
  const teachingSkills = await User.aggregate([
    { $unwind: "$skillsToTeach" },
    { $group: { _id: "$skillsToTeach.skill", count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: limit },
  ]);

  const learningSkills = await User.aggregate([
    { $unwind: "$skillsToLearn" },
    { $group: { _id: "$skillsToLearn.skill", count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: limit },
  ]);

  // Combine and deduplicate
  const allSkills = new Map();

  teachingSkills.forEach((s) => {
    allSkills.set(s._id, (allSkills.get(s._id) || 0) + s.count);
  });

  learningSkills.forEach((s) => {
    allSkills.set(s._id, (allSkills.get(s._id) || 0) + s.count);
  });

  return Array.from(allSkills.entries())
    .map(([skill, count]) => ({ skill, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
};

/**
 * Calculate user statistics
 * @param {Object} userId - User ID
 * @param {Object} models - Object containing required models
 */
const calculateUserStats = async (
  userId,
  { Session, Connection, Feedback }
) => {
  const [totalSessions, completedSessions, totalConnections, feedbackStats] =
    await Promise.all([
      Session.countDocuments({ participants: userId }),
      Session.countDocuments({ participants: userId, status: "completed" }),
      Connection.countDocuments({ users: userId, status: "accepted" }),
      Feedback.getUserStats(userId),
    ]);

  return {
    totalSessions,
    completedSessions,
    totalConnections,
    ...feedbackStats,
  };
};

/**
 * Validate MongoDB ObjectId
 * @param {string} id - ID to validate
 */
const isValidObjectId = (id) => {
  const mongoose = require("mongoose");
  return mongoose.Types.ObjectId.isValid(id);
};

/**
 * Sleep function for async operations
 * @param {number} ms - Milliseconds to sleep
 */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Retry function with exponential backoff
 * @param {Function} fn - Function to retry
 * @param {number} maxRetries - Maximum number of retries
 */
const retry = async (fn, maxRetries = 3) => {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      if (i === maxRetries - 1) throw error;
      await sleep(Math.pow(2, i) * 1000);
    }
  }
};

module.exports = {
  paginate,
  formatDate,
  formatDuration,
  getTimeUntil,
  sanitizeUser,
  generateRandomString,
  normalizeSkill,
  skillsAreSimilar,
  getPopularSkills,
  calculateUserStats,
  isValidObjectId,
  sleep,
  retry,
};
