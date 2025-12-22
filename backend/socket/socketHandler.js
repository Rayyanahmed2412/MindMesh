const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Message = require("../models/Message");
const Connection = require("../models/Connection");
const Notification = require("../models/Notification");

// Store connected users: { odl: { odl: odl,  userId: odl } }
const connectedUsers = new Map();

// Get user's odl ID by user ID
const getSocketId = (userId) => {
  for (const [socketId, data] of connectedUsers.entries()) {
    if (data.userId === userId.toString()) {
      return socketId;
    }
  }
  return null;
};

// Get online users
const getOnlineUsers = () => {
  const users = [];
  for (const [socketId, data] of connectedUsers.entries()) {
    users.push(data.userId);
  }
  return users;
};

// Emit to specific user
const emitToUser = (io, userId, event, data) => {
  const socketId = getSocketId(userId);
  if (socketId) {
    io.to(socketId).emit(event, data);
    return true;
  }
  return false;
};

const socketHandler = (io) => {
  // Middleware for authentication
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.query.token;

      if (!token) {
        return next(new Error("Authentication error: No token provided"));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select("-password");

      if (!user) {
        return next(new Error("Authentication error: User not found"));
      }

      socket.user = user;
      next();
    } catch (error) {
      next(new Error("Authentication error: Invalid token"));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.user._id.toString();
    console.log(`User connected: ${userId}`);

    // Store the connection
    connectedUsers.set(socket.id, {
      socketId: socket.id,
      userId: userId,
    });

    // Update user's online status
    User.findByIdAndUpdate(userId, {
      isOnline: true,
      lastSeen: new Date(),
    }).catch((err) => console.error("Error updating online status:", err));

    // Broadcast online status to friends/connections
    socket.broadcast.emit("user_online", { userId });

    // Send current online users to the connected user
    socket.emit("online_users", getOnlineUsers());

    // Join user's personal room
    socket.join(`user:${userId}`);

    // Join connection rooms
    Connection.find({
      users: userId,
      status: "accepted",
    }).then((connections) => {
      connections.forEach((connection) => {
        socket.join(`connection:${connection._id}`);
      });
    });

    // Handle joining a conversation
    socket.on("join_conversation", async (connectionId) => {
      try {
        const connection = await Connection.findOne({
          _id: connectionId,
          users: userId,
          status: "accepted",
        });

        if (connection) {
          socket.join(`connection:${connectionId}`);
          socket.emit("joined_conversation", { connectionId });
        } else {
          socket.emit("error", {
            message: "Connection not found or not accepted",
          });
        }
      } catch (error) {
        socket.emit("error", { message: "Error joining conversation" });
      }
    });

    // Handle leaving a conversation
    socket.on("leave_conversation", (connectionId) => {
      socket.leave(`connection:${connectionId}`);
      socket.emit("left_conversation", { connectionId });
    });

    // Handle sending a message
    socket.on("send_message", async (data) => {
      try {
        const { connectionId, content, type = "text", attachments = [] } = data;

        // Verify connection exists and user is part of it
        const connection = await Connection.findOne({
          _id: connectionId,
          users: userId,
          status: "accepted",
        });

        if (!connection) {
          return socket.emit("error", {
            message: "Connection not found or not accepted",
          });
        }

        // Get the recipient
        const recipientId = connection.users.find(
          (u) => u.toString() !== userId
        );

        // Create the message
        const message = await Message.create({
          connection: connectionId,
          sender: userId,
          recipient: recipientId,
          content,
          type,
          attachments,
        });

        // Populate sender info
        await message.populate("sender", "name profilePicture");

        // Update connection's last message
        await Connection.findByIdAndUpdate(connectionId, {
          lastMessage: {
            content: content.substring(0, 100),
            sender: userId,
            timestamp: new Date(),
          },
        });

        // Emit to all users in the conversation room
        io.to(`connection:${connectionId}`).emit("new_message", {
          message: {
            _id: message._id,
            connection: connectionId,
            sender: message.sender,
            content: message.content,
            type: message.type,
            attachments: message.attachments,
            isRead: message.isRead,
            createdAt: message.createdAt,
          },
        });

        // Send notification to recipient if they're not in the conversation
        const recipientSocketId = getSocketId(recipientId);
        if (recipientSocketId) {
          io.to(recipientSocketId).emit("notification", {
            type: "new_message",
            title: "New Message",
            message: `${socket.user.name} sent you a message`,
            data: {
              connectionId,
              messageId: message._id,
            },
          });
        }

        // Create notification in database
        await Notification.createNotification({
          recipient: recipientId,
          sender: userId,
          type: "new_message",
          title: "New Message",
          message: `${socket.user.name} sent you a message`,
          relatedConnection: connectionId,
        });

        // Confirm message sent to sender
        socket.emit("message_sent", {
          tempId: data.tempId,
          messageId: message._id,
        });
      } catch (error) {
        console.error("Error sending message:", error);
        socket.emit("error", { message: "Error sending message" });
      }
    });

    // Handle typing indicator
    socket.on("typing_start", async (data) => {
      const { connectionId } = data;

      try {
        const connection = await Connection.findOne({
          _id: connectionId,
          users: userId,
          status: "accepted",
        });

        if (connection) {
          socket.to(`connection:${connectionId}`).emit("user_typing", {
            connectionId,
            userId,
            userName: socket.user.name,
          });
        }
      } catch (error) {
        console.error("Error with typing indicator:", error);
      }
    });

    socket.on("typing_stop", async (data) => {
      const { connectionId } = data;

      try {
        const connection = await Connection.findOne({
          _id: connectionId,
          users: userId,
          status: "accepted",
        });

        if (connection) {
          socket.to(`connection:${connectionId}`).emit("user_stopped_typing", {
            connectionId,
            userId,
          });
        }
      } catch (error) {
        console.error("Error with typing indicator:", error);
      }
    });

    // Handle message read
    socket.on("mark_read", async (data) => {
      const { connectionId, messageIds } = data;

      try {
        await Message.updateMany(
          {
            _id: { $in: messageIds },
            connection: connectionId,
            recipient: userId,
          },
          { isRead: true, readAt: new Date() }
        );

        // Notify sender that messages were read
        socket.to(`connection:${connectionId}`).emit("messages_read", {
          connectionId,
          messageIds,
          readBy: userId,
        });
      } catch (error) {
        console.error("Error marking messages as read:", error);
      }
    });

    // Handle video call initiation
    socket.on("call_initiate", async (data) => {
      const { connectionId, type = "video" } = data;

      try {
        const connection = await Connection.findOne({
          _id: connectionId,
          users: userId,
          status: "accepted",
        });

        if (!connection) {
          return socket.emit("error", { message: "Connection not found" });
        }

        const recipientId = connection.users.find(
          (u) => u.toString() !== userId
        );
        const recipientSocketId = getSocketId(recipientId);

        if (recipientSocketId) {
          io.to(recipientSocketId).emit("call_incoming", {
            connectionId,
            callerId: userId,
            callerName: socket.user.name,
            callerPicture: socket.user.profilePicture,
            type,
          });
        } else {
          socket.emit("call_failed", { message: "User is offline" });
        }
      } catch (error) {
        socket.emit("error", { message: "Error initiating call" });
      }
    });

    // Handle call accepted
    socket.on("call_accept", async (data) => {
      const { connectionId, callerId } = data;

      const callerSocketId = getSocketId(callerId);
      if (callerSocketId) {
        io.to(callerSocketId).emit("call_accepted", {
          connectionId,
          acceptedBy: userId,
        });
      }
    });

    // Handle call rejected
    socket.on("call_reject", async (data) => {
      const { connectionId, callerId } = data;

      const callerSocketId = getSocketId(callerId);
      if (callerSocketId) {
        io.to(callerSocketId).emit("call_rejected", {
          connectionId,
          rejectedBy: userId,
        });
      }
    });

    // Handle call ended
    socket.on("call_end", async (data) => {
      const { connectionId } = data;

      socket.to(`connection:${connectionId}`).emit("call_ended", {
        connectionId,
        endedBy: userId,
      });
    });

    // Handle WebRTC signaling
    socket.on("webrtc_offer", (data) => {
      const { connectionId, offer } = data;
      socket.to(`connection:${connectionId}`).emit("webrtc_offer", {
        connectionId,
        offer,
        fromUserId: userId,
      });
    });

    socket.on("webrtc_answer", (data) => {
      const { connectionId, answer } = data;
      socket.to(`connection:${connectionId}`).emit("webrtc_answer", {
        connectionId,
        answer,
        fromUserId: userId,
      });
    });

    socket.on("webrtc_ice_candidate", (data) => {
      const { connectionId, candidate } = data;
      socket.to(`connection:${connectionId}`).emit("webrtc_ice_candidate", {
        connectionId,
        candidate,
        fromUserId: userId,
      });
    });

    // Handle disconnect
    socket.on("disconnect", async () => {
      console.log(`User disconnected: ${userId}`);

      // Remove from connected users
      connectedUsers.delete(socket.id);

      // Update user's offline status
      await User.findByIdAndUpdate(userId, {
        isOnline: false,
        lastSeen: new Date(),
      }).catch((err) => console.error("Error updating offline status:", err));

      // Broadcast offline status
      socket.broadcast.emit("user_offline", { userId });
    });

    // Handle errors
    socket.on("error", (error) => {
      console.error(`Socket error for user ${userId}:`, error);
    });
  });

  return io;
};

// Export utilities for use in other parts of the application
module.exports = {
  socketHandler,
  getSocketId,
  getOnlineUsers,
  emitToUser,
  connectedUsers,
};
