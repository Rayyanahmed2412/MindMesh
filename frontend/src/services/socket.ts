import { io, Socket } from 'socket.io-client';
import type { Message, Notification } from '@/types';
import { authApi } from './api';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

type SocketEventCallback<T> = (data: T) => void;

interface TypingData {
  connectionId: string;
  userId: string;
  userName: string;
}

interface MessagesReadData {
  connectionId: string;
  messageIds: string[];
  readBy: string;
}

interface CallData {
  connectionId: string;
  callerId?: string;
  callerName?: string;
  callerPicture?: string;
  type?: 'video' | 'audio';
  acceptedBy?: string;
  rejectedBy?: string;
  endedBy?: string;
}

interface WebRTCData {
  connectionId: string;
  offer?: RTCSessionDescriptionInit;
  answer?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
  fromUserId: string;
}

class SocketService {
  private socket: Socket | null = null;
  private isConnecting: boolean = false;
  private reconnectAttempts: number = 0;
  private maxReconnectAttempts: number = 5;
  private listeners: Map<string, Set<SocketEventCallback<unknown>>> = new Map();

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.socket?.connected) {
        resolve();
        return;
      }

      if (this.isConnecting) {
        // Wait for existing connection attempt
        const checkConnection = setInterval(() => {
          if (this.socket?.connected) {
            clearInterval(checkConnection);
            resolve();
          }
        }, 100);
        return;
      }

      const token = authApi.getToken();
      if (!token) {
        reject(new Error('No authentication token'));
        return;
      }

      this.isConnecting = true;

      this.socket = io(SOCKET_URL, {
        auth: { token },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: this.maxReconnectAttempts,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
      });

      this.socket.on('connect', () => {
        console.log('Socket connected');
        this.isConnecting = false;
        this.reconnectAttempts = 0;
        resolve();
      });

      this.socket.on('connect_error', (error) => {
        console.error('Socket connection error:', error);
        this.isConnecting = false;
        this.reconnectAttempts++;
        
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
          reject(error);
        }
      });

      this.socket.on('disconnect', (reason) => {
        console.log('Socket disconnected:', reason);
        this.notifyListeners('disconnect', { reason });
      });

      this.socket.on('error', (error) => {
        console.error('Socket error:', error);
        this.notifyListeners('error', error);
      });

      // Set up event listeners
      this.setupEventListeners();
    });
  }

  private setupEventListeners(): void {
    if (!this.socket) return;

    // Message events
    this.socket.on('new_message', (data: { message: Message }) => {
      this.notifyListeners('new_message', data.message);
    });

    this.socket.on('messages_read', (data: MessagesReadData) => {
      this.notifyListeners('messages_read', data);
    });

    // Typing events
    this.socket.on('user_typing', (data: TypingData) => {
      this.notifyListeners('user_typing', data);
    });

    this.socket.on('user_stopped_typing', (data: Omit<TypingData, 'userName'>) => {
      this.notifyListeners('user_stopped_typing', data);
    });

    // Notification events
    this.socket.on('notification', (data: Notification) => {
      this.notifyListeners('notification', data);
    });

    // Online status events
    this.socket.on('user_online', (data: { userId: string }) => {
      this.notifyListeners('user_online', data);
    });

    this.socket.on('user_offline', (data: { userId: string }) => {
      this.notifyListeners('user_offline', data);
    });

    this.socket.on('online_users', (users: string[]) => {
      this.notifyListeners('online_users', users);
    });

    // Conversation events
    this.socket.on('joined_conversation', (data: { connectionId: string }) => {
      this.notifyListeners('joined_conversation', data);
    });

    this.socket.on('left_conversation', (data: { connectionId: string }) => {
      this.notifyListeners('left_conversation', data);
    });

    // Message sent confirmation
    this.socket.on('message_sent', (data: { tempId: string; messageId: string }) => {
      this.notifyListeners('message_sent', data);
    });

    // Call events
    this.socket.on('call_incoming', (data: CallData) => {
      this.notifyListeners('call_incoming', data);
    });

    this.socket.on('call_accepted', (data: CallData) => {
      this.notifyListeners('call_accepted', data);
    });

    this.socket.on('call_rejected', (data: CallData) => {
      this.notifyListeners('call_rejected', data);
    });

    this.socket.on('call_ended', (data: CallData) => {
      this.notifyListeners('call_ended', data);
    });

    this.socket.on('call_failed', (data: { message: string }) => {
      this.notifyListeners('call_failed', data);
    });

    // WebRTC events
    this.socket.on('webrtc_offer', (data: WebRTCData) => {
      this.notifyListeners('webrtc_offer', data);
    });

    this.socket.on('webrtc_answer', (data: WebRTCData) => {
      this.notifyListeners('webrtc_answer', data);
    });

    this.socket.on('webrtc_ice_candidate', (data: WebRTCData) => {
      this.notifyListeners('webrtc_ice_candidate', data);
    });
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.listeners.clear();
  }

  // Conversation methods
  joinConversation(connectionId: string): void {
    this.socket?.emit('join_conversation', connectionId);
  }

  leaveConversation(connectionId: string): void {
    this.socket?.emit('leave_conversation', connectionId);
  }

  // Message methods
  sendMessage(data: {
    connectionId: string;
    content: string;
    type?: string;
    attachments?: { filename: string; url: string; type: string; size: number }[];
    tempId?: string;
  }): void {
    this.socket?.emit('send_message', data);
  }

  markMessagesAsRead(connectionId: string, messageIds: string[]): void {
    this.socket?.emit('mark_read', { connectionId, messageIds });
  }

  // Typing methods
  startTyping(connectionId: string): void {
    this.socket?.emit('typing_start', { connectionId });
  }

  stopTyping(connectionId: string): void {
    this.socket?.emit('typing_stop', { connectionId });
  }

  // Call methods
  initiateCall(connectionId: string, type: 'video' | 'audio' = 'video'): void {
    this.socket?.emit('call_initiate', { connectionId, type });
  }

  acceptCall(connectionId: string, callerId: string): void {
    this.socket?.emit('call_accept', { connectionId, callerId });
  }

  rejectCall(connectionId: string, callerId: string): void {
    this.socket?.emit('call_reject', { connectionId, callerId });
  }

  endCall(connectionId: string): void {
    this.socket?.emit('call_end', { connectionId });
  }

  // WebRTC signaling
  sendWebRTCOffer(connectionId: string, offer: RTCSessionDescriptionInit): void {
    this.socket?.emit('webrtc_offer', { connectionId, offer });
  }

  sendWebRTCAnswer(connectionId: string, answer: RTCSessionDescriptionInit): void {
    this.socket?.emit('webrtc_answer', { connectionId, answer });
  }

  sendICECandidate(connectionId: string, candidate: RTCIceCandidateInit): void {
    this.socket?.emit('webrtc_ice_candidate', { connectionId, candidate });
  }

  // Event subscription methods
  on<T>(event: string, callback: SocketEventCallback<T>): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback as SocketEventCallback<unknown>);

    // Return unsubscribe function
    return () => {
      this.listeners.get(event)?.delete(callback as SocketEventCallback<unknown>);
    };
  }

  off(event: string, callback?: SocketEventCallback<unknown>): void {
    if (callback) {
      this.listeners.get(event)?.delete(callback);
    } else {
      this.listeners.delete(event);
    }
  }

  private notifyListeners(event: string, data: unknown): void {
    this.listeners.get(event)?.forEach((callback) => {
      try {
        callback(data);
      } catch (error) {
        console.error(`Error in socket event listener for ${event}:`, error);
      }
    });
  }

  // Utility methods
  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }

  getSocketId(): string | undefined {
    return this.socket?.id;
  }
}

// Export singleton instance
export const socketService = new SocketService();
export default socketService;
