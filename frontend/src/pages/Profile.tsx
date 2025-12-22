import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useUser } from "@/contexts/UserContext";
import { usersApi, authApi } from "@/services/api";
import {
  Loader2,
  Save,
  Plus,
  X,
  User,
  Mail,
  Lock,
  BookOpen,
  GraduationCap,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

interface SkillInput {
  skill: string;
  proficiency?: string;
  currentLevel?: string;
}

const PROFICIENCY_LEVELS = ["Beginner", "Intermediate", "Advanced", "Expert"];
const LEARNING_LEVELS = ["Complete Beginner", "Some Knowledge", "Intermediate"];

const Profile = () => {
  const navigate = useNavigate();
  const {
    user,
    isLoading: userLoading,
    isAuthenticated,
    updateUser,
    refreshUser,
  } = useUser();

  // Profile state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [bio, setBio] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  // Skills state
  const [skillsToTeach, setSkillsToTeach] = useState<SkillInput[]>([]);
  const [skillsToLearn, setSkillsToLearn] = useState<SkillInput[]>([]);
  const [savingSkills, setSavingSkills] = useState(false);

  // Add skill dialog state
  const [addSkillDialogOpen, setAddSkillDialogOpen] = useState(false);
  const [skillType, setSkillType] = useState<"teach" | "learn">("teach");
  const [newSkillName, setNewSkillName] = useState("");
  const [newSkillLevel, setNewSkillLevel] = useState("");

  useEffect(() => {
    if (!userLoading && !isAuthenticated) {
      navigate("/login");
    }
  }, [userLoading, isAuthenticated, navigate]);

  // Initialize form with user data
  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setEmail(user.email || "");
      setBio(user.bio || "");
      setSkillsToTeach(
        user.skillsToTeach?.map((s) => ({
          skill: s.skill,
          proficiency: s.proficiency,
        })) || []
      );
      setSkillsToLearn(
        user.skillsToLearn?.map((s) => ({
          skill: s.skill,
          currentLevel: s.currentLevel,
        })) || []
      );
    }
  }, [user]);

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const handleSaveProfile = async () => {
    if (!user?._id) return;

    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }

    if (!email.trim()) {
      toast.error("Email is required");
      return;
    }

    try {
      setSavingProfile(true);
      await usersApi.updateProfile(user._id, {
        name: name.trim(),
        email: email.trim(),
        bio: bio.trim(),
      });

      updateUser({ name: name.trim(), email: email.trim(), bio: bio.trim() });
      toast.success("Profile updated successfully!");
    } catch (error) {
      console.error("Error updating profile:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to update profile"
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error("Please fill in all password fields");
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }

    if (newPassword.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }

    try {
      setSavingPassword(true);
      await authApi.updatePassword(currentPassword, newPassword);

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password changed successfully!");
    } catch (error) {
      console.error("Error changing password:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to change password"
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const openAddSkillDialog = (type: "teach" | "learn") => {
    setSkillType(type);
    setNewSkillName("");
    setNewSkillLevel(type === "teach" ? "Intermediate" : "Some Knowledge");
    setAddSkillDialogOpen(true);
  };

  const handleAddSkill = () => {
    if (!newSkillName.trim()) {
      toast.error("Please enter a skill name");
      return;
    }

    if (skillType === "teach") {
      // Check if skill already exists
      if (
        skillsToTeach.some(
          (s) => s.skill.toLowerCase() === newSkillName.trim().toLowerCase()
        )
      ) {
        toast.error("You already have this skill listed");
        return;
      }
      setSkillsToTeach([
        ...skillsToTeach,
        { skill: newSkillName.trim(), proficiency: newSkillLevel },
      ]);
    } else {
      if (
        skillsToLearn.some(
          (s) => s.skill.toLowerCase() === newSkillName.trim().toLowerCase()
        )
      ) {
        toast.error("You already want to learn this skill");
        return;
      }
      setSkillsToLearn([
        ...skillsToLearn,
        { skill: newSkillName.trim(), currentLevel: newSkillLevel },
      ]);
    }

    setAddSkillDialogOpen(false);
  };

  const removeTeachSkill = (index: number) => {
    setSkillsToTeach(skillsToTeach.filter((_, i) => i !== index));
  };

  const removeLearnSkill = (index: number) => {
    setSkillsToLearn(skillsToLearn.filter((_, i) => i !== index));
  };

  const handleSaveSkills = async () => {
    if (!user?._id) return;

    try {
      setSavingSkills(true);

      // Update skills to teach
      await usersApi.updateSkillsToTeach(
        user._id,
        skillsToTeach.map((s) => ({
          skill: s.skill,
          proficiency: s.proficiency as
            | "Beginner"
            | "Intermediate"
            | "Advanced"
            | "Expert",
        }))
      );

      // Update skills to learn
      await usersApi.updateSkillsToLearn(
        user._id,
        skillsToLearn.map((s) => ({
          skill: s.skill,
          currentLevel: s.currentLevel as
            | "Complete Beginner"
            | "Some Knowledge"
            | "Intermediate",
        }))
      );

      await refreshUser();
      toast.success("Skills updated successfully!");
    } catch (error) {
      console.error("Error updating skills:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to update skills"
      );
    } finally {
      setSavingSkills(false);
    }
  };

  if (userLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="flex items-center justify-center h-[60vh]">
          <div className="text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
            <p className="text-muted-foreground">Loading profile...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-4 mb-4">
            <Avatar className="h-20 w-20">
              <AvatarImage
                src={user?.profilePicture || user?.avatar}
                alt={user?.name}
              />
              <AvatarFallback className="bg-primary text-primary-foreground text-2xl">
                {getInitials(user?.name || "User")}
              </AvatarFallback>
            </Avatar>
            <div>
              <h1 className="text-3xl font-bold text-foreground">
                {user?.name}
              </h1>
              <p className="text-muted-foreground">{user?.email}</p>
            </div>
          </div>
        </div>

        <Tabs defaultValue="profile" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="profile">
              <User className="h-4 w-4 mr-2" />
              Profile
            </TabsTrigger>
            <TabsTrigger value="skills">
              <BookOpen className="h-4 w-4 mr-2" />
              Skills
            </TabsTrigger>
            <TabsTrigger value="security">
              <Lock className="h-4 w-4 mr-2" />
              Security
            </TabsTrigger>
          </TabsList>

          {/* Profile Tab */}
          <TabsContent value="profile">
            <Card>
              <CardHeader>
                <CardTitle>Profile Information</CardTitle>
                <CardDescription>
                  Update your personal information here.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Display Name</Label>
                  <Input
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your@email.com"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="bio">Bio</Label>
                  <Textarea
                    id="bio"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Tell others about yourself..."
                    rows={4}
                  />
                </div>

                <Button onClick={handleSaveProfile} disabled={savingProfile}>
                  {savingProfile ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4 mr-2" />
                      Save Changes
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Skills Tab */}
          <TabsContent value="skills" className="space-y-6">
            {/* Skills I Can Teach */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <GraduationCap className="h-5 w-5" />
                      Skills I Can Teach
                    </CardTitle>
                    <CardDescription>
                      Skills you're proficient in and can teach others
                    </CardDescription>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openAddSkillDialog("teach")}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Skill
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {skillsToTeach.length === 0 ? (
                  <p className="text-muted-foreground text-center py-4">
                    No skills added yet. Click "Add Skill" to get started.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {skillsToTeach.map((skill, index) => (
                      <Badge
                        key={index}
                        variant="secondary"
                        className="px-3 py-1.5 text-sm flex items-center gap-2"
                      >
                        {skill.skill}
                        {skill.proficiency && (
                          <span className="text-xs text-muted-foreground">
                            ({skill.proficiency})
                          </span>
                        )}
                        <button
                          onClick={() => removeTeachSkill(index)}
                          className="ml-1 hover:text-destructive"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Skills I Want to Learn */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <BookOpen className="h-5 w-5" />
                      Skills I Want to Learn
                    </CardTitle>
                    <CardDescription>
                      Skills you're interested in learning from others
                    </CardDescription>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openAddSkillDialog("learn")}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Skill
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {skillsToLearn.length === 0 ? (
                  <p className="text-muted-foreground text-center py-4">
                    No skills added yet. Click "Add Skill" to get started.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {skillsToLearn.map((skill, index) => (
                      <Badge
                        key={index}
                        variant="outline"
                        className="px-3 py-1.5 text-sm flex items-center gap-2"
                      >
                        {skill.skill}
                        {skill.currentLevel && (
                          <span className="text-xs text-muted-foreground">
                            ({skill.currentLevel})
                          </span>
                        )}
                        <button
                          onClick={() => removeLearnSkill(index)}
                          className="ml-1 hover:text-destructive"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Button onClick={handleSaveSkills} disabled={savingSkills}>
              {savingSkills ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Saving Skills...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-2" />
                  Save All Skills
                </>
              )}
            </Button>
          </TabsContent>

          {/* Security Tab */}
          <TabsContent value="security">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lock className="h-5 w-5" />
                  Change Password
                </CardTitle>
                <CardDescription>
                  Update your password to keep your account secure.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="currentPassword">Current Password</Label>
                  <Input
                    id="currentPassword"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="newPassword">New Password</Label>
                  <Input
                    id="newPassword"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">Confirm New Password</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                  />
                </div>

                <Button
                  onClick={handleChangePassword}
                  disabled={savingPassword}
                >
                  {savingPassword ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Changing Password...
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4 mr-2" />
                      Change Password
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Add Skill Dialog */}
      <Dialog open={addSkillDialogOpen} onOpenChange={setAddSkillDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {skillType === "teach"
                ? "Add a Skill to Teach"
                : "Add a Skill to Learn"}
            </DialogTitle>
            <DialogDescription>
              {skillType === "teach"
                ? "Add a skill you can teach to others."
                : "Add a skill you want to learn from others."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="skillName">Skill Name</Label>
              <Input
                id="skillName"
                value={newSkillName}
                onChange={(e) => setNewSkillName(e.target.value)}
                placeholder="e.g., JavaScript, Guitar, Photography"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="skillLevel">
                {skillType === "teach" ? "Proficiency Level" : "Current Level"}
              </Label>
              <Select value={newSkillLevel} onValueChange={setNewSkillLevel}>
                <SelectTrigger>
                  <SelectValue placeholder="Select level" />
                </SelectTrigger>
                <SelectContent>
                  {(skillType === "teach"
                    ? PROFICIENCY_LEVELS
                    : LEARNING_LEVELS
                  ).map((level) => (
                    <SelectItem key={level} value={level}>
                      {level}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setAddSkillDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleAddSkill}>
              <Plus className="h-4 w-4 mr-2" />
              Add Skill
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Profile;
