import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import {
  Users,
  Sparkles,
  Heart,
  TrendingUp,
  ArrowRight,
  LogIn,
} from "lucide-react";
import { useUser } from "@/contexts/UserContext";
import { useEffect } from "react";

const Landing = () => {
  const navigate = useNavigate();
  const { isAuthenticated, isLoading } = useUser();

  // Redirect to dashboard if already logged in
  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      navigate("/dashboard");
    }
  }, [isLoading, isAuthenticated, navigate]);

  const features = [
    {
      icon: Users,
      title: "Learn Anything",
      description:
        "Connect with experts who love sharing their knowledge across thousands of skills",
    },
    {
      icon: Sparkles,
      title: "Teach Your Skills",
      description:
        "Share what you know and help others grow while reinforcing your own expertise",
    },
    {
      icon: Heart,
      title: "Build Community",
      description:
        "Join a warm, supportive network of learners and teachers helping each other succeed",
    },
    {
      icon: TrendingUp,
      title: "Grow Together",
      description:
        "Exchange skills fairly - everyone teaches, everyone learns, everyone benefits",
    },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-accent/5 to-secondary/10" />

        <div className="container relative mx-auto px-4 py-20 md:py-32">
          <div className="mx-auto max-w-4xl text-center">
            {/* Logo */}
            <div className="mb-8 flex justify-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground font-bold text-2xl shadow-lg">
                MM
              </div>
            </div>

            <h1 className="mb-6 text-4xl font-bold tracking-tight text-foreground md:text-6xl lg:text-7xl">
              Every Learner is a Teacher.
              <br />
              <span className="text-primary">Every Teacher is a Learner.</span>
            </h1>

            <p className="mb-10 text-lg text-muted-foreground md:text-xl lg:text-2xl max-w-2xl mx-auto">
              Join MindMesh, where skills are exchanged, knowledge is shared,
              and everyone grows together through peer-to-peer learning.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button
                size="lg"
                onClick={() => navigate("/onboarding")}
                className="text-lg px-8 py-6 shadow-lg hover:shadow-xl transition-all"
              >
                Get Started <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="text-lg px-8 py-6"
                onClick={() => navigate("/login")}
              >
                <LogIn className="mr-2 h-5 w-5" />
                Sign In
              </Button>
            </div>

            {/* Social Proof */}
            <div className="mt-16 flex flex-wrap items-center justify-center gap-8 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                <span>10,000+ Active Learners</span>
              </div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" />
                <span>500+ Skills Available</span>
              </div>
              <div className="flex items-center gap-2">
                <Heart className="h-5 w-5 text-primary" />
                <span>95% Match Success Rate</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 md:py-32">
        <div className="container mx-auto px-4">
          <div className="mx-auto max-w-3xl text-center mb-16">
            <h2 className="text-3xl font-bold tracking-tight text-foreground md:text-5xl mb-4">
              Learning That Works for Everyone
            </h2>
            <p className="text-lg text-muted-foreground">
              MindMesh creates meaningful connections between people who want to
              learn and those who can teach, fostering a community where
              knowledge flows freely.
            </p>
          </div>

          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4 max-w-6xl mx-auto">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="group rounded-2xl border border-border bg-card p-8 shadow-sm transition-all hover:shadow-md hover:border-primary/50"
                >
                  <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="mb-2 text-xl font-semibold text-foreground">
                    {feature.title}
                  </h3>
                  <p className="text-muted-foreground">{feature.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 md:py-32 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-foreground md:text-5xl mb-6">
              Ready to Start Your Learning Journey?
            </h2>
            <p className="text-lg text-muted-foreground mb-10">
              Join thousands of learners and teachers who are growing together
              through skill exchange. Sign up in minutes and find your first
              learning partner today.
            </p>
            <Button
              size="lg"
              onClick={() => navigate("/onboarding")}
              className="text-lg px-8 py-6 shadow-lg hover:shadow-xl transition-all"
            >
              Create Your Profile <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-12">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm">
                MM
              </div>
              <span className="text-lg font-bold text-foreground">
                MindMesh
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              © 2024 MindMesh. Building communities through shared knowledge.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
