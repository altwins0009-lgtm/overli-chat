import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { 
  Shield, 
  Search, 
  Ban, 
  UserX, 
  Wifi, 
  Smartphone,
  Edit,
  MessageCircle,
  Loader2,
  X,
  Clock,
  AlertTriangle,
  Check
} from "lucide-react";
import { format } from "date-fns";
import type { User, Ban as BanType } from "@shared/schema";

export function ModerationPanel() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  // Only show for the owner (jxellr)
  if (!user?.isOwner) {
    return null;
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="text-amber-500 hover:text-amber-400"
          data-testid="button-moderation-panel"
        >
          <Shield className="w-5 h-5" />
        </Button>
      </SheetTrigger>
      <SheetContent className="w-[400px] sm:w-[540px]">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-500" />
            Owner Moderation Panel
          </SheetTitle>
          <SheetDescription>
            Manage users, bans, and platform moderation
          </SheetDescription>
        </SheetHeader>

        <Tabs defaultValue="bans" className="mt-6">
          <TabsList className="grid grid-cols-3 w-full">
            <TabsTrigger value="bans">Bans</TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="actions">Actions</TabsTrigger>
          </TabsList>

          <TabsContent value="bans" className="mt-4">
            <BansTab />
          </TabsContent>

          <TabsContent value="users" className="mt-4">
            <UsersTab />
          </TabsContent>

          <TabsContent value="actions" className="mt-4">
            <ActionsTab />
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}

function BansTab() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [banType, setBanType] = useState<"account" | "ip" | "device">("account");
  const [isPermanent, setIsPermanent] = useState(true);
  const [duration, setDuration] = useState("7");
  const [reason, setReason] = useState("");
  const [targetUsername, setTargetUsername] = useState("");

  const { data: bans = [], isLoading } = useQuery<BanType[]>({
    queryKey: ["/api/admin/bans"],
  });

  const createBanMutation = useMutation({
    mutationFn: async () => {
      const expiresAt = !isPermanent 
        ? new Date(Date.now() + parseInt(duration) * 24 * 60 * 60 * 1000).toISOString()
        : undefined;
      return apiRequest("POST", "/api/admin/bans", {
        targetUsername,
        banType,
        isPermanent,
        expiresAt,
        reason: reason || undefined
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/bans"] });
      toast({ title: "Ban created successfully" });
      setTargetUsername("");
      setReason("");
    },
    onError: () => {
      toast({ 
        title: "Failed to create ban", 
        variant: "destructive"
      });
    },
  });

  const revokeBanMutation = useMutation({
    mutationFn: async (banId: string) => {
      return apiRequest("DELETE", `/api/admin/bans/${banId}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/bans"] });
      toast({ title: "Ban revoked" });
    },
  });

  const banTypeIcons = {
    account: UserX,
    ip: Wifi,
    device: Smartphone
  };

  const filteredBans = bans.filter(ban => 
    ban.targetUserId?.includes(searchQuery) ||
    ban.targetIp?.includes(searchQuery) ||
    ban.reason?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Create ban form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Create New Ban</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Target Username</Label>
            <Input
              value={targetUsername}
              onChange={(e) => setTargetUsername(e.target.value)}
              placeholder="Enter username to ban"
              data-testid="input-ban-username"
            />
          </div>

          <div className="space-y-2">
            <Label>Ban Type</Label>
            <div className="grid grid-cols-3 gap-2">
              {(["account", "ip", "device"] as const).map(type => {
                const Icon = banTypeIcons[type];
                return (
                  <Button
                    key={type}
                    type="button"
                    variant={banType === type ? "secondary" : "outline"}
                    className="flex flex-col gap-1 h-auto py-3"
                    onClick={() => setBanType(type)}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-xs capitalize">{type}</span>
                  </Button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Permanent Ban</Label>
              <p className="text-xs text-muted-foreground">
                Ban will never expire
              </p>
            </div>
            <Switch
              checked={isPermanent}
              onCheckedChange={setIsPermanent}
            />
          </div>

          {!isPermanent && (
            <div className="space-y-2">
              <Label>Duration (days)</Label>
              <Select value={duration} onValueChange={setDuration}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 day</SelectItem>
                  <SelectItem value="3">3 days</SelectItem>
                  <SelectItem value="7">7 days</SelectItem>
                  <SelectItem value="14">14 days</SelectItem>
                  <SelectItem value="30">30 days</SelectItem>
                  <SelectItem value="90">90 days</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label>Reason (optional)</Label>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason for the ban..."
              rows={2}
            />
          </div>

          <Button
            className="w-full"
            onClick={() => createBanMutation.mutate()}
            disabled={!targetUsername || createBanMutation.isPending}
            data-testid="button-create-ban"
          >
            {createBanMutation.isPending ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Creating Ban...
              </>
            ) : (
              <>
                <Ban className="w-4 h-4 mr-2" />
                Create Ban
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Active bans list */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Active Bans</h3>
          <div className="relative w-48">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search bans..."
              className="pl-8 h-8"
            />
          </div>
        </div>

        <ScrollArea className="h-[200px]">
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              <Loader2 className="w-6 h-6 mx-auto animate-spin mb-2" />
              Loading bans...
            </div>
          ) : filteredBans.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Check className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No active bans</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredBans.map(ban => {
                const Icon = banTypeIcons[ban.banType as keyof typeof banTypeIcons];
                return (
                  <div 
                    key={ban.id}
                    className="flex items-center gap-3 p-3 rounded-lg bg-accent/50"
                  >
                    <div className="w-8 h-8 rounded-full bg-destructive/20 flex items-center justify-center">
                      <Icon className="w-4 h-4 text-destructive" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">
                          {ban.targetUserId || ban.targetIp || ban.targetDevice}
                        </span>
                        <Badge variant="outline" className="text-xs">
                          {ban.banType}
                        </Badge>
                        {ban.isPermanent && (
                          <Badge variant="destructive" className="text-xs">
                            Permanent
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        {ban.reason || "No reason provided"}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => revokeBanMutation.mutate(ban.id)}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </div>
    </div>
  );
}

function UsersTab() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [newUsername, setNewUsername] = useState("");

  const { data: users = [], isLoading } = useQuery<User[]>({
    queryKey: ["/api/admin/users"],
  });

  const changeUsernameMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("PATCH", `/api/admin/users/${selectedUser?.id}/username`, {
        username: newUsername
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      toast({ title: "Username changed successfully" });
      setSelectedUser(null);
      setNewUsername("");
    },
    onError: () => {
      toast({ 
        title: "Failed to change username", 
        variant: "destructive"
      });
    },
  });

  const filteredUsers = users.filter(user =>
    user.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
    user.displayName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search users..."
          className="pl-10"
          data-testid="input-search-users"
        />
      </div>

      {/* Force username change */}
      {selectedUser && (
        <Card className="border-amber-500/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Edit className="w-4 h-4" />
              Force Username Change
            </CardTitle>
            <CardDescription>
              Changing username for: <strong>{selectedUser.displayName}</strong> (@{selectedUser.username})
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="New username"
            />
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setSelectedUser(null)}
              >
                Cancel
              </Button>
              <Button
                className="flex-1"
                onClick={() => changeUsernameMutation.mutate()}
                disabled={!newUsername || changeUsernameMutation.isPending}
              >
                {changeUsernameMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  "Change"
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Users list */}
      <ScrollArea className="h-[300px]">
        {isLoading ? (
          <div className="text-center py-8 text-muted-foreground">
            <Loader2 className="w-6 h-6 mx-auto animate-spin mb-2" />
            Loading users...
          </div>
        ) : (
          <div className="space-y-2">
            {filteredUsers.map(user => (
              <div 
                key={user.id}
                className="flex items-center gap-3 p-3 rounded-lg bg-accent/50 hover:bg-accent transition-colors"
              >
                <Avatar className="w-10 h-10">
                  <AvatarImage src={user.avatarUrl || undefined} />
                  <AvatarFallback>
                    {user.displayName.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{user.displayName}</span>
                    {user.isOwner && (
                      <Badge className="bg-amber-500/20 text-amber-500 text-xs">
                        Owner
                      </Badge>
                    )}
                    {user.hasNitro && (
                      <Badge className="bg-purple-500/20 text-purple-400 text-xs">
                        Nitro
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">@{user.username}</p>
                </div>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setSelectedUser(user)}
                    title="Change username"
                  >
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    title="Force DM"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}

function ActionsTab() {
  const { data: recentActions = [] } = useQuery<any[]>({
    queryKey: ["/api/admin/actions"],
  });

  return (
    <div className="space-y-4">
      <h3 className="font-semibold">Recent Moderation Actions</h3>
      
      <ScrollArea className="h-[350px]">
        {recentActions.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Clock className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No recent actions</p>
          </div>
        ) : (
          <div className="space-y-2">
            {recentActions.map((action, i) => (
              <div 
                key={i}
                className="flex items-start gap-3 p-3 rounded-lg bg-accent/50"
              >
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium">{action.type}</p>
                  <p className="text-xs text-muted-foreground">
                    {action.target} - {action.reason}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {format(new Date(action.createdAt), "MMM d, h:mm a")}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
