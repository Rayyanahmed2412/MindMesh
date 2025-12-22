const mongoose = require("mongoose");

const FeedbackSchema = new mongoose.Schema(
  {
    // Related session
    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Session",
      required: true,
    },

    // Who gave the feedback
    reviewer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Who received the feedback
    reviewee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Ratings
    ratings: {
      overall: {
        type: Number,
        required: true,
        min: 1,
        max: 5,
      },
      teachingQuality: {
        type: Number,
        min: 1,
        max: 5,
      },
      communication: {
        type: Number,
        min: 1,
        max: 5,
      },
      reliability: {
        type: Number,
        min: 1,
        max: 5,
      },
      friendliness: {
        type: Number,
        min: 1,
        max: 5,
      },
      wouldRecommend: {
        type: Boolean,
        default: true,
      },
    },

    // Written feedback
    writtenFeedback: {
      type: String,
      maxlength: [500, "Feedback cannot exceed 500 characters"],
    },

    // Tags for quick categorization
    tags: [
      {
        type: String,
        enum: [
          "Great Explainer",
          "Patient",
          "Well-Prepared",
          "Knowledgeable",
          "Friendly",
          "Professional",
          "Encouraging",
          "Good Listener",
          "Punctual",
          "Creative",
          "Helpful Resources",
          "Clear Communication",
        ],
      },
    ],

    // Visibility
    isPublic: {
      type: Boolean,
      default: true,
    },

    // Moderation
    isHidden: {
      type: Boolean,
      default: false,
    },
    hiddenReason: String,

    // Response from reviewee (optional)
    response: {
      content: String,
      respondedAt: Date,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes
FeedbackSchema.index({ session: 1 });
FeedbackSchema.index({ reviewer: 1 });
FeedbackSchema.index({ reviewee: 1 });
FeedbackSchema.index({ createdAt: -1 });

// Compound index to ensure one feedback per reviewer per session
FeedbackSchema.index({ session: 1, reviewer: 1 }, { unique: true });

// Calculate average rating virtual
FeedbackSchema.virtual("averageRating").get(function () {
  const ratings = this.ratings;
  const ratingValues = [
    ratings.overall,
    ratings.teachingQuality,
    ratings.communication,
    ratings.reliability,
    ratings.friendliness,
  ].filter((r) => r !== undefined && r !== null);

  if (ratingValues.length === 0) return 0;
  return ratingValues.reduce((a, b) => a + b, 0) / ratingValues.length;
});

// Static method to get feedback for a user
FeedbackSchema.statics.getUserFeedback = async function (userId, options = {}) {
  const query = {
    reviewee: userId,
    isHidden: false,
  };

  if (options.publicOnly) {
    query.isPublic = true;
  }

  return this.find(query)
    .populate("reviewer", "name profilePicture")
    .populate("session", "scheduledDateTime whatLearning whatTeaching")
    .sort({ createdAt: -1 })
    .limit(options.limit || 50);
};

// Static method to get feedback given by a user
FeedbackSchema.statics.getFeedbackGivenBy = async function (userId) {
  return this.find({ reviewer: userId })
    .populate("reviewee", "name profilePicture")
    .populate("session", "scheduledDateTime whatLearning whatTeaching")
    .sort({ createdAt: -1 });
};

// Static method to check if feedback exists for a session
FeedbackSchema.statics.feedbackExists = async function (sessionId, reviewerId) {
  return this.findOne({
    session: sessionId,
    reviewer: reviewerId,
  });
};

// Static method to get aggregate stats for a user
FeedbackSchema.statics.getUserStats = async function (userId) {
  const stats = await this.aggregate([
    {
      $match: {
        reviewee: new mongoose.Types.ObjectId(userId),
        isHidden: false,
      },
    },
    {
      $group: {
        _id: null,
        totalReviews: { $sum: 1 },
        avgOverall: { $avg: "$ratings.overall" },
        avgTeachingQuality: { $avg: "$ratings.teachingQuality" },
        avgCommunication: { $avg: "$ratings.communication" },
        avgReliability: { $avg: "$ratings.reliability" },
        avgFriendliness: { $avg: "$ratings.friendliness" },
        recommendCount: {
          $sum: { $cond: ["$ratings.wouldRecommend", 1, 0] },
        },
      },
    },
  ]);

  if (stats.length === 0) {
    return {
      totalReviews: 0,
      avgOverall: 0,
      avgTeachingQuality: 0,
      avgCommunication: 0,
      avgReliability: 0,
      avgFriendliness: 0,
      recommendPercentage: 0,
    };
  }

  const result = stats[0];
  return {
    totalReviews: result.totalReviews,
    avgOverall: Math.round(result.avgOverall * 10) / 10,
    avgTeachingQuality: Math.round((result.avgTeachingQuality || 0) * 10) / 10,
    avgCommunication: Math.round((result.avgCommunication || 0) * 10) / 10,
    avgReliability: Math.round((result.avgReliability || 0) * 10) / 10,
    avgFriendliness: Math.round((result.avgFriendliness || 0) * 10) / 10,
    recommendPercentage: Math.round(
      (result.recommendCount / result.totalReviews) * 100
    ),
  };
};

// After saving feedback, update user's average rating
FeedbackSchema.post("save", async function () {
  try {
    const User = mongoose.model("User");
    const stats = await this.constructor.getUserStats(this.reviewee);

    const result = await User.findByIdAndUpdate(
      this.reviewee,
      {
        averageRating: stats.avgOverall,
        totalRatings: stats.totalReviews,
      },
      { new: true }
    );

    console.log(
      `Updated user ${this.reviewee} rating: ${stats.avgOverall} (${stats.totalReviews} reviews)`
    );
  } catch (error) {
    console.error("Error updating user rating after feedback:", error);
  }
});

module.exports = mongoose.model("Feedback", FeedbackSchema);
