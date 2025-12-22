const Session = require("../models/Session");
const Connection = require("../models/Connection");
const User = require("../models/User");
const Notification = require("../models/Notification");
const { asyncHandler, ErrorResponse } = require("../middleware/errorHandler");
const { sendEmail } = require("../config/email");
const { emailTemplates } = require("../utils");
const { formatDate, formatDuration } = require("../utils/helpers");

/**
 * @desc    Create/schedule a new session
 * @route   POST /api/sessions
 * @access  Private
 */
exports.createSession = asyncHandler(async (req, res, next) => {
  const {
    connectionId,
    scheduledDateTime,
    duration,
    title,
    description,
    agenda,
    whatLearning,
    whatTeaching,
    videoCallLink,
    videoCallProvider,
  } = req.body;

  // Validate connection exists and user is part of it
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
        "Not authorized to create session for this connection",
        403
      )
    );
  }

  if (connection.status !== "accepted") {
    return next(
      new ErrorResponse(
        "Can only schedule sessions with accepted connections",
        400
      )
    );
  }

  // Validate scheduled time is in the future
  const sessionDate = new Date(scheduledDateTime);
  if (sessionDate <= new Date()) {
    return next(
      new ErrorResponse("Session must be scheduled in the future", 400)
    );
  }

  // Get the other participant
  const otherUserId = connection.users.find(
    (u) => u.toString() !== req.user.id
  );

  // Create session
  const session = await Session.create({
    connection: connectionId,
    participants: [req.user.id, otherUserId],
    scheduledDateTime: sessionDate,
    duration: duration || 60,
    title: title || "Learning Session",
    description,
    agenda,
    whatLearning: whatLearning || {},
    whatTeaching: whatTeaching || {},
    videoCallLink,
    videoCallProvider: videoCallProvider || "none",
    createdBy: req.user.id,
  });

  // Update connection last activity
  connection.lastActivity = new Date();
  await connection.save();

  // Notify the other participant
  await Notification.notifySessionScheduled(
    otherUserId,
    req.user.id,
    session._id,
    sessionDate
  );

  // Send email notification
  try {
    const scheduler = await User.findById(req.user.id);
    const recipient = await User.findById(otherUserId);

    await sendEmail({
      to: recipient.email,
      subject: `Session scheduled with ${scheduler.name}`,
      html: emailTemplates.sessionScheduled(
        recipient.name,
        scheduler.name,
        formatDate(sessionDate, recipient.timezone),
        sessionDate.toLocaleTimeString(),
        duration || 60,
        whatLearning?.skill || whatTeaching?.skill,
        `${process.env.FRONTEND_URL}/session/${session._id}`
      ),
    });
  } catch (err) {
    console.error("Failed to send session scheduled email:", err);
  }

  await session.populate("participants", "name email profilePicture");

  // Emit socket event for real-time updates
  const io = req.app.get("io");
  if (io) {
    // Emit to the connection room so both participants get the update
    io.to(`connection:${connectionId}`).emit("session_created", {
      session: session,
    });
    // Also emit to the other user's personal room
    io.to(`user:${otherUserId}`).emit("session_created", {
      session: session,
    });
  }

  res.status(201).json({
    success: true,
    data: session,
    message: "Session scheduled successfully",
  });
});

/**
 * @desc    Get all sessions for current user
 * @route   GET /api/sessions
 * @access  Private
 */
exports.getSessions = asyncHandler(async (req, res, next) => {
  const { status, page = 1, limit = 20 } = req.query;
  const skip = (parseInt(page) - 1) * parseInt(limit);

  const query = { participants: req.user.id };
  if (status) {
    query.status = status;
  }

  const [sessions, total] = await Promise.all([
    Session.find(query)
      .populate("participants", "name email profilePicture")
      .populate("connection", "matchScore skillsExchanged")
      .sort({ scheduledDateTime: -1 })
      .skip(skip)
      .limit(parseInt(limit)),
    Session.countDocuments(query),
  ]);

  res.status(200).json({
    success: true,
    count: sessions.length,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / parseInt(limit)),
    },
    data: sessions,
  });
});

/**
 * @desc    Get single session
 * @route   GET /api/sessions/:id
 * @access  Private
 */
exports.getSession = asyncHandler(async (req, res, next) => {
  const session = await Session.findById(req.params.id)
    .populate(
      "participants",
      "name email profilePicture bio skillsToTeach skillsToLearn timezone"
    )
    .populate("connection", "matchScore matchBasis skillsExchanged")
    .populate("createdBy", "name")
    .populate("cancelledBy", "name");

  if (!session) {
    return next(new ErrorResponse("Session not found", 404));
  }

  // Check if user is a participant
  const isParticipant = session.participants.some(
    (p) => p._id.toString() === req.user.id
  );
  if (!isParticipant) {
    return next(new ErrorResponse("Not authorized to view this session", 403));
  }

  res.status(200).json({
    success: true,
    data: session,
  });
});

/**
 * @desc    Update session
 * @route   PUT /api/sessions/:id
 * @access  Private
 */
exports.updateSession = asyncHandler(async (req, res, next) => {
  let session = await Session.findById(req.params.id);

  if (!session) {
    return next(new ErrorResponse("Session not found", 404));
  }

  // Check if user is a participant
  const isParticipant = session.participants.some(
    (p) => p.toString() === req.user.id
  );
  if (!isParticipant) {
    return next(
      new ErrorResponse("Not authorized to update this session", 403)
    );
  }

  // Allow status updates for starting sessions even if scheduled
  const isStatusUpdate = req.body.status && Object.keys(req.body).length <= 2;
  if (!session.canBeModified() && !isStatusUpdate) {
    return next(new ErrorResponse("This session cannot be modified", 400));
  }

  const allowedUpdates = [
    "scheduledDateTime",
    "duration",
    "title",
    "description",
    "agenda",
    "whatLearning",
    "whatTeaching",
    "videoCallLink",
    "videoCallProvider",
    "status",
  ];

  const updateData = {};
  allowedUpdates.forEach((field) => {
    if (req.body[field] !== undefined) {
      updateData[field] = req.body[field];
    }
  });

  // Validate new scheduled time if being updated
  if (updateData.scheduledDateTime) {
    const newDate = new Date(updateData.scheduledDateTime);
    if (newDate <= new Date()) {
      return next(
        new ErrorResponse("Session must be scheduled in the future", 400)
      );
    }
  }

  session = await Session.findByIdAndUpdate(req.params.id, updateData, {
    new: true,
    runValidators: true,
  }).populate("participants", "name email profilePicture");

  // Notify the other participant about the update
  const otherParticipant = session.participants.find(
    (p) => p._id.toString() !== req.user.id
  );

  await Notification.createNotification({
    userId: otherParticipant._id,
    type: "session_confirmed",
    title: "Session Updated",
    message: `Your session has been updated`,
    relatedEntityId: session._id,
    relatedEntityModel: "Session",
    actionUrl: `/session/${session._id}`,
  });

  // Emit socket event for real-time updates
  const io = req.app.get("io");
  if (io) {
    const connectionId = session.connection?._id || session.connection;
    // Emit to the connection room so both participants get the update
    io.to(`connection:${connectionId}`).emit("session_updated", {
      session: session,
    });
    // Also emit to the other participant's personal room
    io.to(`user:${otherParticipant._id}`).emit("session_updated", {
      session: session,
    });
  }

  res.status(200).json({
    success: true,
    data: session,
    message: "Session updated successfully",
  });
});

/**
 * @desc    Cancel session
 * @route   PUT /api/sessions/:id/cancel
 * @access  Private
 */
exports.cancelSession = asyncHandler(async (req, res, next) => {
  const { reason } = req.body;

  let session = await Session.findById(req.params.id);

  if (!session) {
    return next(new ErrorResponse("Session not found", 404));
  }

  // Check if user is a participant
  const isParticipant = session.participants.some(
    (p) => p.toString() === req.user.id
  );
  if (!isParticipant) {
    return next(
      new ErrorResponse("Not authorized to cancel this session", 403)
    );
  }

  if (!session.canBeCancelled()) {
    return next(new ErrorResponse("This session cannot be cancelled", 400));
  }

  session.status = "cancelled";
  session.cancellationReason = reason || "";
  session.cancelledBy = req.user.id;
  session.cancelledAt = new Date();
  await session.save();

  await session.populate("participants", "name email profilePicture timezone");

  // Notify the other participant
  const otherParticipant = session.participants.find(
    (p) => p._id.toString() !== req.user.id
  );
  const canceller = await User.findById(req.user.id);

  await Notification.createNotification({
    userId: otherParticipant._id,
    type: "session_cancelled",
    title: "Session Cancelled",
    message: `${canceller.name} has cancelled your scheduled session`,
    relatedEntityId: session._id,
    relatedEntityModel: "Session",
  });

  // Send email
  try {
    await sendEmail({
      to: otherParticipant.email,
      subject: "Session Cancelled",
      html: emailTemplates.sessionCancelled(
        otherParticipant.name,
        canceller.name,
        formatDate(session.scheduledDateTime, otherParticipant.timezone),
        reason
      ),
    });
  } catch (err) {
    console.error("Failed to send cancellation email:", err);
  }

  res.status(200).json({
    success: true,
    data: session,
    message: "Session cancelled successfully",
  });
});

/**
 * @desc    Mark session as completed
 * @route   PUT /api/sessions/:id/complete
 * @access  Private
 */
exports.completeSession = asyncHandler(async (req, res, next) => {
  const { sessionNotes, actualDuration } = req.body;

  let session = await Session.findById(req.params.id);

  if (!session) {
    return next(new ErrorResponse("Session not found", 404));
  }

  // Check if user is a participant
  const isParticipant = session.participants.some(
    (p) => p.toString() === req.user.id
  );
  if (!isParticipant) {
    return next(
      new ErrorResponse("Not authorized to complete this session", 403)
    );
  }

  if (session.status === "completed") {
    return next(new ErrorResponse("Session is already completed", 400));
  }

  if (session.status === "cancelled") {
    return next(new ErrorResponse("Cannot complete a cancelled session", 400));
  }

  session.status = "completed";
  session.completedAt = new Date();
  session.sessionNotes = sessionNotes || "";
  session.actualDuration = actualDuration || session.duration;
  await session.save();

  // Update both participants' session counts
  await User.updateMany(
    { _id: { $in: session.participants } },
    { $inc: { sessionsCompleted: 1 } }
  );

  // Create feedback reminder notifications
  for (const participantId of session.participants) {
    await Notification.createNotification({
      userId: participantId,
      type: "feedback_reminder",
      title: "Leave Feedback",
      message:
        "Your session is complete! Please leave feedback for your partner.",
      relatedEntityId: session._id,
      relatedEntityModel: "Session",
      actionUrl: `/feedback/${session._id}`,
    });
  }

  await session.populate("participants", "name email profilePicture");

  res.status(200).json({
    success: true,
    data: session,
    message: "Session marked as completed",
  });
});

/**
 * @desc    Get upcoming sessions
 * @route   GET /api/sessions/upcoming
 * @access  Private
 */
exports.getUpcomingSessions = asyncHandler(async (req, res, next) => {
  const sessions = await Session.getUpcomingSessions(req.user.id);

  res.status(200).json({
    success: true,
    count: sessions.length,
    data: sessions,
  });
});

/**
 * @desc    Get past sessions (history)
 * @route   GET /api/sessions/history
 * @access  Private
 */
exports.getSessionHistory = asyncHandler(async (req, res, next) => {
  const { page = 1, limit = 20 } = req.query;
  const skip = (parseInt(page) - 1) * parseInt(limit);

  const query = {
    participants: req.user.id,
    $or: [
      { status: "completed" },
      { status: "cancelled" },
      { status: "no-show" },
    ],
  };

  const [sessions, total] = await Promise.all([
    Session.find(query)
      .populate("participants", "name email profilePicture")
      .populate("connection", "matchScore")
      .sort({ scheduledDateTime: -1 })
      .skip(skip)
      .limit(parseInt(limit)),
    Session.countDocuments(query),
  ]);

  res.status(200).json({
    success: true,
    count: sessions.length,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / parseInt(limit)),
    },
    data: sessions,
  });
});

/**
 * @desc    Start session (mark as in-progress)
 * @route   PUT /api/sessions/:id/start
 * @access  Private
 */
exports.startSession = asyncHandler(async (req, res, next) => {
  let session = await Session.findById(req.params.id);

  if (!session) {
    return next(new ErrorResponse("Session not found", 404));
  }

  // Check if user is a participant
  const isParticipant = session.participants.some(
    (p) => p.toString() === req.user.id
  );
  if (!isParticipant) {
    return next(new ErrorResponse("Not authorized to start this session", 403));
  }

  if (session.status !== "scheduled") {
    return next(new ErrorResponse("Session cannot be started", 400));
  }

  session.status = "in-progress";
  await session.save();

  await session.populate("participants", "name email profilePicture");

  res.status(200).json({
    success: true,
    data: session,
    message: "Session started",
  });
});

/**
 * @desc    Get completed sessions where user hasn't given feedback
 * @route   GET /api/sessions/needs-feedback
 * @access  Private
 */
exports.getCompletedSessionsNeedingFeedback = asyncHandler(
  async (req, res, next) => {
    const Feedback = require("../models/Feedback");

    // Get all completed sessions for this user
    const completedSessions = await Session.find({
      participants: req.user.id,
      status: "completed",
    })
      .populate("participants", "name email profilePicture")
      .populate("connection", "matchScore")
      .sort({ completedAt: -1, updatedAt: -1 });

    // For each session, check if user has already given feedback
    const sessionsWithFeedbackStatus = await Promise.all(
      completedSessions.map(async (session) => {
        const existingFeedback = await Feedback.findOne({
          session: session._id,
          reviewer: req.user.id,
        });

        return {
          ...session.toObject(),
          userHasGivenFeedback: !!existingFeedback,
        };
      })
    );

    res.status(200).json({
      success: true,
      count: sessionsWithFeedbackStatus.length,
      data: sessionsWithFeedbackStatus,
    });
  }
);
