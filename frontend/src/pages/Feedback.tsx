import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Star, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useUser } from "@/contexts/UserContext";
import { sessionsApi, feedbackApi } from "@/services/api";
import type { Session } from "@/types";

const Feedback = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useUser();
  const [submitted, setSubmitted] = useState(false);
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Redirect if not authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    }
  }, [isAuthenticated, navigate]);

  // Fetch session data and check if feedback already given
  useEffect(() => {
    const fetchSession = async () => {
      if (!id) return;

      try {
        setIsLoading(true);

        // First check if user can submit feedback
        const canSubmitResponse = await feedbackApi.canSubmit(id);
        if (!canSubmitResponse.data?.canSubmit) {
          if (canSubmitResponse.data?.reason === "Already submitted feedback") {
            setAlreadySubmitted(true);
          }
          // Still fetch session to show details
        }

        const response = await sessionsApi.getSession(id);

        // If session is not completed, complete it first
        if (response.data && response.data.status !== "completed") {
          try {
            await sessionsApi.complete(id);
            // Refetch to get updated session
            const updatedResponse = await sessionsApi.getSession(id);
            setSession(updatedResponse.data);
          } catch (completeError) {
            console.error("Error completing session:", completeError);
            // Still try to set the session even if completion failed
            setSession(response.data);
          }
        } else {
          setSession(response.data);
        }
      } catch (error) {
        console.error("Error fetching session:", error);
        toast.error("Failed to load session");
        navigate("/dashboard");
      } finally {
        setIsLoading(false);
      }
    };

    fetchSession();
  }, [id, navigate]);

  const [ratings, setRatings] = useState({
    overall: 0,
    teaching: 0,
    communication: 0,
    reliability: 0,
    friendliness: 0,
    wouldAgain: 0,
  });

  const [feedback, setFeedback] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  const quickTags = [
    "Great Explainer",
    "Patient",
    "Well-Prepared",
    "Engaging",
    "Helpful Resources",
    "Punctual",
    "Friendly",
    "Expert Knowledge",
  ];

  const getPartner = () => {
    if (!session || !user) return null;
    return session.participants.find((p) => p._id !== user._id);
  };

  const partner = getPartner();

  const getSkillToLearn = () => {
    if (!session) return "N/A";
    if (session.skillToLearn) return session.skillToLearn;
    if (session.whatLearning?.skill) return session.whatLearning.skill;
    return "N/A";
  };

  const getSkillToTeach = () => {
    if (!session) return "N/A";
    if (session.skillToTeach) return session.skillToTeach;
    if (session.whatTeaching?.skill) return session.whatTeaching.skill;
    return "N/A";
  };

  const getScheduledDate = () => {
    if (!session) return new Date();
    return new Date(session.scheduledAt || session.scheduledDateTime);
  };

  const RatingRow = ({
    label,
    value,
    onChange,
  }: {
    label: string;
    value: number;
    onChange: (rating: number) => void;
  }) => {
    return (
      <div className="space-y-2">
        <Label className="text-sm font-medium">{label}</Label>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => onChange(star)}
              className="transition-transform hover:scale-110 focus:outline-none"
            >
              <Star
                className={`h-8 w-8 ${
                  star <= value
                    ? "fill-primary text-primary"
                    : "text-muted-foreground"
                }`}
              />
            </button>
          ))}
        </div>
      </div>
    );
  };

  const toggleTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      setSelectedTags(selectedTags.filter((t) => t !== tag));
    } else {
      setSelectedTags([...selectedTags, tag]);
    }
  };

  const handleSubmit = async () => {
    if (ratings.overall === 0) {
      toast.error("Please provide an overall rating");
      return;
    }

    if (!session || !partner) {
      toast.error("Session data not found");
      return;
    }

    try {
      setIsSubmitting(true);

      await feedbackApi.submit({
        sessionId: session._id,
        ratings: {
          overall: ratings.overall,
          teachingQuality: ratings.teaching,
          communication: ratings.communication,
          reliability: ratings.reliability,
          friendliness: ratings.friendliness,
        },
        writtenFeedback: feedback,
        tags: selectedTags,
      });

      setSubmitted(true);

      setTimeout(() => {
        navigate("/dashboard");
      }, 2500);
    } catch (error: unknown) {
      console.error("Error submitting feedback:", error);
      // Try to get specific error message from backend
      if (error && typeof error === "object" && "message" in error) {
        toast.error(String((error as { message: string }).message));
      } else {
        toast.error("Failed to submit feedback");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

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

  if (alreadySubmitted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <div className="mb-6 flex justify-center">
            <CheckCircle2 className="h-20 w-20 text-green-500" />
          </div>
          <h1 className="text-3xl font-bold text-foreground mb-4">
            Feedback Already Submitted
          </h1>
          <p className="text-lg text-muted-foreground mb-4">
            You've already shared your feedback for this session with{" "}
            {partner.name}.
          </p>
          <Button onClick={() => navigate("/dashboard")}>
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <div className="mb-6 flex justify-center">
            <CheckCircle2 className="h-20 w-20 text-primary animate-in zoom-in-50 duration-300" />
          </div>
          <h1 className="text-3xl font-bold text-foreground mb-4">
            Thank You for Your Feedback!
          </h1>
          <p className="text-lg text-muted-foreground mb-2">
            Your input helps build a better learning community for everyone.
          </p>
          <p className="text-sm text-muted-foreground">
            Redirecting to dashboard...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <div className="container mx-auto px-4 py-8 max-w-3xl">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-4 mb-4">
            <Avatar className="h-16 w-16">
              <AvatarFallback className="bg-primary text-primary-foreground text-xl">
                {partner.name.substring(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-foreground">
                How was your session with {partner.name}?
              </h1>
              <p className="text-muted-foreground">
                {getScheduledDate().toLocaleDateString()} • {getSkillToLearn()}{" "}
                & {getSkillToTeach()} Exchange
              </p>
            </div>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Share Your Experience</CardTitle>
          </CardHeader>
          <CardContent className="space-y-8">
            {/* Overall Rating */}
            <div className="pb-6 border-b border-border">
              <RatingRow
                label="Overall Experience"
                value={ratings.overall}
                onChange={(rating) =>
                  setRatings({ ...ratings, overall: rating })
                }
              />
            </div>

            {/* Category Ratings */}
            <div className="space-y-6">
              <h3 className="font-semibold text-foreground mb-4">
                Rate Specific Aspects
              </h3>

              <RatingRow
                label="Teaching Quality"
                value={ratings.teaching}
                onChange={(rating) =>
                  setRatings({ ...ratings, teaching: rating })
                }
              />

              <RatingRow
                label="Communication"
                value={ratings.communication}
                onChange={(rating) =>
                  setRatings({ ...ratings, communication: rating })
                }
              />

              <RatingRow
                label="Reliability & Punctuality"
                value={ratings.reliability}
                onChange={(rating) =>
                  setRatings({ ...ratings, reliability: rating })
                }
              />

              <RatingRow
                label="Friendliness"
                value={ratings.friendliness}
                onChange={(rating) =>
                  setRatings({ ...ratings, friendliness: rating })
                }
              />

              <RatingRow
                label="Would Learn/Teach Again"
                value={ratings.wouldAgain}
                onChange={(rating) =>
                  setRatings({ ...ratings, wouldAgain: rating })
                }
              />
            </div>

            {/* Quick Tags */}
            <div className="space-y-3">
              <Label className="text-sm font-medium">Quick Feedback Tags</Label>
              <div className="flex flex-wrap gap-2">
                {quickTags.map((tag) => (
                  <Badge
                    key={tag}
                    variant={selectedTags.includes(tag) ? "default" : "outline"}
                    className="cursor-pointer transition-colors hover:bg-primary/10"
                    onClick={() => toggleTag(tag)}
                  >
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>

            {/* Written Feedback */}
            <div className="space-y-2">
              <Label htmlFor="feedback">
                Detailed Feedback{" "}
                <span className="text-muted-foreground text-sm">
                  (Optional)
                </span>
              </Label>
              <Textarea
                id="feedback"
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Share your experience... What went well? What could be improved? Any specific moments you appreciated?"
                rows={6}
                maxLength={500}
              />
              <p className="text-xs text-muted-foreground text-right">
                {feedback.length}/500 characters
              </p>
            </div>

            {/* Submit Button */}
            <div className="pt-4">
              <Button
                size="lg"
                className="w-full"
                onClick={handleSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  "Submit Feedback"
                )}
              </Button>
              <p className="text-xs text-center text-muted-foreground mt-3">
                Your feedback helps {partner.name} improve and helps others find
                great learning partners
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Feedback;
