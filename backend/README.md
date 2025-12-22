# MindMesh Backend API

A RESTful API backend for MindMesh - a peer-to-peer skill exchange platform that connects users wanting to learn and teach skills.

## 🚀 Features

- **User Authentication**: JWT-based authentication with email verification
- **Profile Management**: Complete user profile with skills, preferences, and availability
- **Smart Matching Algorithm**: Weighted algorithm matching users based on skills, timezone, availability, and more
- **Real-time Messaging**: Socket.io-powered chat with typing indicators and read receipts
- **Session Management**: Schedule, track, and manage learning sessions
- **Feedback System**: Rate and review sessions with detailed feedback
- **Notifications**: Real-time notifications for connections, messages, and sessions
- **File Uploads**: Cloudinary integration for profile pictures and attachments

## 🛠️ Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT (JSON Web Tokens)
- **Real-time**: Socket.io
- **File Storage**: Cloudinary
- **Email**: Nodemailer
- **Security**: Helmet, express-rate-limit, hpp, express-mongo-sanitize

## 📁 Project Structure

```
backend/
├── config/
│   ├── db.js                 # MongoDB connection
│   ├── email.js              # Nodemailer configuration
│   └── cloudinary.js         # Cloudinary configuration
├── controllers/
│   ├── authController.js     # Authentication logic
│   ├── userController.js     # User profile operations
│   ├── matchController.js    # Matching algorithm
│   ├── connectionController.js # Connection management
│   ├── sessionController.js  # Session scheduling
│   ├── messageController.js  # Messaging
│   ├── feedbackController.js # Feedback/reviews
│   └── notificationController.js # Notifications
├── middleware/
│   ├── auth.js               # JWT verification
│   ├── errorHandler.js       # Global error handling
│   ├── validation.js         # Input validation rules
│   ├── upload.js             # File upload handling
│   └── rateLimiter.js        # Rate limiting
├── models/
│   ├── User.js               # User schema
│   ├── Connection.js         # Connection schema
│   ├── Session.js            # Session schema
│   ├── Message.js            # Message schema
│   ├── Feedback.js           # Feedback schema
│   └── Notification.js       # Notification schema
├── routes/
│   ├── auth.js               # Auth routes
│   ├── users.js              # User routes
│   ├── matches.js            # Match routes
│   ├── connections.js        # Connection routes
│   ├── sessions.js           # Session routes
│   ├── messages.js           # Message routes
│   ├── feedback.js           # Feedback routes
│   └── notifications.js      # Notification routes
├── socket/
│   └── socketHandler.js      # Socket.io event handlers
├── utils/
│   ├── matchingAlgorithm.js  # Matching logic
│   ├── emailTemplates.js     # Email templates
│   └── helpers.js            # Utility functions
├── server.js                 # Application entry point
├── .env.example              # Environment variables template
└── package.json              # Dependencies
```

## 🏁 Getting Started

### Prerequisites

- Node.js >= 18.0.0
- MongoDB database (local or Atlas)
- Cloudinary account (for file uploads)
- SMTP server (for emails)

### Installation

1. Clone the repository:

```bash
git clone <repository-url>
cd backend
```

2. Install dependencies:

```bash
npm install
```

3. Create environment file:

```bash
cp .env.example .env
```

4. Configure environment variables in `.env`:

```env
# Server
PORT=5000
NODE_ENV=development

# Database
MONGO_URI=mongodb://localhost:27017/mindmesh

# JWT
JWT_SECRET=your-super-secret-key-change-this
JWT_EXPIRE=24h

# Frontend URL (for CORS)
FRONTEND_URL=http://localhost:5173

# Email (Nodemailer)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
EMAIL_FROM=MindMesh <noreply@mindmesh.com>

# Cloudinary
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
```

5. Start the server:

```bash
# Development
npm run dev

# Production
npm start
```

## 📡 API Endpoints

### Authentication

| Method | Endpoint                          | Description            |
| ------ | --------------------------------- | ---------------------- |
| POST   | `/api/auth/register`              | Register a new user    |
| POST   | `/api/auth/login`                 | Login user             |
| POST   | `/api/auth/logout`                | Logout user            |
| GET    | `/api/auth/me`                    | Get current user       |
| POST   | `/api/auth/forgot-password`       | Request password reset |
| POST   | `/api/auth/reset-password/:token` | Reset password         |
| GET    | `/api/auth/verify-email/:token`   | Verify email           |

### Users

| Method | Endpoint                         | Description            |
| ------ | -------------------------------- | ---------------------- |
| GET    | `/api/users/:id`                 | Get user profile       |
| PUT    | `/api/users/:id`                 | Update user profile    |
| DELETE | `/api/users/:id`                 | Delete user account    |
| PUT    | `/api/users/:id/skills/teach`    | Update teaching skills |
| PUT    | `/api/users/:id/skills/learn`    | Update learning skills |
| PUT    | `/api/users/:id/profile-picture` | Upload profile picture |

### Matches

| Method | Endpoint                             | Description                  |
| ------ | ------------------------------------ | ---------------------------- |
| GET    | `/api/matches`                       | Get matches for current user |
| GET    | `/api/matches/search`                | Search by skill              |
| GET    | `/api/matches/:userId/compatibility` | Get compatibility score      |
| GET    | `/api/matches/skills/popular`        | Get popular skills           |

### Connections

| Method | Endpoint                      | Description             |
| ------ | ----------------------------- | ----------------------- |
| POST   | `/api/connections/request`    | Send connection request |
| GET    | `/api/connections`            | Get user connections    |
| GET    | `/api/connections/pending`    | Get pending requests    |
| PUT    | `/api/connections/:id/accept` | Accept connection       |
| PUT    | `/api/connections/:id/reject` | Reject connection       |
| DELETE | `/api/connections/:id`        | Remove connection       |

### Sessions

| Method | Endpoint                     | Description           |
| ------ | ---------------------------- | --------------------- |
| POST   | `/api/sessions`              | Create session        |
| GET    | `/api/sessions`              | Get user sessions     |
| GET    | `/api/sessions/upcoming`     | Get upcoming sessions |
| PUT    | `/api/sessions/:id`          | Update session        |
| PUT    | `/api/sessions/:id/cancel`   | Cancel session        |
| PUT    | `/api/sessions/:id/complete` | Mark session complete |

### Messages

| Method | Endpoint                      | Description               |
| ------ | ----------------------------- | ------------------------- |
| POST   | `/api/messages`               | Send message              |
| GET    | `/api/messages/:connectionId` | Get conversation messages |
| PUT    | `/api/messages/:id/read`      | Mark message as read      |
| GET    | `/api/messages/unread-count`  | Get unread count          |

### Feedback

| Method | Endpoint                 | Description           |
| ------ | ------------------------ | --------------------- |
| POST   | `/api/feedback`          | Submit feedback       |
| GET    | `/api/feedback/received` | Get received feedback |
| GET    | `/api/feedback/given`    | Get given feedback    |
| GET    | `/api/feedback/stats`    | Get feedback stats    |

### Notifications

| Method | Endpoint                          | Description         |
| ------ | --------------------------------- | ------------------- |
| GET    | `/api/notifications`              | Get notifications   |
| GET    | `/api/notifications/unread-count` | Get unread count    |
| PUT    | `/api/notifications/read-all`     | Mark all as read    |
| DELETE | `/api/notifications/:id`          | Delete notification |

## 🔌 WebSocket Events

### Client to Server

| Event                | Description               |
| -------------------- | ------------------------- |
| `join_conversation`  | Join a conversation room  |
| `leave_conversation` | Leave a conversation room |
| `send_message`       | Send a message            |
| `typing_start`       | User started typing       |
| `typing_stop`        | User stopped typing       |
| `mark_read`          | Mark messages as read     |
| `call_initiate`      | Start a video call        |
| `call_accept`        | Accept incoming call      |
| `call_reject`        | Reject incoming call      |
| `call_end`           | End ongoing call          |

### Server to Client

| Event                 | Description             |
| --------------------- | ----------------------- |
| `new_message`         | New message received    |
| `user_typing`         | User is typing          |
| `user_stopped_typing` | User stopped typing     |
| `messages_read`       | Messages marked as read |
| `notification`        | New notification        |
| `user_online`         | User came online        |
| `user_offline`        | User went offline       |
| `call_incoming`       | Incoming call           |
| `call_accepted`       | Call was accepted       |
| `call_rejected`       | Call was rejected       |
| `call_ended`          | Call ended              |

## 🔒 Security Features

- **Helmet**: Sets various HTTP headers for security
- **CORS**: Configurable cross-origin resource sharing
- **Rate Limiting**: Prevents brute force attacks
- **Input Sanitization**: Prevents NoSQL injection
- **HPP**: Prevents HTTP parameter pollution
- **JWT Authentication**: Secure token-based authentication

## 📊 Matching Algorithm

The matching algorithm uses weighted scoring:

- **Skill Match**: 40% - Matches skills to teach with skills to learn
- **Timezone**: 20% - Prefers users in similar timezones
- **Availability**: 15% - Matches scheduling availability
- **Language**: 10% - Common language preferences
- **Experience**: 10% - Appropriate experience level matching
- **Rating**: 5% - Higher-rated users score better

## 🧪 Testing

```bash
npm test
```

## 📝 License

ISC

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request
