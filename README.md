# MindMesh - Peer-to-Peer Skill Exchange Platform

A full-stack application that connects people who want to learn and teach skills. Users can find skill partners based on their teaching and learning preferences, schedule sessions, and provide feedback.

## 🏗️ Project Structure

```
Code/
├── backend/          # Node.js/Express API server
│   ├── config/       # Database, email, cloudinary configs
│   ├── controllers/  # Request handlers
│   ├── middleware/   # Auth, validation, error handling
│   ├── models/       # MongoDB/Mongoose models
│   ├── routes/       # API routes
│   ├── socket/       # Socket.io handlers
│   └── utils/        # Helper functions
│
└── frontend/         # React/TypeScript Vite app
    ├── src/
    │   ├── components/  # Reusable UI components
    │   ├── contexts/    # React contexts (auth, user)
    │   ├── pages/       # Page components
    │   ├── services/    # API and socket services
    │   └── types/       # TypeScript interfaces
    └── public/
```

## 🚀 Getting Started

### Prerequisites

- **Node.js** (v18 or higher)
- **MongoDB** (local installation or MongoDB Atlas account)
- **npm** or **yarn**

### 1. Clone and Setup

```bash
# Navigate to the project directory
cd "d:\DSU\7th Sem\Lean Startup Methodology\Project\Code"
```

### 2. Backend Setup

```bash
# Navigate to backend directory
cd backend

# Install dependencies
npm install

# Create environment file
cp .env.example .env

# Edit .env with your configurations (see below)
```

#### Backend Environment Variables (.env)

```env
# Server
PORT=5000
NODE_ENV=development

# MongoDB (use your connection string)
MONGODB_URI=mongodb://localhost:27017/mindmesh

# JWT (generate a secure random string)
JWT_SECRET=your-super-secret-jwt-key-at-least-32-characters
JWT_EXPIRE=24h

# Frontend URL for CORS
FRONTEND_URL=http://localhost:5173

# Optional: Email (for notifications)
EMAIL_SERVICE=gmail
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password
EMAIL_FROM=MindMesh <noreply@mindmesh.com>

# Optional: Cloudinary (for image uploads)
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
```

#### Start Backend Server

```bash
# Development mode (with auto-restart)
npm run dev

# Or production mode
npm start
```

The backend will start at `http://localhost:5000`

### 3. Frontend Setup

```bash
# Open a new terminal
cd frontend

# Install dependencies
npm install

# Create environment file
cp .env.example .env
```

#### Frontend Environment Variables (.env)

```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

#### Start Frontend Development Server

```bash
npm run dev
```

The frontend will start at `http://localhost:5173`

## 🧪 Testing the Application

### 1. Open the Application

Open your browser and navigate to `http://localhost:5173`

### 2. Register New Users

1. Click "Get Started" on the landing page
2. Complete the onboarding flow:
   - Enter your name, email, and password
   - Add skills you want to teach (with proficiency level)
   - Add skills you want to learn (with current level)
   - Set your availability and preferences
3. Create at least 2 user accounts to test matching

### 3. Test Features

#### Authentication

- Register new account
- Login with existing account
- Logout

#### Dashboard

- View your profile stats
- See upcoming sessions
- Quick access to features

#### Find Matches

- Go to "Find Matches" from the navigation
- See users matched based on complementary skills
- Send connection requests

#### Sessions (after connections are accepted)

- Schedule learning sessions
- Send messages in real-time
- Join video calls (if meeting link provided)

#### Feedback

- Complete a session
- Rate the experience
- Provide detailed feedback

## 📡 API Endpoints

### Authentication

- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - Logout user

### Users

- `GET /api/users/profile` - Get user profile
- `PUT /api/users/profile` - Update profile
- `PUT /api/users/skills` - Update skills
- `PUT /api/users/preferences` - Update preferences

### Matches

- `GET /api/matches` - Get potential matches
- `GET /api/matches/recommendations` - Get recommended matches

### Connections

- `GET /api/connections` - Get all connections
- `POST /api/connections` - Send connection request
- `PUT /api/connections/:id/accept` - Accept connection
- `PUT /api/connections/:id/reject` - Reject connection

### Sessions

- `GET /api/sessions` - Get all sessions
- `POST /api/sessions` - Create session
- `GET /api/sessions/:id` - Get session by ID
- `PUT /api/sessions/:id/status` - Update session status

### Messages

- `GET /api/messages/:sessionId` - Get messages for session
- `POST /api/messages` - Send message

### Feedback

- `GET /api/feedback` - Get feedback
- `POST /api/feedback` - Submit feedback

## 🔧 Troubleshooting

### Common Issues

1. **MongoDB Connection Error**

   - Ensure MongoDB is running locally, or
   - Check your MongoDB Atlas connection string
   - Whitelist your IP in MongoDB Atlas

2. **CORS Errors**

   - Verify `FRONTEND_URL` in backend `.env` matches frontend URL
   - Restart backend server after changing `.env`

3. **Socket.io Connection Issues**

   - Ensure `VITE_SOCKET_URL` points to backend URL (without `/api`)
   - Check browser console for connection errors

4. **Login/Registration Not Working**
   - Check browser console for errors
   - Verify backend is running on correct port
   - Check MongoDB connection

### Development Tips

- Use browser DevTools Network tab to debug API calls
- Check backend terminal for error logs
- MongoDB Compass can help visualize database data

## 🛠️ Tech Stack

### Backend

- Node.js & Express.js
- MongoDB & Mongoose
- Socket.io (real-time messaging)
- JWT (authentication)
- bcryptjs (password hashing)
- Nodemailer (email)
- Cloudinary (file uploads)

### Frontend

- React 18 with TypeScript
- Vite (build tool)
- TanStack Query (data fetching)
- React Router (routing)
- shadcn/ui (UI components)
- Tailwind CSS (styling)
- Axios (HTTP client)
- Socket.io-client (real-time)

## 📝 License

This project is for educational purposes.
