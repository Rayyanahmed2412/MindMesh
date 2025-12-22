import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Calendar, Video, Send, Loader2 } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { useUser } from "@/contexts/UserContext";
import { sessionsApi, messagesApi } from "@/services/api";
import { socketService } from "@/services/socket";
import type { Session as SessionType, Message } from "@/types";

interface DisplayMessage {
  id: string;
  sender: string;
  avatar: string;
  content: string;
  timestamp: string;
  isUser: boolean;
}

const Session = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useUser();
  const [session, setSession] = useState<SessionType | null>(null);
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Redirect if not authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    }
  }, [isAuthenticated, navigate]);

  // Fetch session data
  useEffect(() => {
    const fetchSession = async () => {
      if (!id) return;

      try {
        setIsLoading(true);
        const response = await sessionsApi.getSession(id);
        setSession(response.data);

        // Fetch messages for this session's connection
        if (response.data?.connection) {
          const connectionId =
            typeof response.data.connection === "string"
              ? response.data.connection
              : response.data.connection._id;
          const messagesResponse = await messagesApi.getMessages(connectionId);
          const formattedMessages = (messagesResponse.data || []).map(
            (msg: Message) => ({
              id: msg._id,
              sender: msg.sender._id === user?._id ? "You" : msg.sender.name,
              avatar:
                msg.sender._id === user?._id
                  ? "YO"
                  : msg.sender.name.substring(0, 2).toUpperCase(),
              content: msg.content,
              timestamp: formatTimestamp(msg.createdAt),
              isUser: msg.sender._id === user?._id,
            })
          );
          setMessages(formattedMessages);
        }
      } catch (error) {
        console.error("Error fetching session:", error);
        toast.error("Failed to load session");
      } finally {
        setIsLoading(false);
      }
    };

    fetchSession();
  }, [id, user?._id]);

  // Connect to socket for real-time messaging
  useEffect(() => {
    if (!session) return;

    const connectionId =
      typeof session.connection === "string"
        ? session.connection
        : session.connection?._id;

    if (!connectionId) return;

    // Connect to socket
    socketService.connect().then(() => {
      // Join the conversation for this connection
      socketService.joinConversation(connectionId);
    });

    // Listen for new messages from OTHER users only
    const unsubscribeNewMessage = socketService.on<Message>(
      "new_message",
      (message: Message) => {
        if (message.connection === connectionId) {
          // Only add messages from other users (our messages are already added optimistically)
          if (message.sender._id !== user?._id) {
            const displayMsg: DisplayMessage = {
              id: message._id,
              sender: message.sender.name,
              avatar: message.sender.name.substring(0, 2).toUpperCase(),
              content: message.content,
              timestamp: formatTimestamp(message.createdAt),
              isUser: false,
            };
            setMessages((prev) => {
              // Avoid duplicates
              if (prev.some((m) => m.id === displayMsg.id)) {
                return prev;
              }
              return [...prev, displayMsg];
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

    return () => {
      unsubscribeNewMessage();
      unsubscribeTyping();
      if (connectionId) {
        socketService.leaveConversation(connectionId);
      }
    };
  }, [session, user?._id]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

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

  const getPartner = () => {
    if (!session || !user) return null;
    return session.participants.find((p) => p._id !== user._id);
  };

  const getSkillToLearn = () => {
    if (!session || !user) return "N/A";
    // Handle different backend response structures
    // The whatLearning/whatTeaching are from session creator's perspective
    // If current user created the session, they're learning whatLearning
    // If current user didn't create, they're learning what the creator was teaching
    const isCreator =
      session.createdBy === user._id ||
      (typeof session.createdBy === "object" &&
        session.createdBy?._id === user._id);

    if (isCreator) {
      if (session.whatLearning?.skill) return session.whatLearning.skill;
      if (session.skillToLearn) return session.skillToLearn;
    } else {
      // Partner's learning is creator's teaching
      if (session.whatTeaching?.skill) return session.whatTeaching.skill;
      if (session.skillToTeach) return session.skillToTeach;
    }
    return "N/A";
  };

  const getSkillToTeach = () => {
    if (!session || !user) return "N/A";
    const isCreator =
      session.createdBy === user._id ||
      (typeof session.createdBy === "object" &&
        session.createdBy?._id === user._id);

    if (isCreator) {
      if (session.whatTeaching?.skill) return session.whatTeaching.skill;
      if (session.skillToTeach) return session.skillToTeach;
    } else {
      // Partner's teaching is creator's learning
      if (session.whatLearning?.skill) return session.whatLearning.skill;
      if (session.skillToLearn) return session.skillToLearn;
    }
    return "N/A";
  };

  const getScheduledDate = () => {
    if (!session) return new Date();
    return new Date(session.scheduledAt || session.scheduledDateTime);
  };

  const getMeetingLink = () => {
    if (!session) return null;
    return session.meetingLink || session.videoCallLink || null;
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !session) return;

    const connectionId =
      typeof session.connection === "string"
        ? session.connection
        : session.connection?._id;

    if (!connectionId) {
      toast.error("Connection not found");
      return;
    }

    const tempId = `temp-${Date.now()}`;
    const tempMessage: DisplayMessage = {
      id: tempId,
      sender: "You",
      avatar: "YO",
      content: newMessage,
      timestamp: "Just now",
      isUser: true,
    };

    // Optimistically add message to UI
    setMessages((prev) => [...prev, tempMessage]);
    const messageContent = newMessage;
    setNewMessage("");

    try {
      setIsSending(true);
      const response = await messagesApi.sendMessage(
        connectionId,
        messageContent
      );

      if (response.data) {
        // Replace temp message with real message
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempId
              ? {
                  id: response.data!._id,
                  sender: "You",
                  avatar: "YO",
                  content: response.data!.content,
                  timestamp: formatTimestamp(response.data!.createdAt),
                  isUser: true,
                }
              : m
          )
        );
      }
    } catch (error) {
      console.error("Error sending message:", error);
      // Remove optimistic message on error
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setNewMessage(messageContent);
      toast.error("Failed to send message");
    } finally {
      setIsSending(false);
    }
  };

  const handleTyping = () => {
    if (!session) return;
    const connectionId =
      typeof session.connection === "string"
        ? session.connection
        : session.connection?._id;
    if (connectionId) {
      socketService.startTyping(connectionId);
    }
  };

  const handleCompleteSession = async () => {
    if (!id) return;

    try {
      setIsCompleting(true);
      await sessionsApi.complete(id);
      toast.success("Session completed! Now leave feedback.");
      navigate(`/feedback/${id}`);
    } catch (error) {
      console.error("Error completing session:", error);
      toast.error("Failed to complete session");
    } finally {
      setIsCompleting(false);
    }
  };

  const partner = getPartner();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="flex items-center justify-center h-[60vh]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (!session || !partner) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="container mx-auto px-4 py-8 text-center">
          <h1 className="text-2xl font-bold">Session not found</h1>
          <Button className="mt-4" onClick={() => navigate("/dashboard")}>
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <div className="container mx-auto px-4 py-8">
        {/* Session Header */}
        <div className="mb-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16">
                <AvatarFallback className="bg-primary text-primary-foreground text-xl">
                  {partner.name.substring(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div>
                <h1 className="text-2xl md:text-3xl font-bold text-foreground">
                  {partner.name}
                </h1>
                <p className="text-muted-foreground">
                  Learning {getSkillToLearn()} • Teaching {getSkillToTeach()}
                </p>
              </div>
            </div>
            <Badge
              className={`w-fit ${
                session.status === "scheduled"
                  ? "bg-accent text-accent-foreground"
                  : session.status === "completed"
                  ? "bg-green-100 text-green-800"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {session.status.charAt(0).toUpperCase() + session.status.slice(1)}
            </Badge>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Chat Area */}
          <div className="lg:col-span-2">
            <Card className="flex flex-col h-[600px]">
              <CardHeader className="border-b border-border">
                <CardTitle>Messages</CardTitle>
              </CardHeader>

              <ScrollArea className="flex-1 p-4" ref={scrollRef}>
                <div className="space-y-4">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex gap-3 ${
                        message.isUser ? "flex-row-reverse" : "flex-row"
                      }`}
                    >
                      <Avatar className="h-10 w-10 shrink-0">
                        <AvatarFallback
                          className={
                            message.isUser
                              ? "bg-secondary text-secondary-foreground"
                              : "bg-primary text-primary-foreground"
                          }
                        >
                          {message.avatar}
                        </AvatarFallback>
                      </Avatar>
                      <div
                        className={`flex flex-col max-w-[70%] ${
                          message.isUser ? "items-end" : "items-start"
                        }`}
                      >
                        <div
                          className={`rounded-2xl px-4 py-3 ${
                            message.isUser
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted"
                          }`}
                        >
                          <p className="text-sm">{message.content}</p>
                        </div>
                        <span className="text-xs text-muted-foreground mt-1">
                          {message.timestamp}
                        </span>
                      </div>
                    </div>
                  ))}
                  {isTyping && (
                    <div className="flex gap-3">
                      <Avatar className="h-10 w-10 shrink-0">
                        <AvatarFallback className="bg-primary text-primary-foreground">
                          {partner.name.substring(0, 2).toUpperCase()}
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
                    disabled={isSending}
                  />
                  <Button
                    onClick={handleSendMessage}
                    size="icon"
                    disabled={isSending}
                  >
                    {isSending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            </Card>
          </div>

          {/* Session Info Sidebar */}
          <div className="space-y-6">
            {/* Next Session */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-primary" />
                  Session Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <div className="text-sm text-muted-foreground mb-1">
                    Date & Time
                  </div>
                  <div className="font-semibold text-foreground">
                    {getScheduledDate().toLocaleDateString("en-US", {
                      weekday: "long",
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground mb-1">
                    Duration
                  </div>
                  <div className="font-semibold text-foreground">
                    {session.duration} minutes
                  </div>
                </div>
                {getMeetingLink() && (
                  <Button
                    className="w-full"
                    variant="outline"
                    onClick={() => window.open(getMeetingLink()!, "_blank")}
                  >
                    <Video className="mr-2 h-4 w-4" />
                    Join Video Call
                  </Button>
                )}
              </CardContent>
            </Card>

            {/* Learning Exchange */}
            <Card>
              <CardHeader>
                <CardTitle>Learning Exchange</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="text-sm text-muted-foreground mb-2">
                    You're Learning
                  </div>
                  <Badge className="bg-primary/20 text-primary">
                    {getSkillToLearn()}
                  </Badge>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground mb-2">
                    You're Teaching
                  </div>
                  <Badge className="bg-accent/30 text-accent-foreground">
                    {getSkillToTeach()}
                  </Badge>
                </div>
              </CardContent>
            </Card>

            {/* Session Actions */}
            <Card>
              <CardHeader>
                <CardTitle>Session Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {(session.status === "scheduled" ||
                  session.status === "in-progress") && (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={handleCompleteSession}
                    disabled={isCompleting}
                  >
                    {isCompleting ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Completing...
                      </>
                    ) : (
                      "Complete & Give Feedback"
                    )}
                  </Button>
                )}
                {session.status === "completed" && (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => navigate(`/feedback/${id}`)}
                  >
                    Give Feedback
                  </Button>
                )}
                <Button
                  variant="ghost"
                  className="w-full text-muted-foreground"
                  onClick={() => toast.info("Reschedule feature coming soon!")}
                >
                  Reschedule Session
                </Button>
              </CardContent>
            </Card>

            {/* Partner Details */}
            <Card>
              <CardHeader>
                <CardTitle>About {partner.name}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  {partner.bio || "No bio available"}
                </p>
                <div>
                  <div className="text-sm text-muted-foreground mb-1">
                    Can Teach
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {partner.skillsToTeach &&
                    partner.skillsToTeach.length > 0 ? (
                      partner.skillsToTeach.map((skill) => (
                        <Badge
                          key={skill.skill}
                          variant="secondary"
                          className="text-xs"
                        >
                          {skill.skill}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        No skills listed
                      </span>
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground mb-1">
                    Wants to Learn
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {partner.skillsToLearn &&
                    partner.skillsToLearn.length > 0 ? (
                      partner.skillsToLearn.map((skill) => (
                        <Badge
                          key={skill.skill}
                          variant="outline"
                          className="text-xs"
                        >
                          {skill.skill}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs text-muted-foreground">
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
    </div>
  );
};

export default Session;
