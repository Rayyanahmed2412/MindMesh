const express = require("express");
const router = express.Router();
const {
  getMessages,
  sendMessage,
  markAsRead,
  markAllAsRead,
  uploadAttachment,
  deleteMessage,
  editMessage,
  getUnreadCount,
  getRecentMessages,
} = require("../controllers/messageController");
const { protect } = require("../middleware/auth");
const { handleAttachmentUpload } = require("../middleware/upload");
const { messageLimiter, uploadLimiter } = require("../middleware/rateLimiter");
const {
  sendMessageValidation,
  mongoIdValidation,
} = require("../middleware/validation");

// All routes are protected
router.use(protect);

router.get("/unread-count", getUnreadCount);
router.get("/recent", getRecentMessages);
router.post("/", messageLimiter, sendMessageValidation, sendMessage);
router.post("/upload", uploadLimiter, handleAttachmentUpload, uploadAttachment);
router.get("/:connectionId", mongoIdValidation("connectionId"), getMessages);
router.put(
  "/:connectionId/read-all",
  mongoIdValidation("connectionId"),
  markAllAsRead
);
router.put("/:id/read", mongoIdValidation("id"), markAsRead);
router.put("/:id", mongoIdValidation("id"), editMessage);
router.delete("/:id", mongoIdValidation("id"), deleteMessage);

module.exports = router;
