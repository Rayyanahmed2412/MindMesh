import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  useCallback,
} from "react";
import { authApi, socketService } from "@/services";
import type { User as ApiUser, Skill } from "@/types";

// Re-export types for backward compatibility
export type { Skill };

// Extended User type for frontend compatibility
export interface User {
  _id?: string;
  name: string;
  email: string;
  bio?: string;
  avatar?: string;
  profilePicture?: string;
  skillsToTeach: Skill[];
  skillsToLearn: Skill[];
  preferences: {
    availability: string[];
    timezone: string;
    languages: string[];
    sessionLength?: string;
    preferredSessionLength?: number;
  };
  stats: {
    sessionsCompleted: number;
    skillsLearning: number;
    skillsTeaching: number;
    rating: number;
    averageRating?: number;
    totalRatings?: number;
  };
}

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  error: string | null;
}

interface RegisterData {
  name: string;
  email: string;
  password: string;
  bio?: string;
  skillsToTeach?: Array<{ skill: string; proficiency: string }>;
  skillsToLearn?: Array<{ skill: string; currentLevel: string }>;
  preferences?: {
    availability?: string[];
    timezone?: string;
    languages?: string[];
    preferredSessionLength?: number;
  };
}

interface UserContextType extends AuthState {
  // Auth methods
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => Promise<void>;

  // User methods
  setUser: (user: User) => void;
  updateUser: (updates: Partial<User>) => void;
  refreshUser: () => Promise<void>;

  // Error handling
  clearError: () => void;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

// Helper to transform API user to frontend user
const transformUser = (apiUser: ApiUser): User => ({
  _id: apiUser._id,
  name: apiUser.name,
  email: apiUser.email,
  bio: apiUser.bio || "",
  avatar: apiUser.profilePicture,
  profilePicture: apiUser.profilePicture,
  skillsToTeach: apiUser.skillsToTeach,
  skillsToLearn: apiUser.skillsToLearn,
  preferences: {
    availability: apiUser.preferences?.availability || [],
    timezone: apiUser.preferences?.timezone || "",
    languages: apiUser.preferences?.languages || [],
    sessionLength:
      apiUser.preferences?.preferredSessionLength?.toString() || "60",
    preferredSessionLength: apiUser.preferences?.preferredSessionLength,
  },
  stats: {
    sessionsCompleted: apiUser.stats?.sessionsCompleted || 0,
    skillsLearning:
      apiUser.stats?.skillsLearning || apiUser.skillsToLearn?.length || 0,
    skillsTeaching:
      apiUser.stats?.skillsTeaching || apiUser.skillsToTeach?.length || 0,
    rating: apiUser.stats?.averageRating || 0,
    averageRating: apiUser.stats?.averageRating,
    totalRatings: apiUser.stats?.totalRatings,
  },
});

export const UserProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<AuthState>({
    user: null,
    isLoading: true,
    isAuthenticated: false,
    error: null,
  });

  // Check for existing session on mount
  useEffect(() => {
    const initAuth = async () => {
      if (authApi.isAuthenticated()) {
        try {
          const response = await authApi.getMe();
          if (response.success && response.data) {
            setState({
              user: transformUser(response.data),
              isLoading: false,
              isAuthenticated: true,
              error: null,
            });
            // Connect socket after auth
            socketService.connect().catch(console.error);
          } else {
            // Token is invalid
            authApi.removeToken();
            setState({
              user: null,
              isLoading: false,
              isAuthenticated: false,
              error: null,
            });
          }
        } catch (error) {
          console.error("Auth init error:", error);
          authApi.removeToken();
          setState({
            user: null,
            isLoading: false,
            isAuthenticated: false,
            error: null,
          });
        }
      } else {
        setState((prev) => ({ ...prev, isLoading: false }));
      }
    };

    initAuth();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setState((prev) => ({ ...prev, isLoading: true, error: null }));
    try {
      const response = await authApi.login({ email, password });
      const userData = response.data;
      if (!userData) {
        throw new Error("No user data received");
      }
      setState({
        user: transformUser(userData),
        isLoading: false,
        isAuthenticated: true,
        error: null,
      });
      // Connect socket after login
      socketService.connect().catch(console.error);
    } catch (error) {
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: error instanceof Error ? error.message : "Login failed",
      }));
      throw error;
    }
  }, []);

  const register = useCallback(async (data: RegisterData) => {
    setState((prev) => ({ ...prev, isLoading: true, error: null }));
    try {
      // Transform preferences to match backend format
      const transformedData = {
        name: data.name,
        email: data.email,
        password: data.password,
        bio: data.bio,
        skillsToTeach: data.skillsToTeach,
        skillsToLearn: data.skillsToLearn,
        preferences: data.preferences
          ? {
              availability: data.preferences.availability,
              timezone: data.preferences.timezone,
              languages: data.preferences.languages,
              preferredSessionLength: data.preferences.preferredSessionLength,
            }
          : undefined,
      };

      const response = await authApi.register(transformedData);
      const userData = response.data;
      if (!userData) {
        throw new Error("No user data received");
      }
      setState({
        user: transformUser(userData),
        isLoading: false,
        isAuthenticated: true,
        error: null,
      });
      // Connect socket after registration
      socketService.connect().catch(console.error);
    } catch (error) {
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: error instanceof Error ? error.message : "Registration failed",
      }));
      throw error;
    }
  }, []);

  const logout = useCallback(async () => {
    setState((prev) => ({ ...prev, isLoading: true }));
    try {
      await authApi.logout();
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      socketService.disconnect();
      setState({
        user: null,
        isLoading: false,
        isAuthenticated: false,
        error: null,
      });
    }
  }, []);

  const setUser = useCallback((user: User) => {
    setState((prev) => ({
      ...prev,
      user,
      isAuthenticated: true,
    }));
  }, []);

  const updateUser = useCallback((updates: Partial<User>) => {
    setState((prev) => ({
      ...prev,
      user: prev.user ? { ...prev.user, ...updates } : null,
    }));
  }, []);

  const refreshUser = useCallback(async () => {
    if (!authApi.isAuthenticated()) return;

    try {
      const response = await authApi.getMe();
      if (response.success && response.data) {
        setState((prev) => ({
          ...prev,
          user: transformUser(response.data),
        }));
      }
    } catch (error) {
      console.error("Refresh user error:", error);
    }
  }, []);

  const clearError = useCallback(() => {
    setState((prev) => ({ ...prev, error: null }));
  }, []);

  return (
    <UserContext.Provider
      value={{
        ...state,
        login,
        register,
        logout,
        setUser,
        updateUser,
        refreshUser,
        clearError,
      }}
    >
      {children}
    </UserContext.Provider>
  );
};

export const useUser = () => {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error("useUser must be used within a UserProvider");
  }
  return context;
};

export const useAuth = useUser; // Alias for clearer intent
