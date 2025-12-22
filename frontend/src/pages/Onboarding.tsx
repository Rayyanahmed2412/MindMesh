import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { useUser } from "@/contexts/UserContext";
import { X, Plus, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";

const Onboarding = () => {
  const navigate = useNavigate();
  const { register, isLoading, error, clearError } = useUser();
  const [step, setStep] = useState(1);
  const [showSuccess, setShowSuccess] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    bio: "",
    skillsToTeach: [] as Array<{ skill: string; proficiency: string }>,
    skillsToLearn: [] as Array<{ skill: string; currentLevel: string }>,
    availability: [] as string[],
    timezone: "",
    languages: [] as string[],
    sessionLength: "",
  });

  // Temporary input state
  const [newTeachSkill, setNewTeachSkill] = useState("");
  const [newTeachProficiency, setNewTeachProficiency] = useState("");
  const [newLearnSkill, setNewLearnSkill] = useState("");
  const [newLearnLevel, setNewLearnLevel] = useState("");
  const [newLanguage, setNewLanguage] = useState("");

  const totalSteps = 4;
  const progress = (step / totalSteps) * 100;

  const availabilityOptions = [
    "Weekday Mornings",
    "Weekday Afternoons",
    "Weekday Evenings",
    "Weekends",
  ];

  const timezones = [
    "PST (UTC-8)",
    "MST (UTC-7)",
    "CST (UTC-6)",
    "EST (UTC-5)",
    "GMT (UTC+0)",
    "CET (UTC+1)",
    "IST (UTC+5:30)",
    "JST (UTC+9)",
  ];

  const addTeachSkill = () => {
    if (newTeachSkill && newTeachProficiency) {
      setFormData({
        ...formData,
        skillsToTeach: [
          ...formData.skillsToTeach,
          { skill: newTeachSkill, proficiency: newTeachProficiency },
        ],
      });
      setNewTeachSkill("");
      setNewTeachProficiency("");
    }
  };

  const removeTeachSkill = (index: number) => {
    setFormData({
      ...formData,
      skillsToTeach: formData.skillsToTeach.filter((_, i) => i !== index),
    });
  };

  const addLearnSkill = () => {
    if (newLearnSkill && newLearnLevel) {
      setFormData({
        ...formData,
        skillsToLearn: [
          ...formData.skillsToLearn,
          { skill: newLearnSkill, currentLevel: newLearnLevel },
        ],
      });
      setNewLearnSkill("");
      setNewLearnLevel("");
    }
  };

  const removeLearnSkill = (index: number) => {
    setFormData({
      ...formData,
      skillsToLearn: formData.skillsToLearn.filter((_, i) => i !== index),
    });
  };

  const addLanguage = () => {
    if (newLanguage && !formData.languages.includes(newLanguage)) {
      setFormData({
        ...formData,
        languages: [...formData.languages, newLanguage],
      });
      setNewLanguage("");
    }
  };

  const removeLanguage = (lang: string) => {
    setFormData({
      ...formData,
      languages: formData.languages.filter((l) => l !== lang),
    });
  };

  const toggleAvailability = (option: string) => {
    if (formData.availability.includes(option)) {
      setFormData({
        ...formData,
        availability: formData.availability.filter((a) => a !== option),
      });
    } else {
      setFormData({
        ...formData,
        availability: [...formData.availability, option],
      });
    }
  };

  const validateStep = () => {
    switch (step) {
      case 1:
        if (!formData.name || !formData.email || !formData.password) {
          toast.error("Please fill in all required fields");
          return false;
        }
        if (!/\S+@\S+\.\S+/.test(formData.email)) {
          toast.error("Please enter a valid email address");
          return false;
        }
        if (formData.password.length < 6) {
          toast.error("Password must be at least 6 characters");
          return false;
        }
        if (!/\d/.test(formData.password)) {
          toast.error("Password must contain at least one number");
          return false;
        }
        if (formData.password !== formData.confirmPassword) {
          toast.error("Passwords do not match");
          return false;
        }
        return true;
      case 2:
        if (formData.skillsToTeach.length === 0) {
          toast.error("Please add at least one skill you can teach");
          return false;
        }
        return true;
      case 3:
        if (formData.skillsToLearn.length === 0) {
          toast.error("Please add at least one skill you want to learn");
          return false;
        }
        return true;
      case 4:
        if (
          formData.availability.length === 0 ||
          !formData.timezone ||
          formData.languages.length === 0 ||
          !formData.sessionLength
        ) {
          toast.error("Please complete all preferences");
          return false;
        }
        return true;
      default:
        return true;
    }
  };

  const handleNext = () => {
    if (validateStep()) {
      if (step < totalSteps) {
        setStep(step + 1);
      } else {
        handleComplete();
      }
    }
  };

  const handleComplete = async () => {
    // Map session length to minutes
    const sessionLengthMap: Record<string, number> = {
      "30 minutes": 30,
      "45 minutes": 45,
      "1 hour": 60,
      "1.5 hours": 90,
      "2 hours": 120,
    };

    try {
      clearError();
      await register({
        name: formData.name,
        email: formData.email,
        password: formData.password,
        bio: formData.bio,
        skillsToTeach: formData.skillsToTeach,
        skillsToLearn: formData.skillsToLearn,
        preferences: {
          availability: formData.availability,
          timezone: formData.timezone,
          languages: formData.languages,
          preferredSessionLength:
            sessionLengthMap[formData.sessionLength] || 60,
        },
      });

      setShowSuccess(true);

      setTimeout(() => {
        navigate("/dashboard");
      }, 2500);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Registration failed. Please try again."
      );
    }
  };

  if (showSuccess) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <div className="mb-6 flex justify-center">
            <CheckCircle2 className="h-20 w-20 text-primary animate-in zoom-in-50 duration-300" />
          </div>
          <h1 className="text-3xl font-bold text-foreground mb-4">
            Profile Complete!
          </h1>
          <p className="text-lg text-muted-foreground">
            Welcome to MindMesh, {formData.name}! Finding your perfect learning
            matches...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background py-12">
      <div className="container mx-auto px-4 max-w-2xl">
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="flex justify-center mb-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground font-bold text-xl">
              MM
            </div>
          </div>
          <h1 className="text-3xl font-bold text-foreground mb-2">
            Create Your Profile
          </h1>
          <p className="text-muted-foreground">
            Step {step} of {totalSteps}
          </p>
        </div>

        {/* Progress Bar */}
        <Progress value={progress} className="mb-8" />

        {/* Forms */}
        <div className="rounded-2xl border border-border bg-card p-8 shadow-sm">
          {/* Step 1: Basic Information */}
          {step === 1 && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div>
                <h2 className="text-2xl font-bold text-foreground mb-4">
                  Let's start with the basics
                </h2>
                <p className="text-muted-foreground mb-6">
                  Tell us a bit about yourself so others can get to know you.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="name">
                  Full Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  placeholder="Enter your full name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">
                  Email <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  placeholder="your.email@example.com"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">
                  Password <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="password"
                  type="password"
                  value={formData.password}
                  onChange={(e) =>
                    setFormData({ ...formData, password: e.target.value })
                  }
                  placeholder="At least 6 characters with a number"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">
                  Confirm Password <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={formData.confirmPassword}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      confirmPassword: e.target.value,
                    })
                  }
                  placeholder="Re-enter your password"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="bio">Short Bio (Optional)</Label>
                <Textarea
                  id="bio"
                  value={formData.bio}
                  onChange={(e) =>
                    setFormData({ ...formData, bio: e.target.value })
                  }
                  placeholder="Tell us about yourself, your interests, and what motivates you to learn..."
                  rows={4}
                />
              </div>
            </div>
          )}

          {/* Step 2: Skills to Teach */}
          {step === 2 && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div>
                <h2 className="text-2xl font-bold text-foreground mb-4">
                  What can you teach?
                </h2>
                <p className="text-muted-foreground mb-6">
                  Share your skills and expertise. Don't be shy – everyone has
                  something valuable to teach!
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex gap-2">
                  <div className="flex-1 space-y-2">
                    <Label htmlFor="teach-skill">Skill Name</Label>
                    <Input
                      id="teach-skill"
                      value={newTeachSkill}
                      onChange={(e) => setNewTeachSkill(e.target.value)}
                      placeholder="e.g., Python, Guitar, Graphic Design"
                      onKeyPress={(e) => e.key === "Enter" && addTeachSkill()}
                    />
                  </div>
                  <div className="w-40 space-y-2">
                    <Label htmlFor="teach-proficiency">Level</Label>
                    <Select
                      value={newTeachProficiency}
                      onValueChange={setNewTeachProficiency}
                    >
                      <SelectTrigger id="teach-proficiency">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent className="bg-popover">
                        <SelectItem value="Beginner">Beginner</SelectItem>
                        <SelectItem value="Intermediate">
                          Intermediate
                        </SelectItem>
                        <SelectItem value="Advanced">Advanced</SelectItem>
                        <SelectItem value="Expert">Expert</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-end">
                    <Button
                      type="button"
                      onClick={addTeachSkill}
                      size="icon"
                      disabled={!newTeachSkill || !newTeachProficiency}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {formData.skillsToTeach.length > 0 && (
                  <div className="space-y-2">
                    <Label>Your Teaching Skills</Label>
                    <div className="flex flex-wrap gap-2">
                      {formData.skillsToTeach.map((skill, index) => (
                        <Badge
                          key={index}
                          variant="secondary"
                          className="pl-3 pr-2 py-2 text-sm"
                        >
                          <span className="mr-2">
                            {skill.skill} - {skill.proficiency}
                          </span>
                          <button
                            onClick={() => removeTeachSkill(index)}
                            className="hover:text-destructive"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 3: Skills to Learn */}
          {step === 3 && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div>
                <h2 className="text-2xl font-bold text-foreground mb-4">
                  What do you want to learn?
                </h2>
                <p className="text-muted-foreground mb-6">
                  Tell us about the skills you're excited to learn. We'll match
                  you with great teachers!
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex gap-2">
                  <div className="flex-1 space-y-2">
                    <Label htmlFor="learn-skill">Skill Name</Label>
                    <Input
                      id="learn-skill"
                      value={newLearnSkill}
                      onChange={(e) => setNewLearnSkill(e.target.value)}
                      placeholder="e.g., Photography, Spanish, Data Science"
                      onKeyPress={(e) => e.key === "Enter" && addLearnSkill()}
                    />
                  </div>
                  <div className="w-48 space-y-2">
                    <Label htmlFor="learn-level">Current Level</Label>
                    <Select
                      value={newLearnLevel}
                      onValueChange={setNewLearnLevel}
                    >
                      <SelectTrigger id="learn-level">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent className="bg-popover">
                        <SelectItem value="Complete Beginner">
                          Complete Beginner
                        </SelectItem>
                        <SelectItem value="Some Knowledge">
                          Some Knowledge
                        </SelectItem>
                        <SelectItem value="Intermediate">
                          Intermediate
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-end">
                    <Button
                      type="button"
                      onClick={addLearnSkill}
                      size="icon"
                      disabled={!newLearnSkill || !newLearnLevel}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {formData.skillsToLearn.length > 0 && (
                  <div className="space-y-2">
                    <Label>Skills You're Learning</Label>
                    <div className="flex flex-wrap gap-2">
                      {formData.skillsToLearn.map((skill, index) => (
                        <Badge
                          key={index}
                          variant="secondary"
                          className="pl-3 pr-2 py-2 text-sm"
                        >
                          <span className="mr-2">
                            {skill.skill} - {skill.currentLevel}
                          </span>
                          <button
                            onClick={() => removeLearnSkill(index)}
                            className="hover:text-destructive"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 4: Preferences */}
          {step === 4 && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div>
                <h2 className="text-2xl font-bold text-foreground mb-4">
                  Set your preferences
                </h2>
                <p className="text-muted-foreground mb-6">
                  Help us find the perfect learning partners by sharing your
                  availability and preferences.
                </p>
              </div>

              <div className="space-y-2">
                <Label>
                  Availability <span className="text-destructive">*</span>
                </Label>
                <div className="space-y-2">
                  {availabilityOptions.map((option) => (
                    <div key={option} className="flex items-center space-x-2">
                      <Checkbox
                        id={option}
                        checked={formData.availability.includes(option)}
                        onCheckedChange={() => toggleAvailability(option)}
                      />
                      <label
                        htmlFor={option}
                        className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                      >
                        {option}
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="timezone">
                  Timezone <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={formData.timezone}
                  onValueChange={(value) =>
                    setFormData({ ...formData, timezone: value })
                  }
                >
                  <SelectTrigger id="timezone">
                    <SelectValue placeholder="Select your timezone" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover">
                    {timezones.map((tz) => (
                      <SelectItem key={tz} value={tz}>
                        {tz}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="languages">
                  Languages <span className="text-destructive">*</span>
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="languages"
                    value={newLanguage}
                    onChange={(e) => setNewLanguage(e.target.value)}
                    placeholder="e.g., English, Spanish, Mandarin"
                    onKeyPress={(e) => e.key === "Enter" && addLanguage()}
                  />
                  <Button
                    type="button"
                    onClick={addLanguage}
                    size="icon"
                    disabled={!newLanguage}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                {formData.languages.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {formData.languages.map((lang) => (
                      <Badge
                        key={lang}
                        variant="secondary"
                        className="pl-3 pr-2 py-1"
                      >
                        <span className="mr-2">{lang}</span>
                        <button
                          onClick={() => removeLanguage(lang)}
                          className="hover:text-destructive"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="session-length">
                  Preferred Session Length{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={formData.sessionLength}
                  onValueChange={(value) =>
                    setFormData({ ...formData, sessionLength: value })
                  }
                >
                  <SelectTrigger id="session-length">
                    <SelectValue placeholder="Select duration" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover">
                    <SelectItem value="30 minutes">30 minutes</SelectItem>
                    <SelectItem value="45 minutes">45 minutes</SelectItem>
                    <SelectItem value="1 hour">1 hour</SelectItem>
                    <SelectItem value="1.5 hours">1.5 hours</SelectItem>
                    <SelectItem value="2 hours">2 hours</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="flex justify-between mt-8 pt-6 border-t border-border">
            <Button
              variant="outline"
              onClick={() => setStep(step - 1)}
              disabled={step === 1 || isLoading}
            >
              Back
            </Button>
            <Button onClick={handleNext} disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating Profile...
                </>
              ) : step === totalSteps ? (
                "Complete Profile"
              ) : (
                "Next"
              )}
            </Button>
          </div>

          {/* Error Display */}
          {error && (
            <div className="mt-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Onboarding;
