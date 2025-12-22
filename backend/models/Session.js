const mongoose = require("mongoose");

const SessionSchema = new mongoose.Schema(
  {
    // Related connection
    connection: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Connection",
      required: true,
    },

    // Participants (redundant but useful for queries)
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
    ],

    // Session scheduling
    scheduledDateTime: {
      type: Date,
      required: [true, "Please provide a scheduled date and time"],
    },
    duration: {
      type: Number,
      required: true,
      enum: [30, 45, 60, 90, 120],
      default: 60,
    },
    endDateTime: {
      type: Date,
    },

    // Session status
    status: {
      type: String,
      enum: ["scheduled", "in-progress", "completed", "cancelled", "no-show"],
      default: "scheduled",
    },

    // What's being learned/taught in this session
    whatLearning: {
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
      skill: String,
    },
    whatTeaching: {
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
      skill: String,
    },

    // Session details
    title: {
      type: String,
      maxlength: 100,
    },
    description: {
      type: String,
      maxlength: 500,
    },
    agenda: {
      type: String,
      maxlength: 1000,
    },

    // Video call information
    videoCallLink: {
      type: String,
    },
    videoCallProvider: {
      type: String,
      enum: ["zoom", "google-meet", "teams", "custom", "none"],
      default: "none",
    },

    // Cancellation information
    cancellationReason: {
      type: String,
      maxlength: 300,
    },
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    cancelledAt: Date,

    // Completion information
    completedAt: Date,
    actualDuration: Number, // in minutes

    // Notes from the session
    sessionNotes: {
      type: String,
      maxlength: 2000,
    },

    // Feedback status
    feedbackSubmitted: {
      user1: { type: Boolean, default: false },
      user2: { type: Boolean, default: false },
    },

    // Reminder settings
    remindersSent: {
      dayBefore: { type: Boolean, default: false },
      hourBefore: { type: Boolean, default: false },
    },

    // Created by (who scheduled the session)
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes
SessionSchema.index({ connection: 1 });
SessionSchema.index({ participants: 1 });
SessionSchema.index({ scheduledDateTime: 1 });
SessionSchema.index({ status: 1 });
SessionSchema.index({ createdAt: -1 });

// Calculate end time before saving
SessionSchema.pre("save", function (next) {
  if (this.scheduledDateTime && this.duration) {
    this.endDateTime = new Date(
      this.scheduledDateTime.getTime() + this.duration * 60000
    );
  }
  next();
});

// Validate participants
SessionSchema.pre("save", function (next) {
  if (this.participants.length !== 2) {
    next(new Error("A session must have exactly 2 participants"));
  }
  next();
});

// Static method to get upcoming sessions for a user
SessionSchema.statics.getUpcomingSessions = async function (userId) {
  return this.find({
    participants: userId,
    scheduledDateTime: { $gte: new Date() },
    status: { $in: ["scheduled", "in-progress"] },
  })
    .populate("participants", "name email profilePicture")
    .populate("connection")
    .sort({ scheduledDateTime: 1 });
};

// Static method to get past sessions for a user
SessionSchema.statics.getPastSessions = async function (userId) {
  return this.find({
    participants: userId,
    $or: [
      { status: "completed" },
      { status: "cancelled" },
      { status: "no-show" },
      { scheduledDateTime: { $lt: new Date() } },
    ],
  })
    .populate("participants", "name email profilePicture")
    .populate("connection")
    .sort({ scheduledDateTime: -1 });
};

// Static method to get sessions needing reminders
SessionSchema.statics.getSessionsNeedingReminders = async function () {
  const now = new Date();
  const dayFromNow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const hourFromNow = new Date(now.getTime() + 60 * 60 * 1000);

  return this.find({
    status: "scheduled",
    $or: [
      {
        scheduledDateTime: { $lte: dayFromNow, $gt: hourFromNow },
        "remindersSent.dayBefore": false,
      },
      {
        scheduledDateTime: { $lte: hourFromNow, $gt: now },
        "remindersSent.hourBefore": false,
      },
    ],
  }).populate("participants", "name email");
};

// Check if session can be modified
SessionSchema.methods.canBeModified = function () {
  return ["scheduled"].includes(this.status);
};

// Check if session can be cancelled
SessionSchema.methods.canBeCancelled = function () {
  return ["scheduled", "in-progress"].includes(this.status);
};

// Get the other participant
SessionSchema.methods.getOtherParticipant = function (userId) {
  return this.participants.find((p) => p._id.toString() !== userId.toString());
};

module.exports = mongoose.model("Session", SessionSchema);
