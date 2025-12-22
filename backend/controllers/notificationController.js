const Notification = require("../models/Notification");
const { asyncHandler, ErrorResponse } = require("../middleware/errorHandler");

/**
 * @desc    Get all notifications for current user
 * @route   GET /api/notifications
 * @access  Private
 */
exports.getNotifications = asyncHandler(async (req, res, next) => {
  const { page = 1, limit = 20, unreadOnly = false, type } = req.query;

  const result = await Notification.getUserNotifications(req.user.id, {
    page: parseInt(page),
    limit: parseInt(limit),
    unreadOnly: unreadOnly === "true",
    type,
  });

  res.status(200).json({
    success: true,
    ...result,
  });
});

/**
 * @desc    Get unread notification count
 * @route   GET /api/notifications/unread-count
 * @access  Private
 */
exports.getUnreadCount = asyncHandler(async (req, res, next) => {
  const count = await Notification.getUnreadCount(req.user.id);

  res.status(200).json({
    success: true,
    data: { unreadCount: count },
  });
});

/**
 * @desc    Mark notification as read
 * @route   PUT /api/notifications/:id/read
 * @access  Private
 */
exports.markAsRead = asyncHandler(async (req, res, next) => {
  const notification = await Notification.findById(req.params.id);

  if (!notification) {
    return next(new ErrorResponse("Notification not found", 404));
  }

  // Check if notification belongs to user
  if (notification.user.toString() !== req.user.id) {
    return next(new ErrorResponse("Not authorized", 403));
  }

  await notification.markAsRead();

  res.status(200).json({
    success: true,
    data: notification,
  });
});

/**
 * @desc    Mark all notifications as read
 * @route   PUT /api/notifications/read-all
 * @access  Private
 */
exports.markAllAsRead = asyncHandler(async (req, res, next) => {
  await Notification.markAllAsRead(req.user.id);

  res.status(200).json({
    success: true,
    message: "All notifications marked as read",
  });
});

/**
 * @desc    Delete notification
 * @route   DELETE /api/notifications/:id
 * @access  Private
 */
exports.deleteNotification = asyncHandler(async (req, res, next) => {
  const notification = await Notification.findById(req.params.id);

  if (!notification) {
    return next(new ErrorResponse("Notification not found", 404));
  }

  // Check if notification belongs to user
  if (notification.user.toString() !== req.user.id) {
    return next(new ErrorResponse("Not authorized", 403));
  }

  await notification.deleteOne();

  res.status(200).json({
    success: true,
    message: "Notification deleted",
  });
});

/**
 * @desc    Delete all notifications
 * @route   DELETE /api/notifications/all
 * @access  Private
 */
exports.deleteAllNotifications = asyncHandler(async (req, res, next) => {
  await Notification.deleteMany({ user: req.user.id });

  res.status(200).json({
    success: true,
    message: "All notifications deleted",
  });
});

/**
 * @desc    Get notifications by type
 * @route   GET /api/notifications/type/:type
 * @access  Private
 */
exports.getNotificationsByType = asyncHandler(async (req, res, next) => {
  const { type } = req.params;
  const { page = 1, limit = 20 } = req.query;

  const validTypes = [
    "message",
    "connection_request",
    "connection_accepted",
    "session_scheduled",
    "session_reminder",
    "session_cancelled",
    "feedback_received",
    "system",
  ];

  if (!validTypes.includes(type)) {
    return next(new ErrorResponse("Invalid notification type", 400));
  }

  const result = await Notification.getUserNotifications(req.user.id, {
    page: parseInt(page),
    limit: parseInt(limit),
    type,
  });

  res.status(200).json({
    success: true,
    ...result,
  });
});
