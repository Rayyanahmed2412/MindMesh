const express = require("express");
const router = express.Router();
const {
  getMatches,
  getCompatibility,
  getPopularSkills,
  getSkillSuggestions,
  searchBySkill,
  getPotentialStudents,
  getPotentialTeachers,
} = require("../controllers/matchController");
const { protect } = require("../middleware/auth");
const { mongoIdValidation } = require("../middleware/validation");

// Public routes
router.get("/skills/popular", getPopularSkills);
router.get("/skills/suggestions", getSkillSuggestions);

// Protected routes
router.use(protect);

router.get("/", getMatches);
router.get("/search", searchBySkill);
router.get("/potential-students", getPotentialStudents);
router.get("/potential-teachers", getPotentialTeachers);
router.get(
  "/:userId/compatibility",
  mongoIdValidation("userId"),
  getCompatibility
);

module.exports = router;
