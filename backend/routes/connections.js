const express = require("express");
const router = express.Router();
const {
  sendConnectionRequest,
  getConnections,
  getPendingRequests,
  getSentRequests,
  getConnection,
  acceptConnection,
  rejectConnection,
  removeConnection,
  cancelConnectionRequest,
} = require("../controllers/connectionController");
const { protect } = require("../middleware/auth");
const { connectionRequestLimiter } = require("../middleware/rateLimiter");
const {
  connectionRequestValidation,
  mongoIdValidation,
} = require("../middleware/validation");

// All routes are protected
router.use(protect);

router.post(
  "/request",
  connectionRequestLimiter,
  connectionRequestValidation,
  sendConnectionRequest
);
router.get("/", getConnections);
router.get("/pending", getPendingRequests);
router.get("/sent", getSentRequests);
router.get("/:id", mongoIdValidation("id"), getConnection);
router.put("/:id/accept", mongoIdValidation("id"), acceptConnection);
router.put("/:id/reject", mongoIdValidation("id"), rejectConnection);
router.delete("/:id", mongoIdValidation("id"), removeConnection);
router.delete("/:id/cancel", mongoIdValidation("id"), cancelConnectionRequest);

module.exports = router;
