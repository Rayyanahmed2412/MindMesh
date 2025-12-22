const authRoutes = require("./auth");
const userRoutes = require("./users");
const matchRoutes = require("./matches");
const connectionRoutes = require("./connections");
const sessionRoutes = require("./sessions");
const messageRoutes = require("./messages");
const feedbackRoutes = require("./feedback");
const notificationRoutes = require("./notifications");

module.exports = {
  authRoutes,
  userRoutes,
  matchRoutes,
  connectionRoutes,
  sessionRoutes,
  messageRoutes,
  feedbackRoutes,
  notificationRoutes,
};
