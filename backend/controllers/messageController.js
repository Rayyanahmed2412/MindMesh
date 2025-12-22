const Message = require("../models/Message");
const Connection = require("../models/Connection");
const Notification = require("../models/Notification");
const { asyncHandler, ErrorResponse } = require("../middleware/errorHandler");
const { getFileUrl } = require("../middleware/upload");

/**
 * @desc    Get messages for a connection
 * @route   GET /api/messages/:connectionId
 * @access  Private
 */
exports.getMessages = asyncHandler(async (req, res, next) => {
  const { connectionId } = req.params;
  const { page = 1, limit = 50 } = req.query;

  // Verify connection exists and user is part of it
  const connection = await Connection.findById(connectionId);
  if (!connection) {
    return next(new ErrorResponse("Connection not found", 404));
  }

  const isParticipant = connection.users.some(
    (u) => u.toString() === req.user.id
  );
  if (!isParticipant) {
    return next(
      new ErrorResponse("Not authorized to view these messages", 403)
    );
  }

  const result = await Message.getConnectionMessages(
    connectionId,
    parseInt(page),
    parseInt(limit)
  );

  // Mark messages as read
  await Message.markAsRead(connectionId, req.user.id);

  res.status(200).json({
    success: true,
    ...result,
  });
});

/**
 * @desc    Send a new message
 * @route   POST /api/messages
 * @access  Private
 */
exports.sendMessage = asyncHandler(async (req, res, next) => {
  const { connectionId, content, messageType = "text", replyTo } = req.body;

  // Verify connection exists and user is part of it
  const connection = await Connection.findById(connectionId);
  if (!connection) {
    return next(new ErrorResponse("Connection not found", 404));
  }

  const isParticipant = connection.users.some(
    (u) => u.toString() === req.user.id
  );
  if (!isParticipant) {
    return next(
      new ErrorResponse(
        "Not authorized to send messages in this connection",
        403
      )
    );
  }

  if (connection.status !== "accepted") {
    return next(
      new ErrorResponse("Can only send messages in accepted connections", 400)
    );
  }

  // Create message
  const message = await Message.create({
    connection: connectionId,
    sender: req.user.id,
    content,
    messageType,
    replyTo,
    readBy: [req.user.id], // Sender has read their own message
  });

  // Update connection last activity
  connection.lastActivity = new Date();
  await connection.save();

  // Get the other user to notify
  const otherUserId = connection.users.find(
    (u) => u.toString() !== req.user.id
  );

  // Create notification (this will be handled by socket for real-time, but create DB record)
  await Notification.notifyNewMessage(otherUserId, req.user.id, connectionId);

  await message.populate("sender", "name profilePicture");

  // Emit the message via Socket.IO for real-time delivery
  const io = req.app.get("io");
  if (io) {
    // Emit to the connection room
    io.to(`connection:${connectionId}`).emit("new_message", {
      message: {
        _id: message._id,
        connection: connectionId,
        sender: {
          _id: message.sender._id,
          name: message.sender.name,
          profilePicture: message.sender.profilePicture,
        },
        content: message.content,
        type: message.messageType,
        isRead: false,
        createdAt: message.createdAt,
      },
    });

    // Also emit directly to the user's personal room for notifications
    io.to(`user:${otherUserId}`).emit("notification", {
      type: "new_message",
      title: "New Message",
      message: `${req.user.name} sent you a message`,
      data: {
        connectionId,
        messageId: message._id,
      },
    });
  }

  res.status(201).json({
    success: true,
    data: message,
  });
});

/**
 * @desc    Mark message as read
 * @route   PUT /api/messages/:id/read
 * @access  Private
 */
exports.markAsRead = asyncHandler(async (req, res, next) => {
  const message = await Message.findById(req.params.id);

  if (!message) {
    return next(new ErrorResponse("Message not found", 404));
  }

  // Verify user is part of the connection
  const connection = await Connection.findById(message.connection);
  const isParticipant = connection.users.some(
    (u) => u.toString() === req.user.id
  );

  if (!isParticipant) {
    return next(new ErrorResponse("Not authorized", 403));
  }

  // Add user to readBy if not already there
  if (!message.readBy.includes(req.user.id)) {
    message.readBy.push(req.user.id);
    await message.save();
  }

  res.status(200).json({
    success: true,
    data: message,
  });
});

/**
 * @desc    Mark all messages in connection as read
 * @route   PUT /api/messages/:connectionId/read-all
 * @access  Private
 */
exports.markAllAsRead = asyncHandler(async (req, res, next) => {
  const { connectionId } = req.params;

  // Verify connection exists and user is part of it
  const connection = await Connection.findById(connectionId);
  if (!connection) {
    return next(new ErrorResponse("Connection not found", 404));
  }

  const isParticipant = connection.users.some(
    (u) => u.toString() === req.user.id
  );
  if (!isParticipant) {
    return next(new ErrorResponse("Not authorized", 403));
  }

  await Message.markAsRead(connectionId, req.user.id);

  res.status(200).json({
    success: true,
    message: "All messages marked as read",
  });
});

/**
 * @desc    Upload file attachment
 * @route   POST /api/messages/upload
 * @access  Private
 */
exports.uploadAttachment = asyncHandler(async (req, res, next) => {
  const { connectionId } = req.body;

  if (!req.file) {
    return next(new ErrorResponse("Please upload a file", 400));
  }

  // Verify connection exists and user is part of it
  const connection = await Connection.findById(connectionId);
  if (!connection) {
    return next(new ErrorResponse("Connection not found", 404));
  }

  const isParticipant = connection.users.some(
    (u) => u.toString() === req.user.id
  );
  if (!isParticipant) {
    return next(new ErrorResponse("Not authorized", 403));
  }

  if (connection.status !== "accepted") {
    return next(
      new ErrorResponse("Can only send files in accepted connections", 400)
    );
  }

  const fileUrl = getFileUrl(req.file);

  // Create message with file
  const message = await Message.create({
    connection: connectionId,
    sender: req.user.id,
    content: req.file.originalname || "File attachment",
    messageType: req.file.mimetype.startsWith("image/") ? "image" : "file",
    fileUrl,
    fileName: req.file.originalname,
    fileSize: req.file.size,
    fileMimeType: req.file.mimetype,
    readBy: [req.user.id],
  });

  // Update connection last activity
  connection.lastActivity = new Date();
  await connection.save();

  await message.populate("sender", "name profilePicture");

  res.status(201).json({
    success: true,
    data: message,
  });
});

/**
 * @desc    Delete message (soft delete)
 * @route   DELETE /api/messages/:id
 * @access  Private
 */
exports.deleteMessage = asyncHandler(async (req, res, next) => {
  const message = await Message.findById(req.params.id);

  if (!message) {
    return next(new ErrorResponse("Message not found", 404));
  }

  // Only sender can delete their message
  if (message.sender.toString() !== req.user.id) {
    return next(
      new ErrorResponse("Not authorized to delete this message", 403)
    );
  }

  await message.softDelete(req.user.id);

  res.status(200).json({
    success: true,
    message: "Message deleted",
  });
});

/**
 * @desc    Edit message
 * @route   PUT /api/messages/:id
 * @access  Private
 */
exports.editMessage = asyncHandler(async (req, res, next) => {
  const { content } = req.body;
  const message = await Message.findById(req.params.id);

  if (!message) {
    return next(new ErrorResponse("Message not found", 404));
  }

  // Only sender can edit their message
  if (message.sender.toString() !== req.user.id) {
    return next(new ErrorResponse("Not authorized to edit this message", 403));
  }

  if (message.messageType !== "text") {
    return next(new ErrorResponse("Can only edit text messages", 400));
  }

  await message.editMessage(content);

  await message.populate("sender", "name profilePicture");

  res.status(200).json({
    success: true,
    data: message,
  });
});

/**
 * @desc    Get unread message count for all connections
 * @route   GET /api/messages/unread-count
 * @access  Private
 */
exports.getUnreadCount = asyncHandler(async (req, res, next) => {
  // Get all user's connections
  const connections = await Connection.find({
    users: req.user.id,
    status: "accepted",
  });

  const unreadCounts = await Promise.all(
    connections.map(async (conn) => {
      const count = await Message.getUnreadCount(conn._id, req.user.id);
      return {
        connectionId: conn._id,
        unreadCount: count,
      };
    })
  );

  const totalUnread = unreadCounts.reduce(
    (sum, item) => sum + item.unreadCount,
    0
  );

  res.status(200).json({
    success: true,
    data: {
      total: totalUnread,
      byConnection: unreadCounts,
    },
  });
});

/**
 * @desc    Get last message for each connection
 * @route   GET /api/messages/recent
 * @access  Private
 */
exports.getRecentMessages = asyncHandler(async (req, res, next) => {
  // Get all user's accepted connections
  const connections = await Connection.find({
    users: req.user.id,
    status: "accepted",
  }).populate("users", "name profilePicture");

  const recentMessages = await Promise.all(
    connections.map(async (conn) => {
      const lastMessage = await Message.getLastMessage(conn._id);
      const unreadCount = await Message.getUnreadCount(conn._id, req.user.id);
      const otherUser = conn.users.find(
        (u) => u._id.toString() !== req.user.id
      );

      return {
        connectionId: conn._id,
        otherUser,
        lastMessage,
        unreadCount,
        lastActivity: conn.lastActivity,
      };
    })
  );

  // Sort by last activity
  recentMessages.sort(
    (a, b) => new Date(b.lastActivity) - new Date(a.lastActivity)
  );

  res.status(200).json({
    success: true,
    data: recentMessages,
  });
});
