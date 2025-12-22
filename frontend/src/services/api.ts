import type { 
  User, 
  LoginCredentials, 
  RegisterData, 
  AuthResponse,
  Connection,
  Match,
  Session,
  Message,
  Feedback,
  Notification,
  ApiResponse,
  PaginatedResponse,
  Skill
} from '@/types';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Token management
const getToken = (): string | null => localStorage.getItem('mindmesh_token');
const setToken = (token: string): void => localStorage.setItem('mindmesh_token', token);
const removeToken = (): void => localStorage.removeItem('mindmesh_token');

// Request helper
async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || data.message || 'An error occurred');
  }

  return data;
}

// File upload helper
async function uploadFile<T>(
  endpoint: string,
  formData: FormData
): Promise<T> {
  const token = getToken();
  
  const headers: HeadersInit = {
    ...(token && { Authorization: `Bearer ${token}` }),
  };

  const response = await fetch(`${API_URL}${endpoint}`, {
    method: 'POST',
    headers,
    body: formData,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || data.message || 'Upload failed');
  }

  return data;
}

// =====================
// AUTH API
// =====================
export const authApi = {
  register: async (data: RegisterData): Promise<AuthResponse> => {
    const response = await request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (response.token) {
      setToken(response.token);
    }
    return response;
  },

  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    const response = await request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
    if (response.token) {
      setToken(response.token);
    }
    return response;
  },

  logout: async (): Promise<void> => {
    try {
      await request('/auth/logout', { method: 'POST' });
    } finally {
      removeToken();
    }
  },

  getMe: async (): Promise<ApiResponse<User>> => {
    return request<ApiResponse<User>>('/auth/me');
  },

  updateDetails: async (data: Partial<User>): Promise<ApiResponse<User>> => {
    return request<ApiResponse<User>>('/auth/updatedetails', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  updatePassword: async (currentPassword: string, newPassword: string): Promise<ApiResponse<null>> => {
    return request<ApiResponse<null>>('/auth/updatepassword', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  forgotPassword: async (email: string): Promise<ApiResponse<null>> => {
    return request<ApiResponse<null>>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  resetPassword: async (token: string, password: string): Promise<ApiResponse<null>> => {
    return request<ApiResponse<null>>(`/auth/reset-password/${token}`, {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },

  verifyEmail: async (token: string): Promise<ApiResponse<null>> => {
    return request<ApiResponse<null>>(`/auth/verify-email/${token}`);
  },

  resendVerification: async (): Promise<ApiResponse<null>> => {
    return request<ApiResponse<null>>('/auth/resend-verification', {
      method: 'POST',
    });
  },

  isAuthenticated: (): boolean => {
    return !!getToken();
  },

  getToken,
  setToken,
  removeToken,
};

// =====================
// USERS API
// =====================
export const usersApi = {
  getProfile: async (userId: string): Promise<ApiResponse<User>> => {
    return request<ApiResponse<User>>(`/users/${userId}`);
  },

  updateProfile: async (userId: string, data: Partial<User>): Promise<ApiResponse<User>> => {
    return request<ApiResponse<User>>(`/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteAccount: async (userId: string): Promise<ApiResponse<null>> => {
    return request<ApiResponse<null>>(`/users/${userId}`, {
      method: 'DELETE',
    });
  },

  getStats: async (userId: string): Promise<ApiResponse<User['stats']>> => {
    return request<ApiResponse<User['stats']>>(`/users/${userId}/stats`);
  },

  updateSkillsToTeach: async (userId: string, skills: Skill[]): Promise<ApiResponse<User>> => {
    return request<ApiResponse<User>>(`/users/${userId}/skills/teach`, {
      method: 'PUT',
      body: JSON.stringify({ skillsToTeach: skills }),
    });
  },

  updateSkillsToLearn: async (userId: string, skills: Skill[]): Promise<ApiResponse<User>> => {
    return request<ApiResponse<User>>(`/users/${userId}/skills/learn`, {
      method: 'PUT',
      body: JSON.stringify({ skillsToLearn: skills }),
    });
  },

  updatePreferences: async (userId: string, preferences: Partial<User['preferences']>): Promise<ApiResponse<User>> => {
    return request<ApiResponse<User>>(`/users/${userId}/preferences`, {
      method: 'PUT',
      body: JSON.stringify(preferences),
    });
  },

  uploadProfilePicture: async (userId: string, file: File): Promise<ApiResponse<User>> => {
    const formData = new FormData();
    formData.append('profilePicture', file);
    return uploadFile<ApiResponse<User>>(`/users/${userId}/profile-picture`, formData);
  },

  removeProfilePicture: async (userId: string): Promise<ApiResponse<User>> => {
    return request<ApiResponse<User>>(`/users/${userId}/profile-picture`, {
      method: 'DELETE',
    });
  },

  getBlockedUsers: async (): Promise<ApiResponse<User[]>> => {
    return request<ApiResponse<User[]>>('/users/blocked');
  },

  blockUser: async (userId: string): Promise<ApiResponse<null>> => {
    return request<ApiResponse<null>>(`/users/${userId}/block`, {
      method: 'POST',
    });
  },

  unblockUser: async (userId: string): Promise<ApiResponse<null>> => {
    return request<ApiResponse<null>>(`/users/${userId}/block`, {
      method: 'DELETE',
    });
  },
};

// =====================
// MATCHES API
// =====================
export const matchesApi = {
  getMatches: async (params?: { 
    page?: number; 
    limit?: number; 
    skill?: string 
  }): Promise<PaginatedResponse<Match>> => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.append('page', params.page.toString());
    if (params?.limit) searchParams.append('limit', params.limit.toString());
    if (params?.skill) searchParams.append('skill', params.skill);
    
    const queryString = searchParams.toString();
    return request<PaginatedResponse<Match>>(`/matches${queryString ? `?${queryString}` : ''}`);
  },

  searchBySkill: async (skill: string): Promise<PaginatedResponse<Match>> => {
    return request<PaginatedResponse<Match>>(`/matches/search?skill=${encodeURIComponent(skill)}`);
  },

  getCompatibility: async (userId: string): Promise<ApiResponse<Match>> => {
    return request<ApiResponse<Match>>(`/matches/${userId}/compatibility`);
  },

  getPopularSkills: async (): Promise<ApiResponse<{ skill: string; count: number }[]>> => {
    return request<ApiResponse<{ skill: string; count: number }[]>>('/matches/skills/popular');
  },

  getSkillSuggestions: async (query?: string): Promise<ApiResponse<string[]>> => {
    const queryString = query ? `?q=${encodeURIComponent(query)}` : '';
    return request<ApiResponse<string[]>>(`/matches/skills/suggestions${queryString}`);
  },

  getPotentialStudents: async (): Promise<PaginatedResponse<Match>> => {
    return request<PaginatedResponse<Match>>('/matches/potential-students');
  },

  getPotentialTeachers: async (): Promise<PaginatedResponse<Match>> => {
    return request<PaginatedResponse<Match>>('/matches/potential-teachers');
  },
};

// =====================
// CONNECTIONS API
// =====================
export const connectionsApi = {
  sendRequest: async (userId: string, message?: string): Promise<ApiResponse<Connection>> => {
    return request<ApiResponse<Connection>>('/connections/request', {
      method: 'POST',
      body: JSON.stringify({ userId, message }),
    });
  },

  getConnections: async (params?: { 
    page?: number; 
    limit?: number; 
    status?: string 
  }): Promise<PaginatedResponse<Connection>> => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.append('page', params.page.toString());
    if (params?.limit) searchParams.append('limit', params.limit.toString());
    if (params?.status) searchParams.append('status', params.status);
    
    const queryString = searchParams.toString();
    return request<PaginatedResponse<Connection>>(`/connections${queryString ? `?${queryString}` : ''}`);
  },

  getPendingRequests: async (): Promise<PaginatedResponse<Connection>> => {
    return request<PaginatedResponse<Connection>>('/connections/pending');
  },

  getSentRequests: async (): Promise<PaginatedResponse<Connection>> => {
    return request<PaginatedResponse<Connection>>('/connections/sent');
  },

  getConnection: async (connectionId: string): Promise<ApiResponse<Connection>> => {
    return request<ApiResponse<Connection>>(`/connections/${connectionId}`);
  },

  acceptConnection: async (connectionId: string): Promise<ApiResponse<Connection>> => {
    return request<ApiResponse<Connection>>(`/connections/${connectionId}/accept`, {
      method: 'PUT',
    });
  },

  rejectConnection: async (connectionId: string): Promise<ApiResponse<Connection>> => {
    return request<ApiResponse<Connection>>(`/connections/${connectionId}/reject`, {
      method: 'PUT',
    });
  },

  removeConnection: async (connectionId: string): Promise<ApiResponse<null>> => {
    return request<ApiResponse<null>>(`/connections/${connectionId}`, {
      method: 'DELETE',
    });
  },

  cancelRequest: async (connectionId: string): Promise<ApiResponse<null>> => {
    return request<ApiResponse<null>>(`/connections/${connectionId}/cancel`, {
      method: 'DELETE',
    });
  },
};

// =====================
// SESSIONS API
// =====================
export const sessionsApi = {
  create: async (data: {
    connectionId: string;
    scheduledDateTime: string;
    duration: number;
    whatLearning?: { skill: string; goals?: string };
    whatTeaching?: { skill: string; goals?: string };
    notes?: string;
  }): Promise<ApiResponse<Session>> => {
    return request<ApiResponse<Session>>('/sessions', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getSessions: async (params?: { 
    page?: number; 
    limit?: number; 
    status?: string 
  }): Promise<PaginatedResponse<Session>> => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.append('page', params.page.toString());
    if (params?.limit) searchParams.append('limit', params.limit.toString());
    if (params?.status) searchParams.append('status', params.status);
    
    const queryString = searchParams.toString();
    return request<PaginatedResponse<Session>>(`/sessions${queryString ? `?${queryString}` : ''}`);
  },

  getSession: async (sessionId: string): Promise<ApiResponse<Session>> => {
    return request<ApiResponse<Session>>(`/sessions/${sessionId}`);
  },

  getUpcoming: async (): Promise<PaginatedResponse<Session>> => {
    return request<PaginatedResponse<Session>>('/sessions/upcoming');
  },

  getHistory: async (params?: { page?: number; limit?: number }): Promise<PaginatedResponse<Session>> => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.append('page', params.page.toString());
    if (params?.limit) searchParams.append('limit', params.limit.toString());
    
    const queryString = searchParams.toString();
    return request<PaginatedResponse<Session>>(`/sessions/history${queryString ? `?${queryString}` : ''}`);
  },

  update: async (sessionId: string, data: Partial<Session>): Promise<ApiResponse<Session>> => {
    return request<ApiResponse<Session>>(`/sessions/${sessionId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  cancel: async (sessionId: string, reason?: string): Promise<ApiResponse<Session>> => {
    return request<ApiResponse<Session>>(`/sessions/${sessionId}/cancel`, {
      method: 'PUT',
      body: JSON.stringify({ reason }),
    });
  },

  complete: async (sessionId: string): Promise<ApiResponse<Session>> => {
    return request<ApiResponse<Session>>(`/sessions/${sessionId}/complete`, {
      method: 'PUT',
    });
  },

  start: async (sessionId: string): Promise<ApiResponse<Session>> => {
    return request<ApiResponse<Session>>(`/sessions/${sessionId}/start`, {
      method: 'PUT',
    });
  },

  getNeedsFeedback: async (): Promise<PaginatedResponse<Session & { userHasGivenFeedback: boolean }>> => {
    return request<PaginatedResponse<Session & { userHasGivenFeedback: boolean }>>('/sessions/needs-feedback');
  },
};

// =====================
// MESSAGES API
// =====================
export const messagesApi = {
  getMessages: async (connectionId: string, params?: { 
    page?: number; 
    limit?: number 
  }): Promise<PaginatedResponse<Message>> => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.append('page', params.page.toString());
    if (params?.limit) searchParams.append('limit', params.limit.toString());
    
    const queryString = searchParams.toString();
    return request<PaginatedResponse<Message>>(
      `/messages/${connectionId}${queryString ? `?${queryString}` : ''}`
    );
  },

  sendMessage: async (connectionId: string, content: string, type?: string): Promise<ApiResponse<Message>> => {
    return request<ApiResponse<Message>>('/messages', {
      method: 'POST',
      body: JSON.stringify({ connectionId, content, messageType: type }),
    });
  },

  markAsRead: async (messageId: string): Promise<ApiResponse<Message>> => {
    return request<ApiResponse<Message>>(`/messages/${messageId}/read`, {
      method: 'PUT',
    });
  },

  markAllAsRead: async (connectionId: string): Promise<ApiResponse<null>> => {
    return request<ApiResponse<null>>(`/messages/${connectionId}/read-all`, {
      method: 'PUT',
    });
  },

  getUnreadCount: async (): Promise<ApiResponse<{ total: number; byConnection: Record<string, number> }>> => {
    return request<ApiResponse<{ total: number; byConnection: Record<string, number> }>>('/messages/unread-count');
  },

  getRecentMessages: async (): Promise<ApiResponse<Message[]>> => {
    return request<ApiResponse<Message[]>>('/messages/recent');
  },

  editMessage: async (messageId: string, content: string): Promise<ApiResponse<Message>> => {
    return request<ApiResponse<Message>>(`/messages/${messageId}`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    });
  },

  deleteMessage: async (messageId: string): Promise<ApiResponse<null>> => {
    return request<ApiResponse<null>>(`/messages/${messageId}`, {
      method: 'DELETE',
    });
  },

  uploadAttachment: async (file: File): Promise<ApiResponse<{ url: string; filename: string }>> => {
    const formData = new FormData();
    formData.append('attachment', file);
    return uploadFile<ApiResponse<{ url: string; filename: string }>>('/messages/upload', formData);
  },
};

// =====================
// FEEDBACK API
// =====================
export const feedbackApi = {
  submit: async (data: {
    sessionId: string;
    ratings: {
      overall: number;
      teachingQuality?: number;
      communication?: number;
      reliability?: number;
      friendliness?: number;
    };
    writtenFeedback?: string;
    tags?: string[];
  }): Promise<ApiResponse<Feedback>> => {
    return request<ApiResponse<Feedback>>('/feedback', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getReceived: async (params?: { page?: number; limit?: number }): Promise<PaginatedResponse<Feedback>> => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.append('page', params.page.toString());
    if (params?.limit) searchParams.append('limit', params.limit.toString());
    
    const queryString = searchParams.toString();
    return request<PaginatedResponse<Feedback>>(`/feedback/received${queryString ? `?${queryString}` : ''}`);
  },

  getGiven: async (params?: { page?: number; limit?: number }): Promise<PaginatedResponse<Feedback>> => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.append('page', params.page.toString());
    if (params?.limit) searchParams.append('limit', params.limit.toString());
    
    const queryString = searchParams.toString();
    return request<PaginatedResponse<Feedback>>(`/feedback/given${queryString ? `?${queryString}` : ''}`);
  },

  getSessionFeedback: async (sessionId: string): Promise<ApiResponse<Feedback[]>> => {
    return request<ApiResponse<Feedback[]>>(`/feedback/session/${sessionId}`);
  },

  getStats: async (): Promise<ApiResponse<{
    averageRating: number;
    totalFeedback: number;
    ratingDistribution: Record<number, number>;
    topTags: { tag: string; count: number }[];
  }>> => {
    return request<ApiResponse<{
      averageRating: number;
      totalFeedback: number;
      ratingDistribution: Record<number, number>;
      topTags: { tag: string; count: number }[];
    }>>('/feedback/stats');
  },

  canSubmit: async (sessionId: string): Promise<ApiResponse<{ canSubmit: boolean; reason?: string }>> => {
    return request<ApiResponse<{ canSubmit: boolean; reason?: string }>>(`/feedback/can-submit/${sessionId}`);
  },

  respond: async (feedbackId: string, content: string): Promise<ApiResponse<Feedback>> => {
    return request<ApiResponse<Feedback>>(`/feedback/${feedbackId}/respond`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    });
  },

  getPublicFeedback: async (userId: string): Promise<PaginatedResponse<Feedback>> => {
    return request<PaginatedResponse<Feedback>>(`/users/${userId}/feedback`);
  },
};

// =====================
// NOTIFICATIONS API
// =====================
export const notificationsApi = {
  getNotifications: async (params?: { 
    page?: number; 
    limit?: number 
  }): Promise<PaginatedResponse<Notification>> => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.append('page', params.page.toString());
    if (params?.limit) searchParams.append('limit', params.limit.toString());
    
    const queryString = searchParams.toString();
    return request<PaginatedResponse<Notification>>(`/notifications${queryString ? `?${queryString}` : ''}`);
  },

  getUnreadCount: async (): Promise<ApiResponse<{ count: number }>> => {
    return request<ApiResponse<{ count: number }>>('/notifications/unread-count');
  },

  markAsRead: async (notificationId: string): Promise<ApiResponse<Notification>> => {
    return request<ApiResponse<Notification>>(`/notifications/${notificationId}/read`, {
      method: 'PUT',
    });
  },

  markAllAsRead: async (): Promise<ApiResponse<null>> => {
    return request<ApiResponse<null>>('/notifications/read-all', {
      method: 'PUT',
    });
  },

  delete: async (notificationId: string): Promise<ApiResponse<null>> => {
    return request<ApiResponse<null>>(`/notifications/${notificationId}`, {
      method: 'DELETE',
    });
  },

  deleteAll: async (): Promise<ApiResponse<null>> => {
    return request<ApiResponse<null>>('/notifications/all', {
      method: 'DELETE',
    });
  },

  getByType: async (type: Notification['type']): Promise<PaginatedResponse<Notification>> => {
    return request<PaginatedResponse<Notification>>(`/notifications/type/${type}`);
  },
};

// Export all APIs
export const api = {
  auth: authApi,
  users: usersApi,
  matches: matchesApi,
  connections: connectionsApi,
  sessions: sessionsApi,
  messages: messagesApi,
  feedback: feedbackApi,
  notifications: notificationsApi,
};

export default api;
