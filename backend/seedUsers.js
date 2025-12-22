require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");
const mockUsers = require("../mock-users.json");

// Map mock user data level to database schema enum values
const mapTeachLevel = (level) => {
  const mapping = {
    Expert: "Expert",
    Advanced: "Advanced",
    Intermediate: "Intermediate",
    Beginner: "Beginner",
  };
  return mapping[level] || "Intermediate";
};

const mapLearnLevel = (level) => {
  const mapping = {
    "Complete Beginner": "Complete Beginner",
    "Some Knowledge": "Some Knowledge",
    Intermediate: "Intermediate",
  };
  return mapping[level] || "Complete Beginner";
};

// Map preferredSessionLength string to number
const mapSessionLength = (length) => {
  const mapping = {
    "30 mins": 30,
    "45 mins": 45,
    "1 hour": 60,
    "1.5 hours": 90,
    "2 hours": 120,
  };
  return mapping[length] || 60;
};

// Map availability values to valid enum values
const mapAvailability = (availability) => {
  const result = [];

  for (const slot of availability) {
    switch (slot) {
      case "Weekday Mornings":
        result.push("Weekday Mornings");
        break;
      case "Weekday Afternoons":
        result.push("Weekday Afternoons");
        break;
      case "Weekday Evenings":
        result.push("Weekday Evenings");
        break;
      case "Weekends":
        // Expand "Weekends" to weekend mornings, afternoons, and evenings
        result.push(
          "Weekend Mornings",
          "Weekend Afternoons",
          "Weekend Evenings"
        );
        break;
      case "Weekend Mornings":
        result.push("Weekend Mornings");
        break;
      case "Weekend Afternoons":
        result.push("Weekend Afternoons");
        break;
      case "Weekend Evenings":
        result.push("Weekend Evenings");
        break;
      case "Flexible":
        result.push("Flexible");
        break;
      default:
        // Try to match specific day/time combinations
        if (
          slot.includes("Morning") ||
          slot.includes("Afternoon") ||
          slot.includes("Evening")
        ) {
          result.push(slot);
        }
    }
  }

  // Remove duplicates
  return [...new Set(result)];
};

// Transform mock user data to match the database schema
const transformUser = (mockUser) => {
  return {
    name: mockUser.fullName,
    email: mockUser.email.toLowerCase(),
    password: mockUser.password,
    bio: mockUser.bio || "",
    skillsToTeach: mockUser.skillsCanTeach.map((s) => ({
      skill: s.skill,
      proficiency: mapTeachLevel(s.level),
      description: "",
    })),
    skillsToLearn: mockUser.skillsWantToLearn.map((s) => ({
      skill: s.skill,
      currentLevel: mapLearnLevel(s.level),
      learningGoals: "",
    })),
    availability: mapAvailability(mockUser.availability || []),
    timezone: mockUser.timezone || "UTC",
    languages: mockUser.languages || ["English"],
    preferredSessionLength: mapSessionLength(mockUser.preferredSessionLength),
    isActive: true,
    isVerified: true, // Mark as verified so they can log in immediately
  };
};

const seedDatabase = async () => {
  try {
    // Connect to MongoDB
    console.log("Connecting to MongoDB...");
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Connected to MongoDB");

    // Drop all collections to empty the database
    console.log("\nDropping all collections...");
    const collections = await mongoose.connection.db
      .listCollections()
      .toArray();
    for (const collection of collections) {
      await mongoose.connection.db.dropCollection(collection.name);
      console.log(`  Dropped collection: ${collection.name}`);
    }
    console.log("All collections dropped successfully!\n");

    // Add mock users
    console.log("Adding mock users...");
    for (const mockUser of mockUsers) {
      const userData = transformUser(mockUser);

      // Create user using the User model (this will trigger the password hashing)
      const user = await User.create(userData);
      console.log(`  Created user: ${user.name} (${user.email})`);
    }

    console.log(
      `\nSuccessfully added ${mockUsers.length} users to the database!`
    );

    // Display summary
    console.log("\n--- User Summary ---");
    const users = await User.find({}).select(
      "name email skillsToTeach skillsToLearn"
    );
    users.forEach((user) => {
      console.log(`\n${user.name} (${user.email})`);
      console.log(
        `  Can teach: ${user.skillsToTeach.map((s) => s.skill).join(", ")}`
      );
      console.log(
        `  Wants to learn: ${user.skillsToLearn.map((s) => s.skill).join(", ")}`
      );
    });
  } catch (error) {
    console.error("Error:", error.message);
    if (error.errors) {
      Object.keys(error.errors).forEach((key) => {
        console.error(`  ${key}: ${error.errors[key].message}`);
      });
    }
  } finally {
    await mongoose.connection.close();
    console.log("\nMongoDB connection closed");
    process.exit(0);
  }
};

seedDatabase();
