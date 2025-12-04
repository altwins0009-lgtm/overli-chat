import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/components/theme-provider";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  Camera, 
  Loader2, 
  User, 
  Palette, 
  Bell,
  Shield,
  Crown,
  Sparkles,
  Moon,
  Sun
} from "lucide-react";

interface UserSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function UserSettingsDialog({ open, onOpenChange }: UserSettingsDialogProps) {
  const { user, updateUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("account");
  
  const [displayName, setDisplayName] = useState(user?.displayName || "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || "");
  const [bannerUrl, setBannerUrl] = useState(user?.bannerUrl || "");
  const [aboutMe, setAboutMe] = useState(user?.aboutMe || "");
  const [customStatus, setCustomStatus] = useState(user?.customStatus || "");
  const [dmPrivacy, setDmPrivacy] = useState(user?.dmPrivacy || "everyone");

  const updateProfileMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("PATCH", "/api/users/me", {
        displayName,
        avatarUrl: avatarUrl || undefined,
        bannerUrl: bannerUrl || undefined,
        aboutMe: aboutMe || undefined,
        customStatus: customStatus || undefined,
        dmPrivacy
      });
    },
    onSuccess: (data: any) => {
      updateUser(data.user);
      toast({ title: "Profile updated!" });
    },
    onError: () => {
      toast({ 
        title: "Failed to update profile", 
        description: "Please try again.",
        variant: "destructive"
      });
    },
  });

  if (!user) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>User Settings</DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex gap-4">
          <TabsList className="flex-col h-auto w-40 bg-transparent p-0 justify-start">
            <TabsTrigger 
              value="account" 
              className="w-full justify-start gap-2 data-[state=active]:bg-accent"
            >
              <User className="w-4 h-4" />
              My Account
            </TabsTrigger>
            <TabsTrigger 
              value="profiles" 
              className="w-full justify-start gap-2 data-[state=active]:bg-accent"
            >
              <User className="w-4 h-4" />
              Profiles
            </TabsTrigger>
            <TabsTrigger 
              value="appearance" 
              className="w-full justify-start gap-2 data-[state=active]:bg-accent"
            >
              <Palette className="w-4 h-4" />
              Appearance
            </TabsTrigger>
            <TabsTrigger 
              value="privacy" 
              className="w-full justify-start gap-2 data-[state=active]:bg-accent"
            >
              <Shield className="w-4 h-4" />
              Privacy
            </TabsTrigger>
          </TabsList>

          <div className="flex-1 min-w-0">
            <ScrollArea className="h-[400px] pr-4">
              <TabsContent value="account" className="m-0 space-y-6">
                {/* User card preview */}
                <div className="relative rounded-lg overflow-hidden bg-accent">
                  {/* Banner */}
                  <div 
                    className="h-24 bg-gradient-to-br from-primary/50 to-primary"
                    style={bannerUrl ? { 
                      backgroundImage: `url(${bannerUrl})`,
                      backgroundSize: "cover",
                      backgroundPosition: "center"
                    } : undefined}
                  />
                  
                  {/* Avatar & Info */}
                  <div className="relative px-4 pb-4">
                    <div className="absolute -top-10 left-4">
                      <Avatar className="w-20 h-20 border-4 border-accent">
                        <AvatarImage src={avatarUrl} />
                        <AvatarFallback className="text-2xl">
                          {displayName.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    </div>
                    
                    <div className="pt-12">
                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-bold">{displayName}</h3>
                        {user.isOwner && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-amber-500/20 text-amber-500 rounded text-xs font-medium">
                            <Crown className="w-3 h-3" />
                            Owner
                          </span>
                        )}
                        {user.hasNitro && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-purple-500/20 text-purple-400 rounded text-xs font-medium">
                            <Sparkles className="w-3 h-3" />
                            Nitro
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">@{user.username}</p>
                    </div>
                  </div>
                </div>

                {/* Edit fields */}
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Display Name</Label>
                    <Input
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      data-testid="input-display-name"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Avatar URL</Label>
                    <Input
                      value={avatarUrl}
                      onChange={(e) => setAvatarUrl(e.target.value)}
                      placeholder="https://example.com/avatar.png"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Banner URL {!user.hasNitro && "(Nitro only)"}</Label>
                    <Input
                      value={bannerUrl}
                      onChange={(e) => setBannerUrl(e.target.value)}
                      placeholder="https://example.com/banner.png"
                      disabled={!user.hasNitro}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>About Me</Label>
                    <Textarea
                      value={aboutMe}
                      onChange={(e) => setAboutMe(e.target.value)}
                      placeholder="Tell us about yourself..."
                      rows={3}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Custom Status</Label>
                    <Input
                      value={customStatus}
                      onChange={(e) => setCustomStatus(e.target.value)}
                      placeholder="What are you up to?"
                    />
                  </div>

                  <Button 
                    onClick={() => updateProfileMutation.mutate()}
                    disabled={updateProfileMutation.isPending}
                  >
                    {updateProfileMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      "Save Changes"
                    )}
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="profiles" className="m-0">
                <div className="text-center py-8 text-muted-foreground">
                  <User className="w-12 h-12 mx-auto mb-2 opacity-30" />
                  <p>Server profiles coming soon</p>
                </div>
              </TabsContent>

              <TabsContent value="appearance" className="m-0 space-y-6">
                <div className="flex items-center justify-between p-4 rounded-lg bg-accent">
                  <div className="flex items-center gap-3">
                    {theme === "dark" ? (
                      <Moon className="w-5 h-5" />
                    ) : (
                      <Sun className="w-5 h-5" />
                    )}
                    <div>
                      <Label className="font-medium">Dark Mode</Label>
                      <p className="text-xs text-muted-foreground">
                        Toggle between light and dark theme
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={theme === "dark"}
                    onCheckedChange={toggleTheme}
                    data-testid="switch-theme"
                  />
                </div>
              </TabsContent>

              <TabsContent value="privacy" className="m-0 space-y-6">
                <div className="space-y-2">
                  <Label>Direct Messages Privacy</Label>
                  <Select value={dmPrivacy} onValueChange={setDmPrivacy}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="everyone">Everyone</SelectItem>
                      <SelectItem value="friends">Friends Only</SelectItem>
                      <SelectItem value="none">No One</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Control who can send you direct messages
                  </p>
                </div>

                <Button 
                  onClick={() => updateProfileMutation.mutate()}
                  disabled={updateProfileMutation.isPending}
                >
                  {updateProfileMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save Changes"
                  )}
                </Button>
              </TabsContent>
            </ScrollArea>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
