const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const UserSchema = new mongoose.Schema(
  {
    // Basic Information
    name: {
      type: String,
      required: [true, "Please provide a name"],
      trim: true,
      maxlength: [100, "Name cannot be more than 100 characters"],
    },
    email: {
      type: String,
      required: [true, "Please provide an email"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
        "Please provide a valid email",
      ],
    },
    password: {
      type: String,
      required: [true, "Please provide a password"],
      minlength: [6, "Password must be at least 6 characters"],
      select: false, // Don't include password in queries by default
    },
    bio: {
      type: String,
      maxlength: [500, "Bio cannot be more than 500 characters"],
      default: "",
    },
    profilePicture: {
      type: String,
      default: "",
    },

    // Skills to Teach
    skillsToTeach: [
      {
        skill: {
          type: String,
          required: true,
          trim: true,
        },
        proficiency: {
          type: String,
          enum: ["Beginner", "Intermediate", "Advanced", "Expert"],
          default: "Intermediate",
        },
        description: {
          type: String,
          maxlength: 200,
        },
      },
    ],

    // Skills to Learn
    skillsToLearn: [
      {
        skill: {
          type: String,
          required: true,
          trim: true,
        },
        currentLevel: {
          type: String,
          enum: ["Complete Beginner", "Some Knowledge", "Intermediate"],
          default: "Complete Beginner",
        },
        learningGoals: {
          type: String,
          maxlength: 300,
        },
      },
    ],

    // Preferences
    availability: [
      {
        type: String,
        enum: [
          "Monday Morning",
          "Monday Afternoon",
          "Monday Evening",
          "Tuesday Morning",
          "Tuesday Afternoon",
          "Tuesday Evening",
          "Wednesday Morning",
          "Wednesday Afternoon",
          "Wednesday Evening",
          "Thursday Morning",
          "Thursday Afternoon",
          "Thursday Evening",
          "Friday Morning",
          "Friday Afternoon",
          "Friday Evening",
          "Saturday Morning",
          "Saturday Afternoon",
          "Saturday Evening",
          "Sunday Morning",
          "Sunday Afternoon",
          "Sunday Evening",
          "Weekday Mornings",
          "Weekday Afternoons",
          "Weekday Evenings",
          "Weekend Mornings",
          "Weekend Afternoons",
          "Weekend Evenings",
          "Flexible",
        ],
      },
    ],
    timezone: {
      type: String,
      default: "UTC",
    },
    languages: [
      {
        type: String,
        trim: true,
      },
    ],
    preferredSessionLength: {
      type: Number,
      enum: [30, 45, 60, 90, 120],
      default: 60,
    },

    // Statistics
    sessionsCompleted: {
      type: Number,
      default: 0,
      min: 0,
    },
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    totalRatings: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Account Status
    isActive: {
      type: Boolean,
      default: true,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },

    // Relationships
    connections: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    blockedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    // Password Reset & Email Verification
    resetPasswordToken: String,
    resetPasswordExpire: Date,
    emailVerificationToken: String,
    emailVerificationExpire: Date,

    // Last active for online status
    lastActive: {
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

// Indexes for better query performance
UserSchema.index({ email: 1 });
UserSchema.index({ "skillsToTeach.skill": 1 });
UserSchema.index({ "skillsToLearn.skill": 1 });
UserSchema.index({ timezone: 1 });
UserSchema.index({ isActive: 1 });

// Hash password before saving
UserSchema.pre("save", async function (next) {
  if (!this.isModified("password")) {
    next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Sign JWT and return
UserSchema.methods.getSignedJwtToken = function () {
  return jwt.sign({ id: this._id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || "24h",
  });
};

// Match user entered password to hashed password in database
UserSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Generate and hash password reset token
UserSchema.methods.getResetPasswordToken = function () {
  // Generate token
  const resetToken = crypto.randomBytes(20).toString("hex");

  // Hash token and set to resetPasswordToken field
  this.resetPasswordToken = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");

  // Set expire (10 minutes)
  this.resetPasswordExpire = Date.now() + 10 * 60 * 1000;

  return resetToken;
};

// Generate email verification token
UserSchema.methods.getEmailVerificationToken = function () {
  // Generate token
  const verificationToken = crypto.randomBytes(20).toString("hex");

  // Hash token and set to emailVerificationToken field
  this.emailVerificationToken = crypto
    .createHash("sha256")
    .update(verificationToken)
    .digest("hex");

  // Set expire (24 hours)
  this.emailVerificationExpire = Date.now() + 24 * 60 * 60 * 1000;

  return verificationToken;
};

// Update average rating
UserSchema.methods.updateRating = async function (newRating) {
  const totalScore = this.averageRating * this.totalRatings + newRating;
  this.totalRatings += 1;
  this.averageRating = totalScore / this.totalRatings;
  await this.save();
};

// Get all skills the user can teach (just skill names)
UserSchema.virtual("teachableSkills").get(function () {
  if (!this.skillsToTeach || !Array.isArray(this.skillsToTeach)) return [];
  return this.skillsToTeach.map((s) => s.skill?.toLowerCase() || "");
});

// Get all skills the user wants to learn (just skill names)
UserSchema.virtual("learnableSkills").get(function () {
  if (!this.skillsToLearn || !Array.isArray(this.skillsToLearn)) return [];
  return this.skillsToLearn.map((s) => s.skill?.toLowerCase() || "");
});

module.exports = mongoose.model("User", UserSchema);
