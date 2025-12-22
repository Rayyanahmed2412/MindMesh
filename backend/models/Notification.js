const mongoose = require("mongoose");

const NotificationSchema = new mongoose.Schema(
  {
    // User receiving the notification
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Notification type
    type: {
      type: String,
      enum: [
        "message",
        "connection_request",
        "connection_accepted",
        "connection_rejected",
        "session_scheduled",
        "session_reminder",
        "session_confirmed",
        "session_cancelled",
        "session_completed",
        "feedback_received",
        "feedback_reminder",
        "welcome",
        "system",
      ],
      required: true,
    },

    // Notification content
    title: {
      type: String,
      required: true,
      maxlength: 100,
    },
    message: {
      type: String,
      required: true,
      maxlength: 500,
    },

    // Related entities
    relatedEntity: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: "relatedEntityModel",
    },
    relatedEntityModel: {
      type: String,
      enum: ["Connection", "Session", "Message", "Feedback", "User"],
    },

    // Additional data for the notification
    data: {
      type: mongoose.Schema.Types.Mixed,
    },

    // Read status
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: Date,

    // Click action URL
    actionUrl: {
      type: String,
    },

    // Email sent status
    emailSent: {
      type: Boolean,
      default: false,
    },
    emailSentAt: Date,

    // Expiry
    expiresAt: Date,
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes
NotificationSchema.index({ user: 1, createdAt: -1 });
NotificationSchema.index({ user: 1, isRead: 1 });
NotificationSchema.index({ type: 1 });
NotificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Static method to create notification
NotificationSchema.statics.createNotification = async function (data) {
  const notification = await this.create({
    user: data.userId,
    type: data.type,
    title: data.title,
    message: data.message,
    relatedEntity: data.relatedEntityId,
    relatedEntityModel: data.relatedEntityModel,
    data: data.additionalData,
    actionUrl: data.actionUrl,
    expiresAt:
      data.expiresAt || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days default
  });

  return notification;
};

// Static method to get notifications for a user
NotificationSchema.statics.getUserNotifications = async function (
  userId,
  options = {}
) {
  const query = { user: userId };

  if (options.unreadOnly) {
    query.isRead = false;
  }

  if (options.type) {
    query.type = options.type;
  }

  const page = options.page || 1;
  const limit = options.limit || 20;
  const skip = (page - 1) * limit;

  const notifications = await this.find(query)
    .populate("relatedEntity")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await this.countDocuments(query);
  const unreadCount = await this.countDocuments({
    user: userId,
    isRead: false,
  });

  return {
    notifications,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
    unreadCount,
  };
};

// Static method to get unread count
NotificationSchema.statics.getUnreadCount = async function (userId) {
  return this.countDocuments({ user: userId, isRead: false });
};

// Static method to mark all as read
NotificationSchema.statics.markAllAsRead = async function (userId) {
  return this.updateMany(
    { user: userId, isRead: false },
    { isRead: true, readAt: new Date() }
  );
};

// Instance method to mark as read
NotificationSchema.methods.markAsRead = async function () {
  this.isRead = true;
  this.readAt = new Date();
  await this.save();
};

// Helper to generate notifications for common events
NotificationSchema.statics.notifyConnectionRequest = async function (
  recipientId,
  senderId,
  connectionId
) {
  const User = mongoose.model("User");
  const sender = await User.findById(senderId);

  return this.createNotification({
    userId: recipientId,
    type: "connection_request",
    title: "New Connection Request",
    message: `${sender.name} wants to connect with you!`,
    relatedEntityId: connectionId,
    relatedEntityModel: "Connection",
    actionUrl: "/matches",
  });
};

NotificationSchema.statics.notifyConnectionAccepted = async function (
  recipientId,
  accepterId,
  connectionId
) {
  const User = mongoose.model("User");
  const accepter = await User.findById(accepterId);

  return this.createNotification({
    userId: recipientId,
    type: "connection_accepted",
    title: "Connection Accepted",
    message: `${accepter.name} accepted your connection request!`,
    relatedEntityId: connectionId,
    relatedEntityModel: "Connection",
    actionUrl: `/session/${connectionId}`,
  });
};

NotificationSchema.statics.notifySessionScheduled = async function (
  recipientId,
  schedulerId,
  sessionId,
  sessionDate
) {
  const User = mongoose.model("User");
  const scheduler = await User.findById(schedulerId);

  return this.createNotification({
    userId: recipientId,
    type: "session_scheduled",
    title: "New Session Scheduled",
    message: `${scheduler.name} scheduled a session with you for ${new Date(
      sessionDate
    ).toLocaleDateString()}`,
    relatedEntityId: sessionId,
    relatedEntityModel: "Session",
    actionUrl: `/session/${sessionId}`,
  });
};

NotificationSchema.statics.notifySessionReminder = async function (
  recipientId,
  sessionId,
  timeUntil
) {
  return this.createNotification({
    userId: recipientId,
    type: "session_reminder",
    title: "Session Reminder",
    message: `Your session starts in ${timeUntil}!`,
    relatedEntityId: sessionId,
    relatedEntityModel: "Session",
    actionUrl: `/session/${sessionId}`,
  });
};

NotificationSchema.statics.notifyFeedbackReceived = async function (
  recipientId,
  feedbackId
) {
  return this.createNotification({
    userId: recipientId,
    type: "feedback_received",
    title: "New Feedback Received",
    message: "You received new feedback from a recent session!",
    relatedEntityId: feedbackId,
    relatedEntityModel: "Feedback",
    actionUrl: "/dashboard",
  });
};

NotificationSchema.statics.notifyNewMessage = async function (
  recipientId,
  senderId,
  connectionId
) {
  const User = mongoose.model("User");
  const sender = await User.findById(senderId);

  return this.createNotification({
    userId: recipientId,
    type: "message",
    title: "New Message",
    message: `${sender.name} sent you a message`,
    relatedEntityId: connectionId,
    relatedEntityModel: "Connection",
    actionUrl: `/session/${connectionId}`,
  });
};

module.exports = mongoose.model("Notification", NotificationSchema);
