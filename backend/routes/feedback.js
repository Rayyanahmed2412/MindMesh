const express = require("express");
const router = express.Router();
const {
  submitFeedback,
  getReceivedFeedback,
  getGivenFeedback,
  getSessionFeedback,
  getFeedbackStats,
  respondToFeedback,
  canSubmitFeedback,
} = require("../controllers/feedbackController");
const { protect } = require("../middleware/auth");
const {
  feedbackValidation,
  mongoIdValidation,
} = require("../middleware/validation");

// All routes are protected
router.use(protect);

router.post("/", feedbackValidation, submitFeedback);
router.get("/received", getReceivedFeedback);
router.get("/given", getGivenFeedback);
router.get("/stats", getFeedbackStats);
router.get(
  "/session/:sessionId",
  mongoIdValidation("sessionId"),
  getSessionFeedback
);
router.get(
  "/can-submit/:sessionId",
  mongoIdValidation("sessionId"),
  canSubmitFeedback
);
router.put("/:id/respond", mongoIdValidation("id"), respondToFeedback);

module.exports = router;
