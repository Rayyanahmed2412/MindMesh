const mongoose = require("mongoose");

const MessageSchema = new mongoose.Schema(
  {
    // Connection this message belongs to
    connection: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Connection",
      required: true,
    },

    // Message sender
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Message content
    content: {
      type: String,
      required: [true, "Message content is required"],
      maxlength: [2000, "Message cannot exceed 2000 characters"],
    },

    // Message type
    messageType: {
      type: String,
      enum: ["text", "file", "link", "image", "system"],
      default: "text",
    },

    // File attachment information
    fileUrl: {
      type: String,
    },
    fileName: {
      type: String,
    },
    fileSize: {
      type: Number,
    },
    fileMimeType: {
      type: String,
    },

    // Read status
    readBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    // Soft delete
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: Date,
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    // Edit history
    isEdited: {
      type: Boolean,
      default: false,
    },
    editedAt: Date,
    originalContent: String,

    // Reactions (optional feature)
    reactions: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        emoji: String,
      },
    ],

    // Reply to another message
    replyTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes
MessageSchema.index({ connection: 1, createdAt: -1 });
MessageSchema.index({ sender: 1 });
MessageSchema.index({ createdAt: -1 });

// Virtual to check if message is read by all participants
MessageSchema.virtual("isRead").get(function () {
  // This would need connection context to work properly
  return this.readBy.length > 1;
});

// Static method to get messages for a connection with pagination
MessageSchema.statics.getConnectionMessages = async function (
  connectionId,
  page = 1,
  limit = 50
) {
  const skip = (page - 1) * limit;

  const messages = await this.find({
    connection: connectionId,
    isDeleted: false,
  })
    .populate("sender", "name profilePicture")
    .populate("replyTo", "content sender")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await this.countDocuments({
    connection: connectionId,
    isDeleted: false,
  });

  return {
    messages: messages.reverse(), // Return in chronological order
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
      hasMore: skip + messages.length < total,
    },
  };
};

// Static method to get unread count for a user in a connection
MessageSchema.statics.getUnreadCount = async function (connectionId, userId) {
  return this.countDocuments({
    connection: connectionId,
    sender: { $ne: userId },
    readBy: { $ne: userId },
    isDeleted: false,
  });
};

// Static method to mark messages as read
MessageSchema.statics.markAsRead = async function (connectionId, userId) {
  return this.updateMany(
    {
      connection: connectionId,
      sender: { $ne: userId },
      readBy: { $ne: userId },
    },
    {
      $addToSet: { readBy: userId },
    }
  );
};

// Static method to get last message in a connection
MessageSchema.statics.getLastMessage = async function (connectionId) {
  return this.findOne({
    connection: connectionId,
    isDeleted: false,
  })
    .sort({ createdAt: -1 })
    .populate("sender", "name");
};

// Instance method to soft delete
MessageSchema.methods.softDelete = async function (userId) {
  this.isDeleted = true;
  this.deletedAt = new Date();
  this.deletedBy = userId;
  await this.save();
};

// Instance method to edit message
MessageSchema.methods.editMessage = async function (newContent) {
  if (!this.isEdited) {
    this.originalContent = this.content;
  }
  this.content = newContent;
  this.isEdited = true;
  this.editedAt = new Date();
  await this.save();
};

module.exports = mongoose.model("Message", MessageSchema);
