const mongoose = require("mongoose");

const ConnectionSchema = new mongoose.Schema(
  {
    // The two users in this connection
    users: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
    ],

    // Connection status
    status: {
      type: String,
      enum: ["pending", "accepted", "rejected", "blocked"],
      default: "pending",
    },

    // Matching information
    matchScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    matchBasis: {
      type: String,
      maxlength: 500,
    },
    matchDetails: {
      skillAlignment: { type: Number, default: 0 },
      timezoneCompatibility: { type: Number, default: 0 },
      availabilityOverlap: { type: Number, default: 0 },
      languageCommonality: { type: Number, default: 0 },
      experienceCompatibility: { type: Number, default: 0 },
      ratingScore: { type: Number, default: 0 },
    },

    // Who initiated the connection
    initiatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Connection message (optional message when sending request)
    requestMessage: {
      type: String,
      maxlength: 300,
    },

    // Skills being exchanged
    skillsExchanged: {
      userOneTeaches: { type: String },
      userOneLearns: { type: String },
      userTwoTeaches: { type: String },
      userTwoLearns: { type: String },
    },

    // Timestamps
    acceptedAt: Date,
    rejectedAt: Date,
    blockedAt: Date,

    // Last activity in this connection (for sorting)
    lastActivity: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes
ConnectionSchema.index({ users: 1 });
ConnectionSchema.index({ status: 1 });
ConnectionSchema.index({ initiatedBy: 1 });
ConnectionSchema.index({ createdAt: -1 });

// Validate that there are exactly 2 users
ConnectionSchema.pre("save", function (next) {
  if (this.users.length !== 2) {
    next(new Error("A connection must have exactly 2 users"));
  }
  // Ensure users are different
  if (this.users[0].toString() === this.users[1].toString()) {
    next(new Error("Cannot create a connection with the same user"));
  }
  next();
});

// Static method to check if connection exists between two users
ConnectionSchema.statics.connectionExists = async function (userId1, userId2) {
  const connection = await this.findOne({
    users: { $all: [userId1, userId2] },
    status: { $ne: "rejected" },
  });
  return connection;
};

// Static method to get all connections for a user
ConnectionSchema.statics.getUserConnections = async function (
  userId,
  status = null
) {
  const query = { users: userId };
  if (status) {
    query.status = status;
  }
  return this.find(query)
    .populate("users", "name email profilePicture skillsToTeach skillsToLearn")
    .sort({ lastActivity: -1 });
};

// Static method to get pending requests received by a user
ConnectionSchema.statics.getPendingRequests = async function (userId) {
  return this.find({
    users: userId,
    initiatedBy: { $ne: userId },
    status: "pending",
  })
    .populate("users", "name email profilePicture skillsToTeach skillsToLearn")
    .populate("initiatedBy", "name email profilePicture")
    .sort({ createdAt: -1 });
};

// Static method to get sent requests by a user
ConnectionSchema.statics.getSentRequests = async function (userId) {
  return this.find({
    initiatedBy: userId,
    status: "pending",
  })
    .populate("users", "name email profilePicture skillsToTeach skillsToLearn")
    .sort({ createdAt: -1 });
};

// Instance method to get the other user in the connection
ConnectionSchema.methods.getOtherUser = function (userId) {
  return this.users.find((user) => user._id.toString() !== userId.toString());
};

// Update last activity
ConnectionSchema.methods.updateLastActivity = async function () {
  this.lastActivity = new Date();
  await this.save();
};

module.exports = mongoose.model("Connection", ConnectionSchema);
