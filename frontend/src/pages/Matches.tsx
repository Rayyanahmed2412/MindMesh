import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { matchesApi, connectionsApi } from "@/services/api";
import type { Match } from "@/types";
import {
  Star,
  MapPin,
  Clock,
  Languages,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

const Matches = () => {
  const navigate = useNavigate();
  const [matches, setMatches] = useState<Match[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedMatch, setSelectedMatch] = useState<string | null>(null);
  const [connectedMatches, setConnectedMatches] = useState<Set<string>>(
    new Set()
  );
  const [connectingTo, setConnectingTo] = useState<string | null>(null);

  useEffect(() => {
    fetchMatches();
  }, []);

  const fetchMatches = async () => {
    try {
      setIsLoading(true);
      const response = await matchesApi.getMatches({ limit: 20 });
      if (response.data) {
        setMatches(response.data);
      }
    } catch (error) {
      console.error("Error fetching matches:", error);
      toast.error("Failed to load matches");
    } finally {
      setIsLoading(false);
    }
  };

  const handleConnect = async (userId: string, userName: string) => {
    try {
      setConnectingTo(userId);
      await connectionsApi.sendRequest(
        userId,
        `Hi! I'd love to connect and exchange skills with you.`
      );
      setConnectedMatches((prev) => new Set(prev).add(userId));
      setSelectedMatch(userName);
      toast.success("Connection request sent!");
    } catch (error) {
      console.error("Error sending connection:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to send connection request"
      );
    } finally {
      setConnectingTo(null);
    }
  };

  const closeDialog = () => {
    setSelectedMatch(null);
  };

  const getProficiencyColor = (proficiency?: string) => {
    switch (proficiency?.toLowerCase()) {
      case "expert":
        return "bg-primary/20 text-primary";
      case "advanced":
        return "bg-accent/30 text-accent-foreground";
      case "intermediate":
        return "bg-secondary/50 text-secondary-foreground";
      default:
        return "bg-muted text-muted-foreground";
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
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="container mx-auto px-4 py-8 flex items-center justify-center">
          <div className="text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
            <p className="text-muted-foreground">
              Finding your best matches...
            </p>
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
            Your Top Matches
          </h1>
          <p className="text-lg text-muted-foreground">
            Based on skill alignment, availability, and compatibility
          </p>
        </div>

        {/* Matches Grid */}
        {matches.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-lg text-muted-foreground">
              No matches found yet.
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              Try adding more skills to your profile to find better matches.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {matches.map((match) => {
              const user = match.user;
              const userId = user._id;
              return (
                <Card
                  key={userId}
                  className="flex flex-col hover:shadow-lg transition-shadow"
                >
                  <CardHeader>
                    <div className="flex items-start gap-4 mb-4">
                      <Avatar className="h-16 w-16">
                        <AvatarImage
                          src={user.profilePicture}
                          alt={user.name}
                        />
                        <AvatarFallback className="bg-primary text-primary-foreground text-xl">
                          {getInitials(user.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <h3 className="text-xl font-bold text-foreground mb-1">
                          {user.name}
                        </h3>
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Star className="h-4 w-4 fill-primary text-primary" />
                          <span className="font-medium">
                            {(
                              user.stats?.averageRating ||
                              (user as unknown as { averageRating?: number })
                                .averageRating ||
                              0
                            ).toFixed(1)}
                          </span>
                          <span>/5</span>
                        </div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold text-primary">
                          {Math.round(match.matchScore)}%
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Match
                        </div>
                      </div>
                    </div>

                    <p className="text-sm text-muted-foreground mb-4">
                      {user.bio || "No bio yet"}
                    </p>

                    {/* Match Basis */}
                    {match.matchDetails && (
                      <div className="flex flex-wrap gap-1 mb-4">
                        {match.matchDetails.skillsMatch?.canTeach
                          ?.slice(0, 2)
                          .map((skill, index) => (
                            <Badge
                              key={`teach-${index}`}
                              variant="secondary"
                              className="text-xs"
                            >
                              Can teach {skill}
                            </Badge>
                          ))}
                        {match.matchDetails.commonLanguages
                          ?.slice(0, 1)
                          .map((lang, index) => (
                            <Badge
                              key={`lang-${index}`}
                              variant="secondary"
                              className="text-xs"
                            >
                              Speaks {lang}
                            </Badge>
                          ))}
                      </div>
                    )}
                  </CardHeader>

                  <CardContent className="space-y-4 flex-1">
                    {/* Can Teach */}
                    <div>
                      <h4 className="text-sm font-semibold text-foreground mb-2">
                        Can Teach
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {user.skillsToTeach?.slice(0, 3).map((skill, index) => (
                          <Badge
                            key={index}
                            className={getProficiencyColor(skill.proficiency)}
                          >
                            {skill.skill}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    {/* Wants to Learn */}
                    <div>
                      <h4 className="text-sm font-semibold text-foreground mb-2">
                        Wants to Learn
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {user.skillsToLearn?.slice(0, 3).map((skill, index) => (
                          <Badge key={index} variant="outline">
                            {skill.skill}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    {/* Details */}
                    <div className="space-y-2 text-sm">
                      {user.preferences?.languages?.length > 0 && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Languages className="h-4 w-4" />
                          <span>{user.preferences.languages.join(", ")}</span>
                        </div>
                      )}
                      {user.preferences?.timezone && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <MapPin className="h-4 w-4" />
                          <span>{user.preferences.timezone}</span>
                        </div>
                      )}
                      {user.preferences?.availability?.length > 0 && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Clock className="h-4 w-4" />
                          <span>
                            {user.preferences.availability
                              .slice(0, 2)
                              .join(", ")}
                          </span>
                        </div>
                      )}
                    </div>
                  </CardContent>

                  <CardFooter className="pt-4">
                    {connectedMatches.has(userId) ? (
                      <Button
                        className="w-full"
                        variant="secondary"
                        onClick={() => navigate(`/dashboard`)}
                      >
                        <CheckCircle2 className="mr-2 h-4 w-4" />
                        Request Sent
                      </Button>
                    ) : (
                      <Button
                        className="w-full"
                        onClick={() => handleConnect(userId, user.name)}
                        disabled={connectingTo === userId}
                      >
                        {connectingTo === userId ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Connecting...
                          </>
                        ) : (
                          "Connect"
                        )}
                      </Button>
                    )}
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Connection Success Dialog */}
      <Dialog open={selectedMatch !== null} onOpenChange={closeDialog}>
        <DialogContent className="bg-card">
          <DialogHeader>
            <div className="flex justify-center mb-4">
              <CheckCircle2 className="h-16 w-16 text-primary" />
            </div>
            <DialogTitle className="text-center text-2xl">
              Connection Request Sent!
            </DialogTitle>
            <DialogDescription className="text-center text-base">
              Your request to connect with <strong>{selectedMatch}</strong> has
              been sent. They'll be notified shortly and can accept to start
              your learning exchange!
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 mt-4">
            <Button variant="outline" className="flex-1" onClick={closeDialog}>
              Browse More Matches
            </Button>
            <Button
              className="flex-1"
              onClick={() => {
                closeDialog();
                navigate("/dashboard");
              }}
            >
              Go to Dashboard
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Matches;
