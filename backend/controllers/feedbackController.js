const Feedback = require("../models/Feedback");
const Session = require("../models/Session");
const User = require("../models/User");
const Notification = require("../models/Notification");
const { asyncHandler, ErrorResponse } = require("../middleware/errorHandler");
const { sendEmail } = require("../config/email");
const { emailTemplates } = require("../utils");

/**
 * @desc    Submit feedback after session
 * @route   POST /api/feedback
 * @access  Private
 */
exports.submitFeedback = asyncHandler(async (req, res, next) => {
  const {
    sessionId,
    ratings,
    writtenFeedback,
    tags,
    isPublic = true,
  } = req.body;

  // Get the session
  const session = await Session.findById(sessionId);
  if (!session) {
    return next(new ErrorResponse("Session not found", 404));
  }

  // Check if user was a participant
  const isParticipant = session.participants.some(
    (p) => p.toString() === req.user.id
  );
  if (!isParticipant) {
    return next(new ErrorResponse("You were not part of this session", 403));
  }

  // Check if session is completed
  if (session.status !== "completed") {
    return next(
      new ErrorResponse("Can only leave feedback for completed sessions", 400)
    );
  }

  // Get the other participant (reviewee)
  const revieweeId = session.participants.find(
    (p) => p.toString() !== req.user.id
  );

  // Check if feedback already exists
  const existingFeedback = await Feedback.feedbackExists(
    sessionId,
    req.user.id
  );
  if (existingFeedback) {
    return next(
      new ErrorResponse(
        "You have already submitted feedback for this session",
        400
      )
    );
  }

  // Validate ratings
  if (!ratings || !ratings.overall) {
    return next(new ErrorResponse("Overall rating is required", 400));
  }

  // Create feedback
  const feedback = await Feedback.create({
    session: sessionId,
    reviewer: req.user.id,
    reviewee: revieweeId,
    ratings: {
      overall: ratings.overall,
      teachingQuality: ratings.teachingQuality,
      communication: ratings.communication,
      reliability: ratings.reliability,
      friendliness: ratings.friendliness,
      wouldRecommend:
        ratings.wouldRecommend !== undefined ? ratings.wouldRecommend : true,
    },
    writtenFeedback: writtenFeedback || "",
    tags: tags || [],
    isPublic,
  });

  // Update session feedback status
  const participantIndex = session.participants.findIndex(
    (p) => p.toString() === req.user.id
  );
  if (participantIndex === 0) {
    session.feedbackSubmitted.user1 = true;
  } else {
    session.feedbackSubmitted.user2 = true;
  }
  await session.save();

  // Notify the reviewee
  await Notification.notifyFeedbackReceived(revieweeId, feedback._id);

  // Send email notification
  try {
    const reviewer = await User.findById(req.user.id);
    const reviewee = await User.findById(revieweeId);

    await sendEmail({
      to: reviewee.email,
      subject: "You received new feedback on MindMesh",
      html: emailTemplates.feedbackReceived(
        reviewee.name,
        reviewer.name,
        ratings.overall,
        `${process.env.FRONTEND_URL}/dashboard`
      ),
    });
  } catch (err) {
    console.error("Failed to send feedback notification email:", err);
  }

  await feedback.populate("reviewer", "name profilePicture");
  await feedback.populate("reviewee", "name profilePicture");

  res.status(201).json({
    success: true,
    data: feedback,
    message: "Feedback submitted successfully",
  });
});

/**
 * @desc    Get all feedback received by current user
 * @route   GET /api/feedback/received
 * @access  Private
 */
exports.getReceivedFeedback = asyncHandler(async (req, res, next) => {
  const { page = 1, limit = 20 } = req.query;
  const skip = (parseInt(page) - 1) * parseInt(limit);

  const [feedback, total] = await Promise.all([
    Feedback.find({ reviewee: req.user.id, isHidden: false })
      .populate("reviewer", "name profilePicture")
      .populate("session", "scheduledDateTime whatLearning whatTeaching")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit)),
    Feedback.countDocuments({ reviewee: req.user.id, isHidden: false }),
  ]);

  res.status(200).json({
    success: true,
    count: feedback.length,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / parseInt(limit)),
    },
    data: feedback,
  });
});

/**
 * @desc    Get all feedback given by current user
 * @route   GET /api/feedback/given
 * @access  Private
 */
exports.getGivenFeedback = asyncHandler(async (req, res, next) => {
  const { page = 1, limit = 20 } = req.query;
  const skip = (parseInt(page) - 1) * parseInt(limit);

  const [feedback, total] = await Promise.all([
    Feedback.find({ reviewer: req.user.id })
      .populate("reviewee", "name profilePicture")
      .populate("session", "scheduledDateTime whatLearning whatTeaching")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit)),
    Feedback.countDocuments({ reviewer: req.user.id }),
  ]);

  res.status(200).json({
    success: true,
    count: feedback.length,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / parseInt(limit)),
    },
    data: feedback,
  });
});

/**
 * @desc    Get feedback for specific session
 * @route   GET /api/feedback/session/:sessionId
 * @access  Private
 */
exports.getSessionFeedback = asyncHandler(async (req, res, next) => {
  const { sessionId } = req.params;

  // Verify session exists and user was a participant
  const session = await Session.findById(sessionId);
  if (!session) {
    return next(new ErrorResponse("Session not found", 404));
  }

  const isParticipant = session.participants.some(
    (p) => p.toString() === req.user.id
  );
  if (!isParticipant) {
    return next(new ErrorResponse("Not authorized to view this feedback", 403));
  }

  const feedback = await Feedback.find({ session: sessionId })
    .populate("reviewer", "name profilePicture")
    .populate("reviewee", "name profilePicture");

  // Check if current user has submitted feedback
  const userFeedback = feedback.find(
    (f) => f.reviewer._id.toString() === req.user.id
  );
  const partnerFeedback = feedback.find(
    (f) => f.reviewee._id.toString() === req.user.id
  );

  res.status(200).json({
    success: true,
    data: {
      userHasSubmitted: !!userFeedback,
      userFeedback,
      partnerFeedback:
        partnerFeedback && partnerFeedback.isPublic ? partnerFeedback : null,
    },
  });
});

/**
 * @desc    Get public feedback for a user
 * @route   GET /api/users/:id/feedback
 * @access  Public
 */
exports.getUserPublicFeedback = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  const { page = 1, limit = 10 } = req.query;
  const skip = (parseInt(page) - 1) * parseInt(limit);

  // Check user exists
  const user = await User.findById(id);
  if (!user) {
    return next(new ErrorResponse("User not found", 404));
  }

  const [feedback, total, stats] = await Promise.all([
    Feedback.find({ reviewee: id, isPublic: true, isHidden: false })
      .populate("reviewer", "name profilePicture")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit)),
    Feedback.countDocuments({ reviewee: id, isPublic: true, isHidden: false }),
    Feedback.getUserStats(id),
  ]);

  res.status(200).json({
    success: true,
    count: feedback.length,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / parseInt(limit)),
    },
    stats,
    data: feedback,
  });
});

/**
 * @desc    Get feedback stats for current user
 * @route   GET /api/feedback/stats
 * @access  Private
 */
exports.getFeedbackStats = asyncHandler(async (req, res, next) => {
  const stats = await Feedback.getUserStats(req.user.id);

  // Get tag breakdown
  const tagBreakdown = await Feedback.aggregate([
    { $match: { reviewee: req.user._id, isHidden: false } },
    { $unwind: "$tags" },
    { $group: { _id: "$tags", count: { $sum: 1 } } },
    { $sort: { count: -1 } },
  ]);

  res.status(200).json({
    success: true,
    data: {
      ...stats,
      topTags: tagBreakdown.slice(0, 5),
    },
  });
});

/**
 * @desc    Respond to feedback
 * @route   PUT /api/feedback/:id/respond
 * @access  Private
 */
exports.respondToFeedback = asyncHandler(async (req, res, next) => {
  const { content } = req.body;

  const feedback = await Feedback.findById(req.params.id);

  if (!feedback) {
    return next(new ErrorResponse("Feedback not found", 404));
  }

  // Only reviewee can respond
  if (feedback.reviewee.toString() !== req.user.id) {
    return next(
      new ErrorResponse("Not authorized to respond to this feedback", 403)
    );
  }

  if (feedback.response && feedback.response.content) {
    return next(
      new ErrorResponse("You have already responded to this feedback", 400)
    );
  }

  feedback.response = {
    content,
    respondedAt: new Date(),
  };
  await feedback.save();

  await feedback.populate("reviewer", "name profilePicture");
  await feedback.populate("reviewee", "name profilePicture");

  res.status(200).json({
    success: true,
    data: feedback,
    message: "Response added successfully",
  });
});

/**
 * @desc    Check if user can leave feedback for a session
 * @route   GET /api/feedback/can-submit/:sessionId
 * @access  Private
 */
exports.canSubmitFeedback = asyncHandler(async (req, res, next) => {
  const { sessionId } = req.params;

  const session = await Session.findById(sessionId);
  if (!session) {
    return res.status(200).json({
      success: true,
      data: { canSubmit: false, reason: "Session not found" },
    });
  }

  const isParticipant = session.participants.some(
    (p) => p.toString() === req.user.id
  );
  if (!isParticipant) {
    return res.status(200).json({
      success: true,
      data: { canSubmit: false, reason: "Not a participant" },
    });
  }

  if (session.status !== "completed") {
    return res.status(200).json({
      success: true,
      data: { canSubmit: false, reason: "Session not completed" },
    });
  }

  const existingFeedback = await Feedback.feedbackExists(
    sessionId,
    req.user.id
  );
  if (existingFeedback) {
    return res.status(200).json({
      success: true,
      data: { canSubmit: false, reason: "Already submitted feedback" },
    });
  }

  res.status(200).json({
    success: true,
    data: { canSubmit: true },
  });
});
