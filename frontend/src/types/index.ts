// User Types
export interface Skill {
  skill: string;
  proficiency?: 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
  currentLevel?: 'Complete Beginner' | 'Some Knowledge' | 'Intermediate';
  description?: string;
}

export interface UserPreferences {
  availability: string[];
  timezone: string;
  languages: string[];
  preferredSessionLength: number;
  learningStyle?: string;
  teachingStyle?: string;
}

export interface UserStats {
  sessionsCompleted: number;
  totalTeachingHours: number;
  totalLearningHours: number;
  averageRating: number;
  totalRatings: number;
  skillsLearning: number;
  skillsTeaching: number;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  bio?: string;
  profilePicture?: string;
  skillsToTeach: Skill[];
  skillsToLearn: Skill[];
  preferences: UserPreferences;
  stats: UserStats;
  isOnline?: boolean;
  lastSeen?: string;
  isEmailVerified?: boolean;
  createdAt: string;
  updatedAt: string;
}

// Auth Types
export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  name: string;
  email: string;
  password: string;
  bio?: string;
  skillsToTeach?: Skill[];
  skillsToLearn?: Skill[];
  preferences?: Partial<UserPreferences>;
}

export interface AuthResponse {
  success: boolean;
  token: string;
  data: User;
  message?: string;
}

// Connection Types
export interface Connection {
  _id: string;
  users: User[];
  initiator: string;
  status: 'pending' | 'accepted' | 'rejected' | 'blocked';
  matchScore?: number;
  lastMessage?: {
    content: string;
    sender: string;
    timestamp: string;
  };
  createdAt: string;
  updatedAt: string;
}

// Match Types
export interface Match {
  user: User;
  matchScore: number;
  matchDetails: {
    skillsMatch: {
      canTeach: string[];
      canLearn: string[];
    };
    timezoneCompatibility: number;
    availabilityOverlap: string[];
    commonLanguages: string[];
  };
}

// Session Types
export interface Session {
  _id: string;
  connection: string | Connection;
  participants: User[];
  scheduledDateTime: string;
  duration: number;
  status: 'scheduled' | 'in-progress' | 'completed' | 'cancelled' | 'no-show';
  whatLearning?: {
    user: string;
    skill: string;
  };
  whatTeaching?: {
    user: string;
    skill: string;
  };
  title?: string;
  description?: string;
  videoCallLink?: string;
  notes?: string;
  createdBy?: string | { _id: string; name?: string };
  createdAt: string;
  updatedAt: string;
  // Computed/alternative properties for frontend compatibility
  skillToLearn?: string;
  skillToTeach?: string;
  scheduledAt?: string;
  meetingLink?: string;
}

// Message Types
export interface MessageAttachment {
  filename: string;
  url: string;
  type: string;
  size: number;
}

export interface Message {
  _id: string;
  connection: string;
  sender: User;
  content: string;
  type: 'text' | 'file' | 'link' | 'image' | 'system';
  attachments?: MessageAttachment[];
  isRead: boolean;
  readAt?: string;
  isEdited: boolean;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
  // Legacy property for backwards compatibility
  session?: string;
}

// Feedback Types
export interface FeedbackRatings {
  overall: number;
  teachingQuality?: number;
  communication?: number;
  reliability?: number;
  friendliness?: number;
}

export interface Feedback {
  _id: string;
  session: string | Session;
  fromUser: string | User;
  toUser: string | User;
  ratings: FeedbackRatings;
  writtenFeedback?: string;
  tags?: string[];
  isPublic: boolean;
  response?: {
    content: string;
    createdAt: string;
  };
  createdAt: string;
  updatedAt: string;
}

// Notification Types
export interface Notification {
  _id: string;
  recipient: string;
  sender?: string | User;
  type: 'connection_request' | 'connection_accepted' | 'session_scheduled' | 
        'session_reminder' | 'session_cancelled' | 'new_message' | 
        'feedback_received' | 'feedback_response' | 'system';
  title: string;
  message: string;
  relatedConnection?: string;
  relatedSession?: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

// API Response Types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  statusCode?: number;
}

export interface PaginatedResponse<T> {
  success: boolean;
  count: number;
  pagination: {
    page: number;
    limit: number;
    totalPages: number;
    total: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
  data: T[];
}
