import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { 
  Search, 
  Users, 
  UserPlus,
  MessageCircle,
  Crown,
  Sparkles,
  X,
  Check
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import type { DMWithUser, FriendWithUser } from "@shared/schema";
import { AddFriendDialog } from "./dialogs/add-friend-dialog";

interface DMSidebarProps {
  selectedDMId: string | null;
  onSelectDM: (dm: DMWithUser) => void;
  activeTab: "friends" | "dms";
  onTabChange: (tab: "friends" | "dms") => void;
}

export function DMSidebar({ 
  selectedDMId, 
  onSelectDM,
  activeTab,
  onTabChange
}: DMSidebarProps) {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddFriend, setShowAddFriend] = useState(false);

  const { data: dms = [], isLoading: dmsLoading } = useQuery<DMWithUser[]>({
    queryKey: ["/api/dms"],
    enabled: !!user,
  });

  const { data: friends = [], isLoading: friendsLoading } = useQuery<FriendWithUser[]>({
    queryKey: ["/api/friends"],
    enabled: !!user,
  });

  const pendingRequests = friends.filter(f => f.status === "pending");
  const acceptedFriends = friends.filter(f => f.status === "accepted");
  const blockedUsers = friends.filter(f => f.status === "blocked");

  const filteredDMs = dms.filter(dm => 
    dm.otherUser?.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    dm.otherUser?.username?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredFriends = acceptedFriends.filter(f =>
    f.user?.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    f.user?.username?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <>
      <div className="w-60 bg-sidebar flex flex-col">
        {/* Search bar */}
        <div className="p-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Find or start a conversation"
              className="pl-8 h-8 bg-background/50"
              data-testid="input-dm-search"
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="px-2 space-y-0.5">
          <Button
            variant="ghost"
            className={cn(
              "w-full justify-start h-10 gap-3",
              activeTab === "friends" && "bg-accent"
            )}
            onClick={() => onTabChange("friends")}
            data-testid="button-friends-tab"
          >
            <Users className="w-5 h-5" />
            <span>Friends</span>
            {pendingRequests.length > 0 && (
              <span className="ml-auto bg-destructive text-destructive-foreground text-xs px-1.5 py-0.5 rounded-full">
                {pendingRequests.length}
              </span>
            )}
          </Button>
        </div>

        {/* Content based on tab */}
        <ScrollArea className="flex-1 px-2 mt-4">
          {activeTab === "friends" ? (
            <FriendsList 
              friends={acceptedFriends}
              pendingRequests={pendingRequests}
              isLoading={friendsLoading}
              onAddFriend={() => setShowAddFriend(true)}
              onStartDM={(userId) => {
                const existingDM = dms.find(dm => dm.otherUser?.id === userId);
                if (existingDM) {
                  onSelectDM(existingDM);
                  onTabChange("dms");
                }
              }}
            />
          ) : (
            <DMList 
              dms={filteredDMs}
              selectedDMId={selectedDMId}
              onSelectDM={onSelectDM}
              isLoading={dmsLoading}
            />
          )}
        </ScrollArea>

        {/* Direct Messages header */}
        <div className="px-2 py-2 mt-auto border-t border-border">
          <div className="flex items-center justify-between px-2">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Direct Messages
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-4 w-4"
              onClick={() => setShowAddFriend(true)}
              data-testid="button-new-dm"
            >
              <UserPlus className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </div>

      <AddFriendDialog 
        open={showAddFriend} 
        onOpenChange={setShowAddFriend} 
      />
    </>
  );
}

function DMList({ 
  dms, 
  selectedDMId, 
  onSelectDM,
  isLoading
}: { 
  dms: DMWithUser[];
  selectedDMId: string | null;
  onSelectDM: (dm: DMWithUser) => void;
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map(i => (
          <div key={i} className="flex items-center gap-3 px-2 py-1">
            <Skeleton className="w-8 h-8 rounded-full" />
            <div className="flex-1 space-y-1">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (dms.length === 0) {
    return (
      <div className="text-center py-8">
        <MessageCircle className="w-12 h-12 mx-auto text-muted-foreground/30 mb-2" />
        <p className="text-sm text-muted-foreground">No conversations yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-0.5">
      {dms.map(dm => (
        <DMItem 
          key={dm.id}
          dm={dm}
          isSelected={selectedDMId === dm.id}
          onClick={() => onSelectDM(dm)}
        />
      ))}
    </div>
  );
}

function DMItem({ 
  dm, 
  isSelected, 
  onClick 
}: { 
  dm: DMWithUser;
  isSelected: boolean;
  onClick: () => void;
}) {
  const otherUser = dm.otherUser;
  if (!otherUser) return null;

  const statusColors = {
    online: "bg-status-online",
    idle: "bg-status-away",
    dnd: "bg-status-busy",
    offline: "bg-status-offline",
  };

  const status = (otherUser.status || "offline") as keyof typeof statusColors;

  return (
    <Button
      variant="ghost"
      className={cn(
        "w-full justify-start h-11 px-2 gap-3 group",
        isSelected && "bg-accent"
      )}
      onClick={onClick}
      data-testid={`dm-${dm.id}`}
    >
      <div className="relative flex-shrink-0">
        <Avatar className="w-8 h-8">
          <AvatarImage src={otherUser.avatarUrl || undefined} />
          <AvatarFallback className="text-xs">
            {otherUser.displayName?.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div 
          className={cn(
            "absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-sidebar",
            statusColors[status]
          )}
        />
      </div>
      
      <div className="flex-1 min-w-0 text-left">
        <div className="flex items-center gap-1">
          <span className="truncate text-sm font-medium">
            {otherUser.displayName}
          </span>
          {otherUser.isOwner && (
            <Crown className="w-3 h-3 text-amber-500 flex-shrink-0" />
          )}
          {otherUser.hasNitro && (
            <Sparkles className="w-3 h-3 text-purple-400 flex-shrink-0" />
          )}
        </div>
        {dm.lastMessage && (
          <p className="text-xs text-muted-foreground truncate">
            {dm.lastMessage.content}
          </p>
        )}
      </div>

      <Button
        variant="ghost"
        size="icon"
        className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <X className="w-3.5 h-3.5" />
      </Button>
    </Button>
  );
}

function FriendsList({ 
  friends, 
  pendingRequests,
  isLoading,
  onAddFriend,
  onStartDM
}: { 
  friends: FriendWithUser[];
  pendingRequests: FriendWithUser[];
  isLoading: boolean;
  onAddFriend: () => void;
  onStartDM: (userId: string) => void;
}) {
  const { toast } = useToast();
  const { user } = useAuth();

  const acceptFriendMutation = useMutation({
    mutationFn: async (friendId: string) => {
      return apiRequest("PATCH", `/api/friends/${friendId}`, { status: "accepted" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/friends"] });
      toast({ title: "Friend request accepted!" });
    },
    onError: () => {
      toast({ title: "Failed to accept friend request", variant: "destructive" });
    },
  });

  const declineFriendMutation = useMutation({
    mutationFn: async (friendId: string) => {
      return apiRequest("DELETE", `/api/friends/${friendId}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/friends"] });
      toast({ title: "Friend request declined" });
    },
    onError: () => {
      toast({ title: "Failed to decline friend request", variant: "destructive" });
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map(i => (
          <div key={i} className="flex items-center gap-3 px-2 py-1">
            <Skeleton className="w-8 h-8 rounded-full" />
            <Skeleton className="h-4 flex-1" />
          </div>
        ))}
      </div>
    );
  }

  const incomingRequests = pendingRequests.filter(r => r.friendId === user?.id);
  const outgoingRequests = pendingRequests.filter(r => r.userId === user?.id);

  return (
    <div className="space-y-4">
      {/* Add Friend button */}
      <Button
        variant="outline"
        className="w-full"
        onClick={onAddFriend}
        data-testid="button-add-friend"
      >
        <UserPlus className="w-4 h-4 mr-2" />
        Add Friend
      </Button>

      {/* Incoming friend requests */}
      {incomingRequests.length > 0 && (
        <div className="space-y-1">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide px-2">
            Incoming Requests — {incomingRequests.length}
          </h3>
          {incomingRequests.map(request => (
            <FriendItem 
              key={request.id} 
              friend={request}
              isPending
              isIncoming
              onAccept={() => acceptFriendMutation.mutate(request.id)}
              onDecline={() => declineFriendMutation.mutate(request.id)}
            />
          ))}
        </div>
      )}

      {/* Outgoing requests */}
      {outgoingRequests.length > 0 && (
        <div className="space-y-1">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide px-2">
            Outgoing Requests — {outgoingRequests.length}
          </h3>
          {outgoingRequests.map(request => (
            <FriendItem 
              key={request.id} 
              friend={request}
              isPending
              isIncoming={false}
              onDecline={() => declineFriendMutation.mutate(request.id)}
            />
          ))}
        </div>
      )}

      {/* All friends */}
      {friends.length > 0 && (
        <div className="space-y-1">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide px-2">
            All Friends — {friends.length}
          </h3>
          {friends.map(friend => (
            <FriendItem 
              key={friend.id} 
              friend={friend}
              onMessage={() => onStartDM(friend.user.id)}
            />
          ))}
        </div>
      )}

      {friends.length === 0 && pendingRequests.length === 0 && (
        <div className="text-center py-8">
          <Users className="w-12 h-12 mx-auto text-muted-foreground/30 mb-2" />
          <p className="text-sm text-muted-foreground">No friends yet</p>
          <p className="text-xs text-muted-foreground mt-1">
            Add friends to start chatting!
          </p>
        </div>
      )}
    </div>
  );
}

function FriendItem({ 
  friend,
  isPending = false,
  isIncoming = false,
  onMessage,
  onAccept,
  onDecline
}: { 
  friend: FriendWithUser;
  isPending?: boolean;
  isIncoming?: boolean;
  onMessage?: () => void;
  onAccept?: () => void;
  onDecline?: () => void;
}) {
  const friendUser = friend.user;
  if (!friendUser) return null;

  const statusColors = {
    online: "bg-status-online",
    idle: "bg-status-away",
    dnd: "bg-status-busy",
    offline: "bg-status-offline",
  };

  const status = (friendUser.status || "offline") as keyof typeof statusColors;

  return (
    <div className="flex items-center gap-3 px-2 py-2 rounded-md hover:bg-accent/50 group">
      <div className="relative flex-shrink-0">
        <Avatar className="w-8 h-8">
          <AvatarImage src={friendUser.avatarUrl || undefined} />
          <AvatarFallback className="text-xs">
            {friendUser.displayName?.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div 
          className={cn(
            "absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-sidebar",
            statusColors[status]
          )}
        />
      </div>
      
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1">
          <span className="truncate text-sm font-medium">
            {friendUser.displayName}
          </span>
          {friendUser.isOwner && (
            <Crown className="w-3 h-3 text-amber-500 flex-shrink-0" />
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {isPending 
            ? (isIncoming ? "Wants to be friends" : "Request sent") 
            : friendUser.customStatus || ""}
        </p>
      </div>

      {isPending ? (
        <div className="flex gap-1">
          {isIncoming && onAccept && (
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-7 w-7 text-green-500 hover:text-green-400 hover:bg-green-500/10"
              onClick={onAccept}
            >
              <Check className="w-4 h-4" />
            </Button>
          )}
          {onDecline && (
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
              onClick={onDecline}
            >
              <X className="w-4 h-4" />
            </Button>
          )}
        </div>
      ) : (
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={onMessage}
        >
          <MessageCircle className="w-4 h-4" />
        </Button>
      )}
    </div>
  );
}
