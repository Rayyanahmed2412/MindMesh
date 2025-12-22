const Connection = require("../models/Connection");
const User = require("../models/User");
const Notification = require("../models/Notification");
const { asyncHandler, ErrorResponse } = require("../middleware/errorHandler");
const { sendEmail } = require("../config/email");
const { emailTemplates } = require("../utils");
const { calculateCompatibility } = require("../utils/matchingAlgorithm");

/**
 * @desc    Send connection request
 * @route   POST /api/connections/request
 * @access  Private
 */
exports.sendConnectionRequest = asyncHandler(async (req, res, next) => {
  const { userId, message } = req.body;

  if (!userId) {
    return next(new ErrorResponse("Please provide a user ID", 400));
  }

  if (userId === req.user.id) {
    return next(new ErrorResponse("You cannot connect with yourself", 400));
  }

  // Check if target user exists
  const targetUser = await User.findById(userId);
  if (!targetUser) {
    return next(new ErrorResponse("User not found", 404));
  }

  if (!targetUser.isActive) {
    return next(new ErrorResponse("User account is not active", 400));
  }

  // Check if blocked
  const currentUser = await User.findById(req.user.id);
  if (currentUser.blockedUsers.includes(userId)) {
    return next(new ErrorResponse("You have blocked this user", 400));
  }
  if (targetUser.blockedUsers.includes(req.user.id)) {
    return next(
      new ErrorResponse("Cannot send connection request to this user", 400)
    );
  }

  // Check if connection already exists
  const existingConnection = await Connection.connectionExists(
    req.user.id,
    userId
  );
  if (existingConnection) {
    if (existingConnection.status === "pending") {
      return next(new ErrorResponse("Connection request already pending", 400));
    }
    if (existingConnection.status === "accepted") {
      return next(
        new ErrorResponse("You are already connected with this user", 400)
      );
    }
    if (existingConnection.status === "blocked") {
      return next(new ErrorResponse("Cannot connect with this user", 400));
    }
  }

  // Calculate compatibility score
  const compatibility = await calculateCompatibility(req.user.id, userId);

  // Create connection
  const connection = await Connection.create({
    users: [req.user.id, userId],
    status: "pending",
    matchScore: compatibility.matchScore,
    matchBasis: compatibility.matchBasis,
    matchDetails: compatibility.matchDetails,
    initiatedBy: req.user.id,
    requestMessage: message || "",
    skillsExchanged: {
      userOneTeaches: compatibility.matchedSkills.userATeaches[0] || "",
      userOneLearns: compatibility.matchedSkills.userALearns[0] || "",
      userTwoTeaches: compatibility.matchedSkills.userALearns[0] || "",
      userTwoLearns: compatibility.matchedSkills.userATeaches[0] || "",
    },
  });

  // Create notification for recipient
  await Notification.notifyConnectionRequest(
    userId,
    req.user.id,
    connection._id
  );

  // Send email notification
  try {
    const senderSkills = currentUser.skillsToTeach.map((s) => s.skill);
    await sendEmail({
      to: targetUser.email,
      subject: `${currentUser.name} wants to connect on MindMesh`,
      html: emailTemplates.connectionRequest(
        targetUser.name,
        currentUser.name,
        senderSkills,
        message,
        `${process.env.FRONTEND_URL}/matches`
      ),
    });
  } catch (err) {
    console.error("Failed to send connection request email:", err);
  }

  res.status(201).json({
    success: true,
    data: connection,
    message: "Connection request sent successfully",
  });
});

/**
 * @desc    Get all connections for current user
 * @route   GET /api/connections
 * @access  Private
 */
exports.getConnections = asyncHandler(async (req, res, next) => {
  const { status, page = 1, limit = 20 } = req.query;
  const skip = (parseInt(page) - 1) * parseInt(limit);

  const query = { users: req.user.id };
  if (status) {
    query.status = status;
  }

  const [connections, total] = await Promise.all([
    Connection.find(query)
      .populate(
        "users",
        "name email profilePicture skillsToTeach skillsToLearn averageRating"
      )
      .populate("initiatedBy", "name")
      .sort({ lastActivity: -1 })
      .skip(skip)
      .limit(parseInt(limit)),
    Connection.countDocuments(query),
  ]);

  // Transform to include the other user more clearly
  const transformedConnections = connections.map((conn) => {
    const otherUser = conn.users.find((u) => u._id.toString() !== req.user.id);
    return {
      _id: conn._id,
      otherUser,
      status: conn.status,
      matchScore: conn.matchScore,
      matchBasis: conn.matchBasis,
      initiatedBy: conn.initiatedBy,
      requestMessage: conn.requestMessage,
      skillsExchanged: conn.skillsExchanged,
      createdAt: conn.createdAt,
      acceptedAt: conn.acceptedAt,
      lastActivity: conn.lastActivity,
    };
  });

  res.status(200).json({
    success: true,
    count: transformedConnections.length,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / parseInt(limit)),
    },
    data: transformedConnections,
  });
});

/**
 * @desc    Get pending connection requests received
 * @route   GET /api/connections/pending
 * @access  Private
 */
exports.getPendingRequests = asyncHandler(async (req, res, next) => {
  const pendingRequests = await Connection.getPendingRequests(req.user.id);

  const transformedRequests = pendingRequests.map((conn) => {
    const otherUser = conn.users.find((u) => u._id.toString() !== req.user.id);
    return {
      _id: conn._id,
      from: otherUser,
      matchScore: conn.matchScore,
      matchBasis: conn.matchBasis,
      requestMessage: conn.requestMessage,
      skillsExchanged: conn.skillsExchanged,
      createdAt: conn.createdAt,
    };
  });

  res.status(200).json({
    success: true,
    count: transformedRequests.length,
    data: transformedRequests,
  });
});

/**
 * @desc    Get sent connection requests
 * @route   GET /api/connections/sent
 * @access  Private
 */
exports.getSentRequests = asyncHandler(async (req, res, next) => {
  const sentRequests = await Connection.getSentRequests(req.user.id);

  const transformedRequests = sentRequests.map((conn) => {
    const otherUser = conn.users.find((u) => u._id.toString() !== req.user.id);
    return {
      _id: conn._id,
      to: otherUser,
      status: conn.status,
      matchScore: conn.matchScore,
      requestMessage: conn.requestMessage,
      createdAt: conn.createdAt,
    };
  });

  res.status(200).json({
    success: true,
    count: transformedRequests.length,
    data: transformedRequests,
  });
});

/**
 * @desc    Get single connection
 * @route   GET /api/connections/:id
 * @access  Private
 */
exports.getConnection = asyncHandler(async (req, res, next) => {
  const connection = await Connection.findById(req.params.id)
    .populate(
      "users",
      "name email profilePicture bio skillsToTeach skillsToLearn averageRating timezone languages preferredSessionLength"
    )
    .populate("initiatedBy", "name");

  if (!connection) {
    return next(new ErrorResponse("Connection not found", 404));
  }

  // Check if user is part of this connection
  const isParticipant = connection.users.some(
    (u) => u._id.toString() === req.user.id
  );
  if (!isParticipant) {
    return next(
      new ErrorResponse("Not authorized to view this connection", 403)
    );
  }

  const otherUser = connection.users.find(
    (u) => u._id.toString() !== req.user.id
  );

  res.status(200).json({
    success: true,
    data: {
      _id: connection._id,
      otherUser,
      status: connection.status,
      matchScore: connection.matchScore,
      matchBasis: connection.matchBasis,
      matchDetails: connection.matchDetails,
      skillsExchanged: connection.skillsExchanged,
      initiatedBy: connection.initiatedBy,
      requestMessage: connection.requestMessage,
      createdAt: connection.createdAt,
      acceptedAt: connection.acceptedAt,
      lastActivity: connection.lastActivity,
    },
  });
});

/**
 * @desc    Accept connection request
 * @route   PUT /api/connections/:id/accept
 * @access  Private
 */
exports.acceptConnection = asyncHandler(async (req, res, next) => {
  const connection = await Connection.findById(req.params.id);

  if (!connection) {
    return next(new ErrorResponse("Connection not found", 404));
  }

  // Check if user is part of this connection and didn't initiate it
  const isRecipient =
    connection.users.includes(req.user.id) &&
    connection.initiatedBy.toString() !== req.user.id;

  if (!isRecipient) {
    return next(
      new ErrorResponse("Not authorized to accept this connection", 403)
    );
  }

  if (connection.status !== "pending") {
    return next(
      new ErrorResponse("This connection request is no longer pending", 400)
    );
  }

  // Accept the connection
  connection.status = "accepted";
  connection.acceptedAt = new Date();
  connection.lastActivity = new Date();
  await connection.save();

  // Update both users' connections arrays
  const initiatorId = connection.initiatedBy;
  await User.findByIdAndUpdate(req.user.id, {
    $addToSet: { connections: initiatorId },
  });
  await User.findByIdAndUpdate(initiatorId, {
    $addToSet: { connections: req.user.id },
  });

  // Create notification for the initiator
  await Notification.notifyConnectionAccepted(
    initiatorId,
    req.user.id,
    connection._id
  );

  // Send email notification
  try {
    const initiator = await User.findById(initiatorId);
    const accepter = await User.findById(req.user.id);

    await sendEmail({
      to: initiator.email,
      subject: `${accepter.name} accepted your connection request!`,
      html: emailTemplates.connectionAccepted(
        initiator.name,
        accepter.name,
        `${process.env.FRONTEND_URL}/session/${connection._id}`
      ),
    });
  } catch (err) {
    console.error("Failed to send connection accepted email:", err);
  }

  res.status(200).json({
    success: true,
    data: connection,
    message: "Connection accepted successfully",
  });
});

/**
 * @desc    Reject connection request
 * @route   PUT /api/connections/:id/reject
 * @access  Private
 */
exports.rejectConnection = asyncHandler(async (req, res, next) => {
  const connection = await Connection.findById(req.params.id);

  if (!connection) {
    return next(new ErrorResponse("Connection not found", 404));
  }

  // Check if user is part of this connection and didn't initiate it
  const isRecipient =
    connection.users.includes(req.user.id) &&
    connection.initiatedBy.toString() !== req.user.id;

  if (!isRecipient) {
    return next(
      new ErrorResponse("Not authorized to reject this connection", 403)
    );
  }

  if (connection.status !== "pending") {
    return next(
      new ErrorResponse("This connection request is no longer pending", 400)
    );
  }

  // Reject the connection
  connection.status = "rejected";
  connection.rejectedAt = new Date();
  await connection.save();

  res.status(200).json({
    success: true,
    data: {},
    message: "Connection request rejected",
  });
});

/**
 * @desc    Remove/delete connection
 * @route   DELETE /api/connections/:id
 * @access  Private
 */
exports.removeConnection = asyncHandler(async (req, res, next) => {
  const connection = await Connection.findById(req.params.id);

  if (!connection) {
    return next(new ErrorResponse("Connection not found", 404));
  }

  // Check if user is part of this connection
  const isParticipant = connection.users.some(
    (u) => u.toString() === req.user.id
  );
  if (!isParticipant) {
    return next(
      new ErrorResponse("Not authorized to remove this connection", 403)
    );
  }

  const otherUserId = connection.users.find(
    (u) => u.toString() !== req.user.id
  );

  // Remove from both users' connections arrays
  await User.findByIdAndUpdate(req.user.id, {
    $pull: { connections: otherUserId },
  });
  await User.findByIdAndUpdate(otherUserId, {
    $pull: { connections: req.user.id },
  });

  // Delete the connection
  await connection.deleteOne();

  res.status(200).json({
    success: true,
    data: {},
    message: "Connection removed successfully",
  });
});

/**
 * @desc    Cancel sent connection request
 * @route   DELETE /api/connections/:id/cancel
 * @access  Private
 */
exports.cancelConnectionRequest = asyncHandler(async (req, res, next) => {
  const connection = await Connection.findById(req.params.id);

  if (!connection) {
    return next(new ErrorResponse("Connection not found", 404));
  }

  // Check if user initiated this connection
  if (connection.initiatedBy.toString() !== req.user.id) {
    return next(
      new ErrorResponse("Not authorized to cancel this request", 403)
    );
  }

  if (connection.status !== "pending") {
    return next(new ErrorResponse("Can only cancel pending requests", 400));
  }

  await connection.deleteOne();

  res.status(200).json({
    success: true,
    data: {},
    message: "Connection request cancelled",
  });
});
