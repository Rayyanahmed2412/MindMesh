const express = require("express");
const router = express.Router();
const {
  createSession,
  getSessions,
  getSession,
  updateSession,
  cancelSession,
  completeSession,
  getUpcomingSessions,
  getSessionHistory,
  startSession,
  getCompletedSessionsNeedingFeedback,
} = require("../controllers/sessionController");
const { protect } = require("../middleware/auth");
const {
  createSessionValidation,
  updateSessionValidation,
  mongoIdValidation,
} = require("../middleware/validation");

// All routes are protected
router.use(protect);

router.post("/", createSessionValidation, createSession);
router.get("/", getSessions);
router.get("/upcoming", getUpcomingSessions);
router.get("/history", getSessionHistory);
router.get("/needs-feedback", getCompletedSessionsNeedingFeedback);
router.get("/:id", mongoIdValidation("id"), getSession);
router.put(
  "/:id",
  mongoIdValidation("id"),
  updateSessionValidation,
  updateSession
);
router.put("/:id/cancel", mongoIdValidation("id"), cancelSession);
router.put("/:id/complete", mongoIdValidation("id"), completeSession);
router.put("/:id/start", mongoIdValidation("id"), startSession);

module.exports = router;
