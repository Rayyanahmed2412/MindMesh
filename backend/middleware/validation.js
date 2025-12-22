const { body, param, query, validationResult } = require("express-validator");

// Handle validation errors
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map((err) => ({
      field: err.path,
      message: err.msg,
    }));

    return res.status(400).json({
      success: false,
      error: "Validation failed",
      errors: errorMessages,
      statusCode: 400,
    });
  }
  next();
};

// Auth validation rules
const registerValidation = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Name is required")
    .isLength({ min: 2, max: 100 })
    .withMessage("Name must be between 2 and 100 characters"),
  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email is required")
    .isEmail()
    .withMessage("Please provide a valid email")
    .normalizeEmail(),
  body("password")
    .notEmpty()
    .withMessage("Password is required")
    .isLength({ min: 6 })
    .withMessage("Password must be at least 6 characters")
    .matches(/\d/)
    .withMessage("Password must contain at least one number"),
  handleValidationErrors,
];

const loginValidation = [
  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email is required")
    .isEmail()
    .withMessage("Please provide a valid email")
    .normalizeEmail(),
  body("password").notEmpty().withMessage("Password is required"),
  handleValidationErrors,
];

const forgotPasswordValidation = [
  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email is required")
    .isEmail()
    .withMessage("Please provide a valid email")
    .normalizeEmail(),
  handleValidationErrors,
];

const resetPasswordValidation = [
  body("password")
    .notEmpty()
    .withMessage("Password is required")
    .isLength({ min: 6 })
    .withMessage("Password must be at least 6 characters")
    .matches(/\d/)
    .withMessage("Password must contain at least one number"),
  handleValidationErrors,
];

// User profile validation rules
const updateProfileValidation = [
  body("name")
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("Name must be between 2 and 100 characters"),
  body("bio")
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Bio cannot exceed 500 characters"),
  body("timezone")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Timezone cannot be empty"),
  body("languages")
    .optional()
    .isArray()
    .withMessage("Languages must be an array"),
  body("preferredSessionLength")
    .optional()
    .isIn([30, 45, 60, 90, 120])
    .withMessage("Invalid session length"),
  handleValidationErrors,
];

const updateSkillsToTeachValidation = [
  body("skillsToTeach")
    .isArray()
    .withMessage("Skills to teach must be an array"),
  body("skillsToTeach.*.skill")
    .trim()
    .notEmpty()
    .withMessage("Skill name is required"),
  body("skillsToTeach.*.proficiency")
    .isIn(["Beginner", "Intermediate", "Advanced", "Expert"])
    .withMessage("Invalid proficiency level"),
  handleValidationErrors,
];

const updateSkillsToLearnValidation = [
  body("skillsToLearn")
    .isArray()
    .withMessage("Skills to learn must be an array"),
  body("skillsToLearn.*.skill")
    .trim()
    .notEmpty()
    .withMessage("Skill name is required"),
  body("skillsToLearn.*.currentLevel")
    .isIn(["Complete Beginner", "Some Knowledge", "Intermediate"])
    .withMessage("Invalid current level"),
  handleValidationErrors,
];

// Connection validation rules
const connectionRequestValidation = [
  body("userId")
    .notEmpty()
    .withMessage("User ID is required")
    .isMongoId()
    .withMessage("Invalid user ID"),
  body("message")
    .optional()
    .trim()
    .isLength({ max: 300 })
    .withMessage("Message cannot exceed 300 characters"),
  handleValidationErrors,
];

// Session validation rules
const createSessionValidation = [
  body("connectionId")
    .notEmpty()
    .withMessage("Connection ID is required")
    .isMongoId()
    .withMessage("Invalid connection ID"),
  body("scheduledDateTime")
    .notEmpty()
    .withMessage("Scheduled date and time is required")
    .isISO8601()
    .withMessage("Invalid date format")
    .custom((value) => {
      if (new Date(value) < new Date()) {
        throw new Error("Session cannot be scheduled in the past");
      }
      return true;
    }),
  body("duration")
    .notEmpty()
    .withMessage("Duration is required")
    .isIn([30, 45, 60, 90, 120])
    .withMessage("Invalid duration"),
  body("whatLearning.skill")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Learning skill cannot be empty"),
  body("whatTeaching.skill")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Teaching skill cannot be empty"),
  handleValidationErrors,
];

const updateSessionValidation = [
  body("scheduledDateTime")
    .optional()
    .isISO8601()
    .withMessage("Invalid date format")
    .custom((value) => {
      if (new Date(value) < new Date()) {
        throw new Error("Session cannot be scheduled in the past");
      }
      return true;
    }),
  body("duration")
    .optional()
    .isIn([30, 45, 60, 90, 120])
    .withMessage("Invalid duration"),
  handleValidationErrors,
];

// Message validation rules
const sendMessageValidation = [
  body("connectionId")
    .notEmpty()
    .withMessage("Connection ID is required")
    .isMongoId()
    .withMessage("Invalid connection ID"),
  body("content")
    .trim()
    .notEmpty()
    .withMessage("Message content is required")
    .isLength({ max: 2000 })
    .withMessage("Message cannot exceed 2000 characters"),
  body("messageType")
    .optional()
    .isIn(["text", "file", "link", "image"])
    .withMessage("Invalid message type"),
  handleValidationErrors,
];

// Feedback validation rules
const feedbackValidation = [
  body("sessionId")
    .notEmpty()
    .withMessage("Session ID is required")
    .isMongoId()
    .withMessage("Invalid session ID"),
  body("ratings.overall")
    .notEmpty()
    .withMessage("Overall rating is required")
    .isInt({ min: 1, max: 5 })
    .withMessage("Rating must be between 1 and 5"),
  body("ratings.teachingQuality")
    .optional()
    .isInt({ min: 1, max: 5 })
    .withMessage("Rating must be between 1 and 5"),
  body("ratings.communication")
    .optional()
    .isInt({ min: 1, max: 5 })
    .withMessage("Rating must be between 1 and 5"),
  body("ratings.reliability")
    .optional()
    .isInt({ min: 1, max: 5 })
    .withMessage("Rating must be between 1 and 5"),
  body("ratings.friendliness")
    .optional()
    .isInt({ min: 1, max: 5 })
    .withMessage("Rating must be between 1 and 5"),
  body("writtenFeedback")
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Feedback cannot exceed 500 characters"),
  body("tags").optional().isArray().withMessage("Tags must be an array"),
  handleValidationErrors,
];

// MongoDB ID validation
const mongoIdValidation = (paramName = "id") => [
  param(paramName).isMongoId().withMessage(`Invalid ${paramName}`),
  handleValidationErrors,
];

// Pagination validation
const paginationValidation = [
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Page must be a positive integer"),
  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be between 1 and 100"),
  handleValidationErrors,
];

module.exports = {
  handleValidationErrors,
  registerValidation,
  loginValidation,
  forgotPasswordValidation,
  resetPasswordValidation,
  updateProfileValidation,
  updateSkillsToTeachValidation,
  updateSkillsToLearnValidation,
  connectionRequestValidation,
  createSessionValidation,
  updateSessionValidation,
  sendMessageValidation,
  feedbackValidation,
  mongoIdValidation,
  paginationValidation,
};
