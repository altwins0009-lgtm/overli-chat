import { useQuery } from "@tanstack/react-query";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Crown, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { UserProfilePopover } from "./user-profile-popover";
import type { ServerMember, User, Role } from "@shared/schema";

interface MemberWithUser extends ServerMember {
  user: User;
  roles: Role[];
}

interface MemberListProps {
  serverId: string | null;
  onSelectMember?: (user: User) => void;
}

export function MemberList({ serverId, onSelectMember }: MemberListProps) {
  const { data: members = [], isLoading } = useQuery<MemberWithUser[]>({
    queryKey: ["/api/servers", serverId, "members"],
    enabled: !!serverId,
  });

  // Group members by their highest role or online status
  const onlineMembers = members.filter(m => m.user.status === "online" || m.user.status === "idle" || m.user.status === "dnd");
  const offlineMembers = members.filter(m => m.user.status === "offline" || !m.user.status);

  if (isLoading) {
    return (
      <div className="w-60 bg-sidebar border-l border-border p-3 space-y-4">
        <Skeleton className="h-4 w-20" />
        {[1, 2, 3, 4, 5].map(i => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="w-8 h-8 rounded-full" />
            <Skeleton className="h-4 flex-1" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="w-60 bg-sidebar border-l border-border flex flex-col">
      <ScrollArea className="flex-1">
        <div className="p-3 space-y-4">
          {/* Online Members */}
          {onlineMembers.length > 0 && (
            <MemberGroup 
              title={`Online — ${onlineMembers.length}`}
              members={onlineMembers}
              onSelectMember={onSelectMember}
            />
          )}

          {/* Offline Members */}
          {offlineMembers.length > 0 && (
            <MemberGroup 
              title={`Offline — ${offlineMembers.length}`}
              members={offlineMembers}
              onSelectMember={onSelectMember}
              isOffline
            />
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

function MemberGroup({ 
  title, 
  members, 
  onSelectMember,
  isOffline = false
}: { 
  title: string; 
  members: MemberWithUser[];
  onSelectMember?: (user: User) => void;
  isOffline?: boolean;
}) {
  return (
    <div className="space-y-1">
      <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide px-2">
        {title}
      </h3>
      {members.map(member => (
        <MemberItem 
          key={member.id} 
          member={member} 
          onClick={() => onSelectMember?.(member.user)}
          isOffline={isOffline}
        />
      ))}
    </div>
  );
}

function MemberItem({ 
  member, 
  onClick,
  isOffline 
}: { 
  member: MemberWithUser; 
  onClick?: () => void;
  isOffline?: boolean;
}) {
  const { user } = member;
  const displayName = member.nickname || user.displayName;
  
  const statusColors = {
    online: "bg-status-online",
    idle: "bg-status-away",
    dnd: "bg-status-busy",
    offline: "bg-status-offline",
  };

  const status = user.status as keyof typeof statusColors || "offline";

  return (
    <UserProfilePopover 
      userId={user.id} 
      onMessage={onClick}
    >
      <Button
        variant="ghost"
        className={cn(
          "w-full justify-start h-11 px-2 gap-3",
          isOffline && "opacity-50"
        )}
        data-testid={`member-${user.id}`}
      >
        <div className="relative flex-shrink-0">
          <Avatar className="w-8 h-8">
            <AvatarImage src={user.avatarUrl || undefined} />
            <AvatarFallback className="text-xs">
              {displayName.slice(0, 2).toUpperCase()}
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
              {displayName}
            </span>
            {user.isOwner && (
              <Crown className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
            )}
            {user.hasNitro && (
              <Sparkles className="w-3.5 h-3.5 text-purple-400 flex-shrink-0" />
            )}
          </div>
          {user.customStatus && (
            <p className="text-xs text-muted-foreground truncate">
              {user.customStatus}
            </p>
          )}
        </div>
      </Button>
    </UserProfilePopover>
  );
}
