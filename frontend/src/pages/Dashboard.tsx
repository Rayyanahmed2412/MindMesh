import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useUser } from "@/contexts/UserContext";
import { connectionsApi, sessionsApi } from "@/services/api";
import {
  Users,
  BookOpen,
  GraduationCap,
  Star,
  ArrowRight,
  Sparkles,
  Loader2,
  UserPlus,
  Check,
  X,
  MessageCircle,
  Calendar,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";

// Type for the user in pending connection from backend
interface PendingUser {
  _id: string;
  name: string;
  email: string;
  profilePicture?: string;
  skillsToTeach?: Array<{ skill: string; proficiency?: string }>;
  skillsToLearn?: Array<{ skill: string; currentLevel?: string }>;
  averageRating?: number;
}

// Type for pending connection from backend
interface PendingConnection {
  _id: string;
  from: PendingUser;
  matchScore?: number;
  matchBasis?: string;
  requestMessage?: string;
  createdAt: string;
}

// Type for accepted connection
interface AcceptedConnection {
  _id: string;
  otherUser: {
    _id: string;
    name: string;
    email: string;
    profilePicture?: string;
    skillsToTeach?: Array<{ skill: string; proficiency?: string }>;
  };
  matchScore?: number;
}

// Type for upcoming session
interface UpcomingSession {
  _id: string;
  scheduledDateTime: string;
  duration: number;
  participants: Array<{ _id: string; name: string; profilePicture?: string }>;
  status: string;
}

// Type for completed session needing feedback
interface CompletedSession {
  _id: string;
  scheduledDateTime: string;
  completedAt?: string;
  duration: number;
  participants: Array<{ _id: string; name: string; profilePicture?: string }>;
  status: string;
  userHasGivenFeedback: boolean;
}

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, isLoading, isAuthenticated } = useUser();
  const [pendingConnections, setPendingConnections] = useState<
    PendingConnection[]
  >([]);
  const [acceptedConnections, setAcceptedConnections] = useState<
    AcceptedConnection[]
  >([]);
  const [upcomingSessions, setUpcomingSessions] = useState<UpcomingSession[]>(
    []
  );
  const [completedSessions, setCompletedSessions] = useState<
    CompletedSession[]
  >([]);
  const [loadingConnections, setLoadingConnections] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate("/onboarding");
    }
  }, [isLoading, isAuthenticated, navigate]);

  useEffect(() => {
    const fetchPendingConnections = async () => {
      try {
        const response = await connectionsApi.getPendingRequests();
        if (response.data) {
          setPendingConnections(response.data);
        }
      } catch (error) {
        console.error("Error fetching pending connections:", error);
      } finally {
        setLoadingConnections(false);
      }
    };

    const fetchAcceptedConnections = async () => {
      try {
        const response = await connectionsApi.getConnections({
          status: "accepted",
          limit: 3,
        });
        if (response.data) {
          setAcceptedConnections(
            response.data as unknown as AcceptedConnection[]
          );
        }
      } catch (error) {
        console.error("Error fetching accepted connections:", error);
      }
    };

    const fetchUpcomingSessions = async () => {
      try {
        const response = await sessionsApi.getUpcoming();
        if (response.data) {
          setUpcomingSessions(
            response.data.slice(0, 3) as unknown as UpcomingSession[]
          );
        }
      } catch (error) {
        console.error("Error fetching upcoming sessions:", error);
      }
    };

    const fetchCompletedSessions = async () => {
      try {
        const response = await sessionsApi.getNeedsFeedback();
        if (response.data) {
          setCompletedSessions(response.data as unknown as CompletedSession[]);
        }
      } catch (error) {
        console.error("Error fetching completed sessions:", error);
      }
    };

    if (isAuthenticated) {
      fetchPendingConnections();
      fetchAcceptedConnections();
      fetchUpcomingSessions();
      fetchCompletedSessions();
    }
  }, [isAuthenticated]);

  const handleAcceptConnection = async (connectionId: string) => {
    try {
      setProcessingId(connectionId);
      await connectionsApi.acceptConnection(connectionId);
      setPendingConnections((prev) =>
        prev.filter((c) => c._id !== connectionId)
      );
      toast.success(
        "Connection accepted! Visit Connections to chat and schedule sessions."
      );
    } catch (error) {
      console.error("Error accepting connection:", error);
      toast.error("Failed to accept connection");
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectConnection = async (connectionId: string) => {
    try {
      setProcessingId(connectionId);
      await connectionsApi.rejectConnection(connectionId);
      setPendingConnections((prev) =>
        prev.filter((c) => c._id !== connectionId)
      );
      toast.success("Connection rejected");
    } catch (error) {
      console.error("Error rejecting connection:", error);
      toast.error("Failed to reject connection");
    } finally {
      setProcessingId(null);
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-muted-foreground">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const stats = [
    {
      icon: BookOpen,
      label: "Sessions Completed",
      value: user.stats?.sessionsCompleted || 0,
      color: "text-primary",
    },
    {
      icon: GraduationCap,
      label: "Skills Learning",
      value: user.stats?.skillsLearning || user.skillsToLearn?.length || 0,
      color: "text-accent-foreground",
    },
    {
      icon: Users,
      label: "Skills Teaching",
      value: user.stats?.skillsTeaching || user.skillsToTeach?.length || 0,
      color: "text-secondary-foreground",
    },
    {
      icon: Star,
      label: "Match Rating",
      value:
        (user.stats?.rating || user.stats?.averageRating || 0) > 0
          ? `${(user.stats?.rating || user.stats?.averageRating || 0).toFixed(
              1
            )}/5`
          : "New User",
      color: "text-primary",
    },
  ];

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <div className="container mx-auto px-4 py-8">
        {/* Welcome Section */}
        <div className="mb-8">
          <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-2">
            Welcome back, {user.name.split(" ")[0]}! 👋
          </h1>
          <p className="text-lg text-muted-foreground">
            Ready to continue your learning journey? Let's find your next skill
            exchange partner.
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 mb-8">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <Card key={stat.label} className="border-border">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {stat.label}
                  </CardTitle>
                  <Icon className={`h-4 w-4 ${stat.color}`} />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-foreground">
                    {stat.value}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Main Action Card */}
        <Card className="mb-8 border-primary/20 bg-gradient-to-br from-primary/5 to-accent/5">
          <CardContent className="p-8">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="h-6 w-6 text-primary" />
                  <h2 className="text-2xl font-bold text-foreground">
                    Find Your Perfect Learning Partner
                  </h2>
                </div>
                <p className="text-muted-foreground mb-4">
                  We've found amazing matches for you based on your skills,
                  interests, and availability. Start connecting with teachers
                  and learners who are perfect for your journey!
                </p>
                <Button
                  size="lg"
                  onClick={() => navigate("/matches")}
                  className="shadow-lg hover:shadow-xl transition-all"
                >
                  Browse Matches <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </div>
              <div className="hidden lg:block">
                <div className="h-32 w-32 rounded-full bg-primary/10 flex items-center justify-center">
                  <Users className="h-16 w-16 text-primary" />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Pending Connection Requests */}
        {pendingConnections.length > 0 && (
          <Card className="mb-8 border-accent/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-accent-foreground" />
                Pending Connection Requests ({pendingConnections.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {pendingConnections.map((connection) => {
                  const requester = connection.from;
                  const isProcessing = processingId === connection._id;
                  if (!requester) return null;
                  return (
                    <div
                      key={connection._id}
                      className="flex items-center justify-between p-4 rounded-lg bg-muted/50"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar className="h-12 w-12">
                          <AvatarImage
                            src={requester.profilePicture}
                            alt={requester.name}
                          />
                          <AvatarFallback className="bg-primary text-primary-foreground">
                            {getInitials(requester.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium text-foreground">
                            {requester.name}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {requester.skillsToTeach
                              ?.slice(0, 2)
                              .map((s: { skill: string }) => s.skill)
                              .join(", ") || "No skills listed"}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => handleAcceptConnection(connection._id)}
                          disabled={isProcessing}
                        >
                          {isProcessing ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <>
                              <Check className="h-4 w-4 mr-1" /> Accept
                            </>
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleRejectConnection(connection._id)}
                          disabled={isProcessing}
                        >
                          <X className="h-4 w-4 mr-1" /> Decline
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quick Actions - Upcoming Sessions & Active Connections */}
        <div className="grid gap-6 md:grid-cols-2 mb-8">
          {/* Upcoming Sessions */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-primary" />
                  Upcoming Sessions
                </CardTitle>
                {upcomingSessions.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate("/connections")}
                  >
                    View All
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {upcomingSessions.length > 0 ? (
                <div className="space-y-3">
                  {upcomingSessions.map((session) => {
                    const partner = session.participants.find(
                      (p) => p._id !== user?._id
                    );
                    const sessionDate = new Date(session.scheduledDateTime);
                    return (
                      <div
                        key={session._id}
                        className="flex items-center justify-between p-3 rounded-lg bg-muted/50 cursor-pointer hover:bg-muted transition-colors"
                        onClick={() => navigate(`/session/${session._id}`)}
                      >
                        <div className="flex items-center gap-3">
                          <Avatar className="h-10 w-10">
                            <AvatarImage
                              src={partner?.profilePicture}
                              alt={partner?.name}
                            />
                            <AvatarFallback className="bg-primary text-primary-foreground">
                              {partner?.name ? getInitials(partner.name) : "??"}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium text-foreground text-sm">
                              {partner?.name || "Unknown"}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {sessionDate.toLocaleDateString()} at{" "}
                              {sessionDate.toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-4">
                  <p className="text-sm text-muted-foreground mb-3">
                    No upcoming sessions
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate("/connections")}
                  >
                    Schedule a Session
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Active Connections */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <MessageCircle className="h-5 w-5 text-primary" />
                  Active Connections
                </CardTitle>
                {acceptedConnections.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate("/connections")}
                  >
                    View All
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {acceptedConnections.length > 0 ? (
                <div className="space-y-3">
                  {acceptedConnections.map((connection) => {
                    const other = connection.otherUser;
                    if (!other) return null;
                    return (
                      <div
                        key={connection._id}
                        className="flex items-center justify-between p-3 rounded-lg bg-muted/50 cursor-pointer hover:bg-muted transition-colors"
                        onClick={() => navigate("/connections")}
                      >
                        <div className="flex items-center gap-3">
                          <Avatar className="h-10 w-10">
                            <AvatarImage
                              src={other.profilePicture}
                              alt={other.name}
                            />
                            <AvatarFallback className="bg-primary text-primary-foreground">
                              {getInitials(other.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium text-foreground text-sm">
                              {other.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {other.skillsToTeach
                                ?.slice(0, 2)
                                .map((s) => s.skill)
                                .join(", ") || "No skills"}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-4">
                  <p className="text-sm text-muted-foreground mb-3">
                    No active connections yet
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate("/matches")}
                  >
                    Find Matches
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Completed Sessions Needing Feedback */}
        {completedSessions.length > 0 && (
          <Card className="mb-8 border-green-500/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
                Completed Sessions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {completedSessions.map((session) => {
                  const partner = session.participants.find(
                    (p) => p._id !== user?._id
                  );
                  const sessionDate = new Date(
                    session.completedAt || session.scheduledDateTime
                  );
                  return (
                    <div
                      key={session._id}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10">
                          <AvatarImage
                            src={partner?.profilePicture}
                            alt={partner?.name}
                          />
                          <AvatarFallback className="bg-green-100 text-green-700">
                            {partner?.name ? getInitials(partner.name) : "??"}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium text-foreground text-sm">
                            {partner?.name || "Unknown"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Completed {sessionDate.toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      {session.userHasGivenFeedback ? (
                        <span className="text-xs text-green-600 bg-green-100 px-2 py-1 rounded-full flex items-center gap-1">
                          <Check className="h-3 w-3" />
                          Feedback Given
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() => navigate(`/feedback/${session._id}`)}
                        >
                          Give Feedback
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Profile Summary */}
        <div className="grid gap-6 md:grid-cols-2">
          {/* Skills I Can Teach */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <GraduationCap className="h-5 w-5 text-primary" />
                Skills I Can Teach
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {user.skillsToTeach?.length > 0 ? (
                  user.skillsToTeach.map((skill, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                    >
                      <span className="font-medium text-foreground">
                        {skill.skill}
                      </span>
                      <span className="text-sm text-muted-foreground px-2 py-1 rounded-md bg-background">
                        {skill.proficiency || "Not set"}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-muted-foreground text-sm">
                    No teaching skills added yet.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Skills I Want to Learn */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-primary" />
                Skills I Want to Learn
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {user.skillsToLearn?.length > 0 ? (
                  user.skillsToLearn.map((skill, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                    >
                      <span className="font-medium text-foreground">
                        {skill.skill}
                      </span>
                      <span className="text-sm text-muted-foreground px-2 py-1 rounded-md bg-background">
                        {skill.currentLevel || "Not set"}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-muted-foreground text-sm">
                    No learning skills added yet.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Getting Started Tips */}
        {(user.stats?.sessionsCompleted || 0) === 0 && (
          <Card className="mt-6 border-accent/30 bg-accent/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-accent-foreground" />
                Getting Started Tips
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-accent-foreground font-bold">1.</span>
                  <span>
                    Browse your matches and connect with someone who shares your
                    learning interests
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-accent-foreground font-bold">2.</span>
                  <span>
                    Schedule your first session at a time that works for both of
                    you
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-accent-foreground font-bold">3.</span>
                  <span>
                    Exchange skills fairly - teach for 30 minutes, learn for 30
                    minutes
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-accent-foreground font-bold">4.</span>
                  <span>
                    Leave feedback after each session to help build a strong
                    community
                  </span>
                </li>
              </ul>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
