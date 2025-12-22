const User = require("../models/User");

/**
 * MindMesh Matching Algorithm
 *
 * This algorithm calculates compatibility scores between users based on:
 * - Skill Alignment (40%): Mutual skill exchange potential
 * - Timezone Compatibility (20%): Time zone proximity
 * - Availability Overlap (15%): Common available time slots
 * - Language Commonality (10%): Shared languages
 * - Experience Level Compatibility (10%): Complementary experience levels
 * - User Ratings (5%): Reputation score
 */

// Weights for each factor
const WEIGHTS = {
  skillAlignment: 0.4,
  timezoneCompatibility: 0.2,
  availabilityOverlap: 0.15,
  languageCommonality: 0.1,
  experienceCompatibility: 0.1,
  userRatings: 0.05,
};

/**
 * Calculate skill alignment score between two users
 * Checks if user A wants to learn what user B can teach and vice versa
 */
const calculateSkillAlignment = (userA, userB) => {
  let score = 0;
  let matchedSkills = {
    userALearns: [],
    userATeaches: [],
  };

  // Get skill names in lowercase for comparison
  const userATeaches = userA.skillsToTeach.map((s) => s.skill.toLowerCase());
  const userALearns = userA.skillsToLearn.map((s) => s.skill.toLowerCase());
  const userBTeaches = userB.skillsToTeach.map((s) => s.skill.toLowerCase());
  const userBLearns = userB.skillsToLearn.map((s) => s.skill.toLowerCase());

  // Check if A wants to learn what B teaches
  const aLearnsFromB = userALearns.filter((skill) =>
    userBTeaches.some(
      (bSkill) =>
        bSkill.includes(skill) ||
        skill.includes(bSkill) ||
        levenshteinSimilarity(skill, bSkill) > 0.7
    )
  );

  // Check if B wants to learn what A teaches
  const bLearnsFromA = userBLearns.filter((skill) =>
    userATeaches.some(
      (aSkill) =>
        aSkill.includes(skill) ||
        skill.includes(aSkill) ||
        levenshteinSimilarity(skill, aSkill) > 0.7
    )
  );

  // Calculate score based on mutual matches
  if (aLearnsFromB.length > 0 && bLearnsFromA.length > 0) {
    // Perfect reciprocal match - both can learn from each other
    score = 100;
    matchedSkills.userALearns = aLearnsFromB;
    matchedSkills.userATeaches = bLearnsFromA;
  } else if (aLearnsFromB.length > 0 || bLearnsFromA.length > 0) {
    // One-way match
    score = 50;
    matchedSkills.userALearns = aLearnsFromB;
    matchedSkills.userATeaches = bLearnsFromA;
  }

  // Bonus for multiple skill matches
  const totalMatches = aLearnsFromB.length + bLearnsFromA.length;
  if (totalMatches > 2) {
    score = Math.min(100, score + (totalMatches - 2) * 5);
  }

  return { score, matchedSkills };
};

/**
 * Calculate timezone compatibility
 * Users in same or adjacent timezones score higher
 */
const calculateTimezoneCompatibility = (userA, userB) => {
  const tzA = userA.timezone || "UTC";
  const tzB = userB.timezone || "UTC";

  // Same timezone
  if (tzA === tzB) {
    return 100;
  }

  // Try to calculate hour difference
  try {
    const now = new Date();
    const offsetA = getTimezoneOffset(tzA, now);
    const offsetB = getTimezoneOffset(tzB, now);
    const hourDiff = Math.abs(offsetA - offsetB) / 60;

    if (hourDiff <= 2) return 90;
    if (hourDiff <= 4) return 70;
    if (hourDiff <= 6) return 50;
    if (hourDiff <= 8) return 30;
    if (hourDiff <= 10) return 15;
    return 5;
  } catch (e) {
    // If timezone parsing fails, return neutral score
    return 50;
  }
};

/**
 * Get timezone offset in minutes
 */
const getTimezoneOffset = (timezone, date) => {
  try {
    const options = { timeZone: timezone, timeZoneName: "short" };
    const formatter = new Intl.DateTimeFormat("en-US", options);
    const parts = formatter.formatToParts(date);

    // Default to UTC if can't determine
    return 0;
  } catch (e) {
    return 0;
  }
};

/**
 * Calculate availability overlap
 * More common available time slots = higher score
 */
const calculateAvailabilityOverlap = (userA, userB) => {
  const availA = userA.availability || [];
  const availB = userB.availability || [];

  if (availA.length === 0 || availB.length === 0) {
    return 50; // Neutral if no availability set
  }

  // Check for 'Flexible' availability
  if (availA.includes("Flexible") || availB.includes("Flexible")) {
    return 90;
  }

  // Find common availability slots
  const commonSlots = availA.filter((slot) => availB.includes(slot));

  // Calculate score based on overlap
  const overlapPercentage =
    (commonSlots.length / Math.min(availA.length, availB.length)) * 100;

  // Also consider similar time preferences (morning, afternoon, evening)
  const timePeriods = ["Morning", "Afternoon", "Evening"];
  let periodOverlap = 0;

  timePeriods.forEach((period) => {
    const aHasPeriod = availA.some((slot) => slot.includes(period));
    const bHasPeriod = availB.some((slot) => slot.includes(period));
    if (aHasPeriod && bHasPeriod) periodOverlap++;
  });

  const periodScore = (periodOverlap / 3) * 30;

  return Math.min(100, overlapPercentage + periodScore);
};

/**
 * Calculate language commonality
 * Users sharing languages score higher
 */
const calculateLanguageCommonality = (userA, userB) => {
  const langA = (userA.languages || ["English"]).map((l) => l.toLowerCase());
  const langB = (userB.languages || ["English"]).map((l) => l.toLowerCase());

  const commonLanguages = langA.filter((lang) => langB.includes(lang));

  if (commonLanguages.length === 0) {
    return 0; // No common language is a deal-breaker
  }

  // Higher score for more common languages
  if (commonLanguages.length >= 3) return 100;
  if (commonLanguages.length === 2) return 80;
  return 60; // At least one common language
};

/**
 * Calculate experience level compatibility
 * Match beginners with experts, intermediates with advanced
 */
const calculateExperienceCompatibility = (userA, userB) => {
  // Get the skill alignment first to know which skills to compare
  const { matchedSkills } = calculateSkillAlignment(userA, userB);

  if (
    matchedSkills.userALearns.length === 0 &&
    matchedSkills.userATeaches.length === 0
  ) {
    return 50; // Neutral if no skill match
  }

  let totalScore = 0;
  let comparisons = 0;

  // For skills A wants to learn from B
  matchedSkills.userALearns.forEach((skillName) => {
    const aSkill = userA.skillsToLearn.find(
      (s) =>
        s.skill.toLowerCase().includes(skillName) ||
        skillName.includes(s.skill.toLowerCase())
    );
    const bSkill = userB.skillsToTeach.find(
      (s) =>
        s.skill.toLowerCase().includes(skillName) ||
        skillName.includes(s.skill.toLowerCase())
    );

    if (aSkill && bSkill) {
      totalScore += getExperiencePairScore(
        aSkill.currentLevel,
        bSkill.proficiency
      );
      comparisons++;
    }
  });

  // For skills A teaches to B
  matchedSkills.userATeaches.forEach((skillName) => {
    const aSkill = userA.skillsToTeach.find(
      (s) =>
        s.skill.toLowerCase().includes(skillName) ||
        skillName.includes(s.skill.toLowerCase())
    );
    const bSkill = userB.skillsToLearn.find(
      (s) =>
        s.skill.toLowerCase().includes(skillName) ||
        skillName.includes(s.skill.toLowerCase())
    );

    if (aSkill && bSkill) {
      totalScore += getExperiencePairScore(
        bSkill.currentLevel,
        aSkill.proficiency
      );
      comparisons++;
    }
  });

  if (comparisons === 0) return 50;
  return totalScore / comparisons;
};

/**
 * Get score for teacher-learner experience pair
 */
const getExperiencePairScore = (learnerLevel, teacherProficiency) => {
  const teacherLevels = ["Beginner", "Intermediate", "Advanced", "Expert"];
  const learnerLevels = ["Complete Beginner", "Some Knowledge", "Intermediate"];

  const teacherIdx = teacherLevels.indexOf(teacherProficiency);
  const learnerIdx = learnerLevels.indexOf(learnerLevel);

  // Expert teaching beginners is ideal
  if (teacherIdx === 3 && learnerIdx === 0) return 100;
  if (teacherIdx === 3 && learnerIdx === 1) return 90;
  if (teacherIdx === 2 && learnerIdx === 0) return 85;
  if (teacherIdx === 2 && learnerIdx === 1) return 80;
  if (teacherIdx === 3 && learnerIdx === 2) return 75;
  if (teacherIdx === 2 && learnerIdx === 2) return 70;
  if (teacherIdx === 1 && learnerIdx === 0) return 60;
  if (teacherIdx === 1 && learnerIdx === 1) return 50;

  // Beginner teaching anyone is not ideal
  if (teacherIdx === 0) return 20;

  return 50;
};

/**
 * Calculate user rating score
 */
const calculateRatingScore = (user) => {
  if (user.totalRatings === 0) {
    return 50; // Neutral for new users
  }

  // Scale rating (1-5) to 0-100
  const ratingScore = (user.averageRating / 5) * 100;

  // Bonus for having more ratings (trust factor)
  const trustBonus = Math.min(10, user.totalRatings);

  return Math.min(100, ratingScore + trustBonus);
};

/**
 * Levenshtein distance for fuzzy skill matching
 */
const levenshteinSimilarity = (str1, str2) => {
  const track = Array(str2.length + 1)
    .fill(null)
    .map(() => Array(str1.length + 1).fill(null));

  for (let i = 0; i <= str1.length; i += 1) {
    track[0][i] = i;
  }
  for (let j = 0; j <= str2.length; j += 1) {
    track[j][0] = j;
  }

  for (let j = 1; j <= str2.length; j += 1) {
    for (let i = 1; i <= str1.length; i += 1) {
      const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
      track[j][i] = Math.min(
        track[j][i - 1] + 1,
        track[j - 1][i] + 1,
        track[j - 1][i - 1] + indicator
      );
    }
  }

  const distance = track[str2.length][str1.length];
  const maxLength = Math.max(str1.length, str2.length);
  return 1 - distance / maxLength;
};

/**
 * Generate match basis explanation
 */
const generateMatchBasis = (userA, userB, scores, matchedSkills) => {
  const reasons = [];

  // Skill matches
  if (matchedSkills.userALearns.length > 0) {
    reasons.push(
      `You can learn ${matchedSkills.userALearns.join(", ")} from ${userB.name}`
    );
  }
  if (matchedSkills.userATeaches.length > 0) {
    reasons.push(
      `You can teach ${matchedSkills.userATeaches.join(", ")} to ${userB.name}`
    );
  }

  // Other strong factors
  if (scores.timezoneCompatibility >= 80) {
    reasons.push("You're in similar time zones");
  }
  if (scores.availabilityOverlap >= 70) {
    reasons.push("Your schedules have good overlap");
  }
  if (scores.languageCommonality >= 80) {
    const commonLangs = (userA.languages || []).filter((l) =>
      (userB.languages || [])
        .map((x) => x.toLowerCase())
        .includes(l.toLowerCase())
    );
    if (commonLangs.length > 0) {
      reasons.push(`You both speak ${commonLangs.join(", ")}`);
    }
  }
  if (userB.averageRating >= 4) {
    reasons.push(
      `${userB.name} has excellent reviews (${userB.averageRating.toFixed(
        1
      )} stars)`
    );
  }

  return reasons.join(". ") + ".";
};

/**
 * Main function to find matches for a user
 */
const findMatches = async (userId, options = {}) => {
  const {
    limit = 10,
    minScore = 30,
    excludeConnected = true,
    excludeBlocked = true,
  } = options;

  // Get the current user
  const currentUser = await User.findById(userId);
  if (!currentUser) {
    throw new Error("User not found");
  }

  // Build query to find potential matches
  const query = {
    _id: { $ne: userId },
    isActive: true,
  };

  // Exclude already connected users
  if (excludeConnected) {
    query._id.$nin = currentUser.connections || [];
  }

  // Exclude blocked users
  if (excludeBlocked) {
    const blockedIds = currentUser.blockedUsers || [];
    if (query._id.$nin) {
      query._id.$nin = [...query._id.$nin, ...blockedIds];
    } else {
      query._id.$nin = blockedIds;
    }
  }

  // Also exclude users who blocked current user
  query.blockedUsers = { $ne: userId };

  // Get potential matches
  const potentialMatches = await User.find(query).select(
    "name email profilePicture bio skillsToTeach skillsToLearn availability timezone languages preferredSessionLength averageRating totalRatings sessionsCompleted"
  );

  // Calculate compatibility scores for each potential match
  const scoredMatches = potentialMatches.map((candidate) => {
    const skillResult = calculateSkillAlignment(currentUser, candidate);

    const scores = {
      skillAlignment: skillResult.score,
      timezoneCompatibility: calculateTimezoneCompatibility(
        currentUser,
        candidate
      ),
      availabilityOverlap: calculateAvailabilityOverlap(currentUser, candidate),
      languageCommonality: calculateLanguageCommonality(currentUser, candidate),
      experienceCompatibility: calculateExperienceCompatibility(
        currentUser,
        candidate
      ),
      userRatings: calculateRatingScore(candidate),
    };

    // Calculate weighted total score
    const totalScore =
      scores.skillAlignment * WEIGHTS.skillAlignment +
      scores.timezoneCompatibility * WEIGHTS.timezoneCompatibility +
      scores.availabilityOverlap * WEIGHTS.availabilityOverlap +
      scores.languageCommonality * WEIGHTS.languageCommonality +
      scores.experienceCompatibility * WEIGHTS.experienceCompatibility +
      scores.userRatings * WEIGHTS.userRatings;

    const matchBasis = generateMatchBasis(
      currentUser,
      candidate,
      scores,
      skillResult.matchedSkills
    );

    return {
      user: candidate,
      matchScore: Math.round(totalScore),
      matchBasis,
      matchDetails: scores,
      matchedSkills: skillResult.matchedSkills,
    };
  });

  // Filter by minimum score and sort by score descending
  const filteredMatches = scoredMatches
    .filter((match) => match.matchScore >= minScore)
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, limit);

  return filteredMatches;
};

/**
 * Calculate compatibility between two specific users
 */
const calculateCompatibility = async (userAId, userBId) => {
  const [userA, userB] = await Promise.all([
    User.findById(userAId),
    User.findById(userBId),
  ]);

  if (!userA || !userB) {
    throw new Error("One or both users not found");
  }

  const skillResult = calculateSkillAlignment(userA, userB);

  const scores = {
    skillAlignment: skillResult.score,
    timezoneCompatibility: calculateTimezoneCompatibility(userA, userB),
    availabilityOverlap: calculateAvailabilityOverlap(userA, userB),
    languageCommonality: calculateLanguageCommonality(userA, userB),
    experienceCompatibility: calculateExperienceCompatibility(userA, userB),
    userRatings: calculateRatingScore(userB),
  };

  const totalScore =
    scores.skillAlignment * WEIGHTS.skillAlignment +
    scores.timezoneCompatibility * WEIGHTS.timezoneCompatibility +
    scores.availabilityOverlap * WEIGHTS.availabilityOverlap +
    scores.languageCommonality * WEIGHTS.languageCommonality +
    scores.experienceCompatibility * WEIGHTS.experienceCompatibility +
    scores.userRatings * WEIGHTS.userRatings;

  const matchBasis = generateMatchBasis(
    userA,
    userB,
    scores,
    skillResult.matchedSkills
  );

  return {
    matchScore: Math.round(totalScore),
    matchBasis,
    matchDetails: scores,
    matchedSkills: skillResult.matchedSkills,
  };
};

module.exports = {
  findMatches,
  calculateCompatibility,
  WEIGHTS,
};
