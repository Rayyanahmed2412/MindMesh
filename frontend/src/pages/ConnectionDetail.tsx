import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useUser } from "@/contexts/UserContext";
import { connectionsApi, sessionsApi, messagesApi } from "@/services/api";
import { socketService } from "@/services/socket";
import {
  MessageCircle,
  Calendar,
  Loader2,
  Send,
  Video,
  Clock,
  Play,
  ExternalLink,
  ArrowLeft,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import type { Message, Session } from "@/types";

// Types
interface ConnectionUser {
  _id: string;
  name: string;
  email: string;
  profilePicture?: string;
  skillsToTeach?: Array<{ skill: string; proficiency?: string }>;
  skillsToLearn?: Array<{ skill: string; currentLevel?: string }>;
  averageRating?: number;
  bio?: string;
}

interface ConnectionDetails {
  _id: string;
  otherUser: ConnectionUser;
  status: string;
  matchScore?: number;
  createdAt: string;
  acceptedAt?: string;
}

interface ChatMessage {
  _id: string;
  content: string;
  sender: { _id: string; name: string };
  createdAt: string;
}

const ConnectionDetail = () => {
  const { connectionId } = useParams();
  const navigate = useNavigate();
  const { user, isLoading: userLoading, isAuthenticated } = useUser();

  // Connection state
  const [connection, setConnection] = useState<ConnectionDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Session state
  const [activeSessions, setActiveSessions] = useState<Session[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);

  // Schedule session dialog state
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [sessionDate, setSessionDate] = useState("");
  const [sessionTime, setSessionTime] = useState("");
  const [sessionDuration, setSessionDuration] = useState("60");
  const [sessionNotes, setSessionNotes] = useState("");
  const [scheduleMeetingLink, setScheduleMeetingLink] = useState("");
  const [scheduleSkillTeaching, setScheduleSkillTeaching] = useState("");
  const [scheduleSkillLearning, setScheduleSkillLearning] = useState("");
  const [creatingSession, setCreatingSession] = useState(false);

  // Start session dialog state
  const [startSessionOpen, setStartSessionOpen] = useState(false);
  const [meetingLink, setMeetingLink] = useState("");
  const [instantDuration, setInstantDuration] = useState("60");
  const [instantSkillTeaching, setInstantSkillTeaching] = useState("");
  const [instantSkillLearning, setInstantSkillLearning] = useState("");
  const [startingSession, setStartingSession] = useState(false);

  useEffect(() => {
    if (!userLoading && !isAuthenticated) {
      navigate("/login");
    }
  }, [userLoading, isAuthenticated, navigate]);

  // Fetch connection details
  useEffect(() => {
    const fetchConnection = async () => {
      if (!connectionId) return;

      try {
        setIsLoading(true);
        const response = await connectionsApi.getConnection(connectionId);
        if (response.data) {
          // The backend already transforms the response with otherUser
          const connData = response.data as unknown as {
            _id: string;
            otherUser: ConnectionUser;
            status: string;
            matchScore?: number;
            createdAt: string;
            acceptedAt?: string;
          };

          if (connData.otherUser) {
            setConnection({
              _id: connData._id,
              otherUser: connData.otherUser,
              status: connData.status,
              matchScore: connData.matchScore,
              createdAt: connData.createdAt,
              acceptedAt: connData.acceptedAt,
            });
          }
        }
      } catch (error) {
        console.error("Error fetching connection:", error);
        toast.error("Failed to load connection details");
        navigate("/connections");
      } finally {
        setIsLoading(false);
      }
    };

    if (isAuthenticated && user) {
      fetchConnection();
    }
  }, [connectionId, isAuthenticated, user, navigate]);

  // Fetch messages
  useEffect(() => {
    const fetchMessages = async () => {
      if (!connectionId) return;

      try {
        setLoadingMessages(true);
        const response = await messagesApi.getMessages(connectionId);
        if (response.data) {
          setMessages(response.data as unknown as ChatMessage[]);
        }
      } catch (error) {
        console.error("Error fetching messages:", error);
      } finally {
        setLoadingMessages(false);
      }
    };

    if (connection) {
      fetchMessages();
    }
  }, [connectionId, connection]);

  // Fetch active sessions for this connection
  useEffect(() => {
    const fetchSessions = async () => {
      if (!connectionId) return;

      try {
        setLoadingSessions(true);
        // Fetch both scheduled and in-progress sessions
        const [scheduledResponse, inProgressResponse] = await Promise.all([
          sessionsApi.getSessions({ status: "scheduled" }),
          sessionsApi.getSessions({ status: "in-progress" }),
        ]);

        const allSessions = [
          ...(scheduledResponse.data || []),
          ...(inProgressResponse.data || []),
        ];

        // Filter sessions for this connection
        const connectionSessions = allSessions.filter((session) => {
          const sessConnId =
            typeof session.connection === "string"
              ? session.connection
              : session.connection?._id;
          return sessConnId === connectionId;
        });
        setActiveSessions(connectionSessions);
      } catch (error) {
        console.error("Error fetching sessions:", error);
      } finally {
        setLoadingSessions(false);
      }
    };

    if (connection) {
      fetchSessions();
    }
  }, [connectionId, connection]);

  // Socket connection for real-time messaging
  useEffect(() => {
    if (!connectionId || !connection) return;

    // Connect to socket
    socketService.connect().then(() => {
      socketService.joinConversation(connectionId);
    });

    // Listen for new messages from OTHER users only
    const unsubscribeNewMessage = socketService.on<Message>(
      "new_message",
      (message: Message) => {
        if (message.connection === connectionId) {
          // Only add messages from other users (our messages are already added optimistically)
          if (message.sender._id !== user?._id) {
            const chatMsg: ChatMessage = {
              _id: message._id,
              content: message.content,
              sender: {
                _id: message.sender._id,
                name: message.sender.name,
              },
              createdAt: message.createdAt,
            };
            setMessages((prev) => {
              // Avoid duplicates
              if (prev.some((m) => m._id === chatMsg._id)) {
                return prev;
              }
              return [...prev, chatMsg];
            });
          }
        }
      }
    );

    // Listen for typing indicator
    const unsubscribeTyping = socketService.on<{
      connectionId: string;
      userId: string;
    }>(
      "user_typing",
      ({ connectionId: typingConnId, userId: typingUserId }) => {
        if (typingConnId === connectionId && typingUserId !== user?._id) {
          setIsTyping(true);
          setTimeout(() => setIsTyping(false), 3000);
        }
      }
    );

    // Listen for session created events
    const unsubscribeSessionCreated = socketService.on<{ session: Session }>(
      "session_created",
      ({ session }) => {
        const sessConnId =
          typeof session.connection === "string"
            ? session.connection
            : session.connection?._id;
        if (sessConnId === connectionId) {
          setActiveSessions((prev) => {
            // Avoid duplicates
            if (prev.some((s) => s._id === session._id)) {
              return prev;
            }
            return [...prev, session];
          });
          toast.info("A new session has been scheduled!");
        }
      }
    );

    // Listen for session updated events (e.g., meeting link added)
    const unsubscribeSessionUpdated = socketService.on<{ session: Session }>(
      "session_updated",
      ({ session }) => {
        const sessConnId =
          typeof session.connection === "string"
            ? session.connection
            : session.connection?._id;
        if (sessConnId === connectionId) {
          setActiveSessions((prev) =>
            prev.map((s) => (s._id === session._id ? session : s))
          );
          if (session.videoCallLink) {
            toast.info("A meeting link has been added to the session!");
          }
        }
      }
    );

    return () => {
      unsubscribeNewMessage();
      unsubscribeTyping();
      unsubscribeSessionCreated();
      unsubscribeSessionUpdated();
      socketService.leaveConversation(connectionId);
    };
  }, [connectionId, connection, user?._id]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !connectionId) return;

    const tempId = `temp-${Date.now()}`;
    const tempMessage: ChatMessage = {
      _id: tempId,
      content: newMessage,
      sender: { _id: user?._id || "", name: user?.name || "" },
      createdAt: new Date().toISOString(),
    };

    // Optimistically add message to UI
    setMessages((prev) => [...prev, tempMessage]);
    const messageContent = newMessage;
    setNewMessage("");

    try {
      setSendingMessage(true);

      // Send via HTTP API which will also emit via Socket.IO
      const response = await messagesApi.sendMessage(
        connectionId,
        messageContent
      );

      if (response.data) {
        // Replace temp message with real message
        setMessages((prev) =>
          prev.map((m) =>
            m._id === tempId
              ? {
                  _id: response.data!._id,
                  content: response.data!.content,
                  sender: {
                    _id: response.data!.sender._id,
                    name: response.data!.sender.name,
                  },
                  createdAt: response.data!.createdAt,
                }
              : m
          )
        );
      }
    } catch (error) {
      console.error("Error sending message:", error);
      // Remove optimistic message on error
      setMessages((prev) => prev.filter((m) => m._id !== tempId));
      setNewMessage(messageContent);
      toast.error("Failed to send message");
    } finally {
      setSendingMessage(false);
    }
  };

  const handleTyping = () => {
    if (connectionId) {
      socketService.startTyping(connectionId);
    }
  };

  const openScheduleDialog = () => {
    setScheduleOpen(true);
    // Set default date to tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    setSessionDate(tomorrow.toISOString().split("T")[0]);
    setSessionTime("14:00");
    // Set default skills based on match
    if (user && connection?.otherUser) {
      // Default: I'm learning what they can teach
      const theirSkill = connection.otherUser.skillsToTeach?.[0]?.skill || "";
      const mySkill = user.skillsToTeach?.[0]?.skill || "";
      setScheduleSkillLearning(theirSkill);
      setScheduleSkillTeaching(mySkill);
    }
  };

  const closeScheduleDialog = () => {
    setScheduleOpen(false);
    setSessionDate("");
    setSessionTime("");
    setSessionDuration("60");
    setSessionNotes("");
    setScheduleMeetingLink("");
    setScheduleSkillTeaching("");
    setScheduleSkillLearning("");
  };

  const handleScheduleSession = async () => {
    if (!connection || !sessionDate || !sessionTime) {
      toast.error("Please fill in all required fields");
      return;
    }

    if (!scheduleSkillTeaching || !scheduleSkillLearning) {
      toast.error("Please select skills you will teach and learn");
      return;
    }

    if (!scheduleMeetingLink.trim()) {
      toast.error("Please provide a meeting link");
      return;
    }

    // Validate URL
    try {
      new URL(scheduleMeetingLink);
    } catch {
      toast.error("Please enter a valid meeting URL");
      return;
    }

    try {
      setCreatingSession(true);
      const scheduledDateTime = new Date(
        `${sessionDate}T${sessionTime}`
      ).toISOString();

      const response = await sessionsApi.create({
        connectionId: connection._id,
        scheduledDateTime,
        duration: parseInt(sessionDuration),
        notes: sessionNotes,
        whatTeaching: { skill: scheduleSkillTeaching },
        whatLearning: { skill: scheduleSkillLearning },
      });

      if (response.data) {
        // Update the session with the meeting link
        await sessionsApi.update(response.data._id, {
          videoCallLink: scheduleMeetingLink,
        });

        toast.success("Session scheduled successfully!");
        closeScheduleDialog();
        // Add to active sessions with the meeting link
        setActiveSessions((prev) => [
          ...prev,
          { ...response.data!, videoCallLink: scheduleMeetingLink },
        ]);
      }
    } catch (error) {
      console.error("Error creating session:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to schedule session"
      );
    } finally {
      setCreatingSession(false);
    }
  };

  const openStartSessionDialog = () => {
    setStartSessionOpen(true);
    setMeetingLink("");
    setInstantDuration("60");
    // Set default skills based on match
    if (user && connection?.otherUser) {
      const theirSkill = connection.otherUser.skillsToTeach?.[0]?.skill || "";
      const mySkill = user.skillsToTeach?.[0]?.skill || "";
      setInstantSkillLearning(theirSkill);
      setInstantSkillTeaching(mySkill);
    }
  };

  const closeStartSessionDialog = () => {
    setStartSessionOpen(false);
    setMeetingLink("");
    setInstantDuration("60");
    setInstantSkillTeaching("");
    setInstantSkillLearning("");
  };

  const handleStartSession = async () => {
    if (!connection) return;

    if (!meetingLink.trim()) {
      toast.error("Please provide a meeting link");
      return;
    }

    if (!instantSkillTeaching || !instantSkillLearning) {
      toast.error("Please select skills you will teach and learn");
      return;
    }

    // Validate URL
    try {
      new URL(meetingLink);
    } catch {
      toast.error("Please enter a valid URL");
      return;
    }

    try {
      setStartingSession(true);

      // Create an immediate session (schedule 1 minute in future to pass validation)
      const now = new Date();
      const scheduledTime = new Date(now.getTime() + 60000); // 1 minute from now
      const response = await sessionsApi.create({
        connectionId: connection._id,
        scheduledDateTime: scheduledTime.toISOString(),
        duration: parseInt(instantDuration),
        notes: `Immediate session started at ${now.toLocaleTimeString()}`,
        whatTeaching: { skill: instantSkillTeaching },
        whatLearning: { skill: instantSkillLearning },
      });

      if (response.data) {
        // Update the session with the meeting link and status
        await sessionsApi.update(response.data._id, {
          videoCallLink: meetingLink,
          status: "in-progress",
        });

        toast.success("Session started! Opening meeting link...");
        closeStartSessionDialog();

        // Open the meeting link in a new tab
        window.open(meetingLink, "_blank");

        // Refresh sessions
        setActiveSessions((prev) => [
          ...prev,
          {
            ...response.data!,
            videoCallLink: meetingLink,
            status: "in-progress",
            whatTeaching: {
              skill: instantSkillTeaching,
              user: user?._id || "",
            },
            whatLearning: {
              skill: instantSkillLearning,
              user: user?._id || "",
            },
          },
        ]);
      }
    } catch (error) {
      console.error("Error starting session:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to start session"
      );
    } finally {
      setStartingSession(false);
    }
  };

  const formatTimestamp = (date: string) => {
    const now = new Date();
    const msgDate = new Date(date);
    const diffMs = now.getTime() - msgDate.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
    return msgDate.toLocaleDateString();
  };

  if (userLoading || isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="flex items-center justify-center h-[60vh]">
          <div className="text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
            <p className="text-muted-foreground">Loading connection...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!connection) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="container mx-auto px-4 py-8 text-center">
          <h1 className="text-2xl font-bold">Connection not found</h1>
          <Button className="mt-4" onClick={() => navigate("/connections")}>
            Back to Connections
          </Button>
        </div>
      </div>
    );
  }

  const otherUser = connection.otherUser;

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <div className="container mx-auto px-4 py-8">
        {/* Back button and header */}
        <div className="mb-6">
          <Button
            variant="ghost"
            onClick={() => navigate("/connections")}
            className="mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Connections
          </Button>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16">
                <AvatarImage
                  src={otherUser.profilePicture}
                  alt={otherUser.name}
                />
                <AvatarFallback className="bg-primary text-primary-foreground text-xl">
                  {getInitials(otherUser.name)}
                </AvatarFallback>
              </Avatar>
              <div>
                <h1 className="text-2xl md:text-3xl font-bold text-foreground">
                  {otherUser.name}
                </h1>
                <p className="text-muted-foreground">
                  {otherUser.skillsToTeach
                    ?.slice(0, 3)
                    .map((s) => s.skill)
                    .join(", ") || "No skills listed"}
                </p>
                {connection.matchScore && (
                  <Badge variant="secondary" className="mt-1">
                    {Math.round(connection.matchScore)}% Match
                  </Badge>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={openScheduleDialog}>
                <Calendar className="h-4 w-4 mr-2" />
                Schedule Session
              </Button>
              <Button onClick={openStartSessionDialog}>
                <Play className="h-4 w-4 mr-2" />
                Start Session Now
              </Button>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Chat Area - Takes 2 columns */}
          <div className="lg:col-span-2">
            <Card className="flex flex-col h-[600px]">
              <CardHeader className="border-b border-border">
                <CardTitle className="flex items-center gap-2">
                  <MessageCircle className="h-5 w-5" />
                  Messages
                </CardTitle>
              </CardHeader>

              <ScrollArea className="flex-1 p-4" ref={scrollRef}>
                {loadingMessages ? (
                  <div className="flex items-center justify-center h-full">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex items-center justify-center h-full text-muted-foreground">
                    <p>No messages yet. Start the conversation!</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {messages.map((msg) => {
                      const isUser = msg.sender._id === user?._id;
                      return (
                        <div
                          key={msg._id}
                          className={`flex gap-3 ${
                            isUser ? "flex-row-reverse" : "flex-row"
                          }`}
                        >
                          <Avatar className="h-10 w-10 shrink-0">
                            <AvatarFallback
                              className={
                                isUser
                                  ? "bg-secondary text-secondary-foreground"
                                  : "bg-primary text-primary-foreground"
                              }
                            >
                              {isUser
                                ? getInitials(user?.name || "")
                                : getInitials(msg.sender.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div
                            className={`flex flex-col max-w-[70%] ${
                              isUser ? "items-end" : "items-start"
                            }`}
                          >
                            <div
                              className={`rounded-2xl px-4 py-3 ${
                                isUser
                                  ? "bg-primary text-primary-foreground"
                                  : "bg-muted"
                              }`}
                            >
                              <p className="text-sm">{msg.content}</p>
                            </div>
                            <span className="text-xs text-muted-foreground mt-1">
                              {formatTimestamp(msg.createdAt)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                    {isTyping && (
                      <div className="flex gap-3">
                        <Avatar className="h-10 w-10 shrink-0">
                          <AvatarFallback className="bg-primary text-primary-foreground">
                            {getInitials(otherUser.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="bg-muted rounded-2xl px-4 py-3">
                          <p className="text-sm text-muted-foreground">
                            typing...
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </ScrollArea>

              <div className="p-4 border-t border-border">
                <div className="flex gap-2">
                  <Input
                    placeholder="Type your message..."
                    value={newMessage}
                    onChange={(e) => {
                      setNewMessage(e.target.value);
                      handleTyping();
                    }}
                    onKeyPress={(e) => e.key === "Enter" && handleSendMessage()}
                    disabled={sendingMessage}
                  />
                  <Button
                    onClick={handleSendMessage}
                    size="icon"
                    disabled={sendingMessage || !newMessage.trim()}
                  >
                    {sendingMessage ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            </Card>
          </div>

          {/* Sidebar - Sessions and User Info */}
          <div className="space-y-6">
            {/* Active Sessions */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Video className="h-5 w-5 text-primary" />
                  Sessions
                </CardTitle>
              </CardHeader>
              <CardContent>
                {loadingSessions ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="h-5 w-5 animate-spin" />
                  </div>
                ) : activeSessions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No scheduled sessions. Schedule one above!
                  </p>
                ) : (
                  <div className="space-y-3">
                    {activeSessions.map((session) => {
                      const sessionDate = new Date(session.scheduledDateTime);
                      const isCreator = session.participants?.some(
                        (p) => p._id === user?._id
                      );
                      const hasVideoLink = session.videoCallLink;

                      return (
                        <div
                          key={session._id}
                          className="p-3 border rounded-lg space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <Badge
                              variant={
                                session.status === "in-progress"
                                  ? "default"
                                  : "secondary"
                              }
                            >
                              {session.status === "in-progress"
                                ? "In Progress"
                                : "Scheduled"}
                            </Badge>
                            <span className="text-xs text-muted-foreground">
                              {session.duration} min
                            </span>
                          </div>
                          <div className="text-sm">
                            <p className="font-medium">
                              {sessionDate.toLocaleDateString("en-US", {
                                weekday: "short",
                                month: "short",
                                day: "numeric",
                              })}
                            </p>
                            <p className="text-muted-foreground">
                              {sessionDate.toLocaleTimeString("en-US", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                          </div>
                          {/* Show skills being exchanged */}
                          {(session.whatTeaching?.skill ||
                            session.whatLearning?.skill) && (
                            <div className="text-xs space-y-1">
                              {session.whatTeaching?.skill && (
                                <p className="text-muted-foreground">
                                  Teaching:{" "}
                                  <span className="font-medium text-foreground">
                                    {session.whatTeaching.skill}
                                  </span>
                                </p>
                              )}
                              {session.whatLearning?.skill && (
                                <p className="text-muted-foreground">
                                  Learning:{" "}
                                  <span className="font-medium text-foreground">
                                    {session.whatLearning.skill}
                                  </span>
                                </p>
                              )}
                            </div>
                          )}
                          {hasVideoLink && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full"
                              onClick={() =>
                                window.open(session.videoCallLink, "_blank")
                              }
                            >
                              <ExternalLink className="h-4 w-4 mr-2" />
                              Join Video Session
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            className="w-full"
                            onClick={() => navigate(`/session/${session._id}`)}
                          >
                            View Details
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Partner Details */}
            <Card>
              <CardHeader>
                <CardTitle>About {otherUser.name}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {otherUser.bio && (
                  <p className="text-sm text-muted-foreground">
                    {otherUser.bio}
                  </p>
                )}
                <div>
                  <div className="text-sm font-medium mb-2">Can Teach</div>
                  <div className="flex flex-wrap gap-1">
                    {otherUser.skillsToTeach?.map((skill) => (
                      <Badge key={skill.skill} variant="secondary">
                        {skill.skill}
                      </Badge>
                    )) || (
                      <span className="text-sm text-muted-foreground">
                        No skills listed
                      </span>
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-medium mb-2">Wants to Learn</div>
                  <div className="flex flex-wrap gap-1">
                    {otherUser.skillsToLearn?.map((skill) => (
                      <Badge key={skill.skill} variant="outline">
                        {skill.skill}
                      </Badge>
                    )) || (
                      <span className="text-sm text-muted-foreground">
                        No skills listed
                      </span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Schedule Session Dialog */}
      <Dialog
        open={scheduleOpen}
        onOpenChange={(open) => !open && closeScheduleDialog()}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <Calendar className="h-5 w-5" />
              Schedule a Session
            </DialogTitle>
            <DialogDescription>
              Schedule a learning session with {otherUser.name}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="date">Date</Label>
                <Input
                  id="date"
                  type="date"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  min={new Date().toISOString().split("T")[0]}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="time">Time</Label>
                <Input
                  id="time"
                  type="time"
                  value={sessionTime}
                  onChange={(e) => setSessionTime(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="duration">Duration</Label>
              <select
                id="duration"
                value={sessionDuration}
                onChange={(e) => setSessionDuration(e.target.value)}
                className="w-full h-10 px-3 rounded-md border border-input bg-background"
              >
                <option value="30">30 minutes</option>
                <option value="45">45 minutes</option>
                <option value="60">1 hour</option>
                <option value="90">1.5 hours</option>
                <option value="120">2 hours</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="skillTeaching">Skill You'll Teach</Label>
                <select
                  id="skillTeaching"
                  value={scheduleSkillTeaching}
                  onChange={(e) => setScheduleSkillTeaching(e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background"
                >
                  <option value="">Select a skill...</option>
                  {user?.skillsToTeach?.map((skill) => (
                    <option key={skill.skill} value={skill.skill}>
                      {skill.skill}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="skillLearning">Skill You'll Learn</Label>
                <select
                  id="skillLearning"
                  value={scheduleSkillLearning}
                  onChange={(e) => setScheduleSkillLearning(e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background"
                >
                  <option value="">Select a skill...</option>
                  {otherUser.skillsToTeach?.map((skill) => (
                    <option key={skill.skill} value={skill.skill}>
                      {skill.skill}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="scheduleMeetingLink">Meeting Link</Label>
              <Input
                id="scheduleMeetingLink"
                type="url"
                placeholder="https://meet.google.com/... or https://zoom.us/..."
                value={scheduleMeetingLink}
                onChange={(e) => setScheduleMeetingLink(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Create a meeting in your preferred video platform and paste the
                link
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes (optional)</Label>
              <Textarea
                id="notes"
                placeholder="What would you like to cover in this session?"
                value={sessionNotes}
                onChange={(e) => setSessionNotes(e.target.value)}
                rows={2}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={closeScheduleDialog}>
              Cancel
            </Button>
            <Button onClick={handleScheduleSession} disabled={creatingSession}>
              {creatingSession ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Calendar className="h-4 w-4 mr-2" />
                  Schedule Session
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Start Session Dialog */}
      <Dialog
        open={startSessionOpen}
        onOpenChange={(open) => !open && closeStartSessionDialog()}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <Video className="h-5 w-5" />
              Start a Session Now
            </DialogTitle>
            <DialogDescription>
              Start an immediate session with {otherUser.name}. Fill in the
              details below.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="instantSkillTeaching">Skill You'll Teach</Label>
                <select
                  id="instantSkillTeaching"
                  value={instantSkillTeaching}
                  onChange={(e) => setInstantSkillTeaching(e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background"
                >
                  <option value="">Select a skill...</option>
                  {user?.skillsToTeach?.map((skill) => (
                    <option key={skill.skill} value={skill.skill}>
                      {skill.skill}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="instantSkillLearning">Skill You'll Learn</Label>
                <select
                  id="instantSkillLearning"
                  value={instantSkillLearning}
                  onChange={(e) => setInstantSkillLearning(e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background"
                >
                  <option value="">Select a skill...</option>
                  {otherUser.skillsToTeach?.map((skill) => (
                    <option key={skill.skill} value={skill.skill}>
                      {skill.skill}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="instantDuration">Duration</Label>
              <select
                id="instantDuration"
                value={instantDuration}
                onChange={(e) => setInstantDuration(e.target.value)}
                className="w-full h-10 px-3 rounded-md border border-input bg-background"
              >
                <option value="30">30 minutes</option>
                <option value="45">45 minutes</option>
                <option value="60">1 hour</option>
                <option value="90">1.5 hours</option>
                <option value="120">2 hours</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="meetingLink">Meeting Link</Label>
              <Input
                id="meetingLink"
                type="url"
                placeholder="https://meet.google.com/... or https://zoom.us/..."
                value={meetingLink}
                onChange={(e) => setMeetingLink(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Create a meeting in your preferred video platform and paste the
                link here
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={closeStartSessionDialog}>
              Cancel
            </Button>
            <Button
              onClick={handleStartSession}
              disabled={
                startingSession ||
                !meetingLink.trim() ||
                !instantSkillTeaching ||
                !instantSkillLearning
              }
            >
              {startingSession ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Starting...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 mr-2" />
                  Start Session
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ConnectionDetail;
