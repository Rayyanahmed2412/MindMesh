const express = require("express");
const router = express.Router();
const {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  deleteAllNotifications,
  getNotificationsByType,
} = require("../controllers/notificationController");
const { protect } = require("../middleware/auth");
const { mongoIdValidation } = require("../middleware/validation");

// All routes are protected
router.use(protect);

router.get("/", getNotifications);
router.get("/unread-count", getUnreadCount);
router.put("/read-all", markAllAsRead);
router.delete("/all", deleteAllNotifications);
router.get("/type/:type", getNotificationsByType);
router.put("/:id/read", mongoIdValidation("id"), markAsRead);
router.delete("/:id", mongoIdValidation("id"), deleteNotification);

module.exports = router;
