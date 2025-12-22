import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useUser } from "@/contexts/UserContext";
import { connectionsApi } from "@/services/api";
import { MessageCircle, Loader2, ChevronRight } from "lucide-react";
import { toast } from "sonner";

// Types
interface ConnectionUser {
  _id: string;
  name: string;
  email: string;
  profilePicture?: string;
  skillsToTeach?: Array<{ skill: string; proficiency?: string }>;
  skillsToLearn?: Array<{ skill: string; currentLevel?: string }>;
  averageRating?: number;
}

interface AcceptedConnection {
  _id: string;
  otherUser: ConnectionUser;
  status: string;
  matchScore?: number;
  createdAt: string;
  acceptedAt?: string;
}

const Connections = () => {
  const navigate = useNavigate();
  const { user, isLoading: userLoading, isAuthenticated } = useUser();
  const [connections, setConnections] = useState<AcceptedConnection[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!userLoading && !isAuthenticated) {
      navigate("/login");
    }
  }, [userLoading, isAuthenticated, navigate]);

  useEffect(() => {
    const fetchConnections = async () => {
      try {
        setIsLoading(true);
        const response = await connectionsApi.getConnections({
          status: "accepted",
        });
        if (response.data) {
          setConnections(response.data as unknown as AcceptedConnection[]);
        }
      } catch (error) {
        console.error("Error fetching connections:", error);
        toast.error("Failed to load connections");
      } finally {
        setIsLoading(false);
      }
    };

    if (isAuthenticated) {
      fetchConnections();
    }
  }, [isAuthenticated]);

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  if (userLoading || isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="flex items-center justify-center h-[60vh]">
          <div className="text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
            <p className="text-muted-foreground">Loading your connections...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-2">
            My Connections
          </h1>
          <p className="text-lg text-muted-foreground">
            Chat with your connections and schedule learning sessions
          </p>
        </div>

        {/* Connections Grid */}
        {connections.length === 0 ? (
          <Card className="p-8 text-center">
            <div className="text-muted-foreground mb-4">
              <MessageCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="text-lg">No connections yet</p>
              <p className="text-sm mt-2">
                Find matches and send connection requests to start learning!
              </p>
            </div>
            <Button onClick={() => navigate("/matches")}>Find Matches</Button>
          </Card>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {connections.map((connection) => {
              const otherUser = connection.otherUser;
              if (!otherUser) return null;

              return (
                <Link
                  key={connection._id}
                  to={`/connection/${connection._id}`}
                  className="block"
                >
                  <Card className="flex flex-col h-full hover:shadow-lg transition-shadow cursor-pointer group">
                    <CardHeader>
                      <div className="flex items-start gap-4">
                        <Avatar className="h-14 w-14">
                          <AvatarImage
                            src={otherUser.profilePicture}
                            alt={otherUser.name}
                          />
                          <AvatarFallback className="bg-primary text-primary-foreground text-lg">
                            {getInitials(otherUser.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <CardTitle className="text-lg group-hover:text-primary transition-colors">
                            {otherUser.name}
                          </CardTitle>
                          <p className="text-sm text-muted-foreground mt-1">
                            {otherUser.skillsToTeach
                              ?.slice(0, 2)
                              .map((s) => s.skill)
                              .join(", ") || "No skills listed"}
                          </p>
                          {connection.matchScore && (
                            <Badge variant="secondary" className="mt-2">
                              {Math.round(connection.matchScore)}% Match
                            </Badge>
                          )}
                        </div>
                        <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                      </div>
                    </CardHeader>
                    <CardContent className="flex-1 flex flex-col justify-end">
                      <p className="text-sm text-muted-foreground">
                        Click to chat, schedule, or start a session
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Connections;
