import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { 
  Crown, 
  Sparkles, 
  MessageCircle, 
  UserPlus,
  MoreHorizontal
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { User } from "@shared/schema";
import { format } from "date-fns";

interface UserProfilePopupProps {
  user: User;
  children: React.ReactNode;
  onMessage?: () => void;
  onAddFriend?: () => void;
}

export function UserProfilePopup({ 
  user, 
  children, 
  onMessage, 
  onAddFriend 
}: UserProfilePopupProps) {
  const statusColors = {
    online: "bg-status-online",
    idle: "bg-status-away",
    dnd: "bg-status-busy",
    offline: "bg-status-offline",
  };

  const status = (user.status || "offline") as keyof typeof statusColors;

  return (
    <Popover>
      <PopoverTrigger asChild>
        {children}
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0 overflow-hidden" align="start">
        {/* Banner */}
        <div 
          className="h-16 bg-gradient-to-br from-primary/50 to-primary"
          style={user.bannerUrl ? { 
            backgroundImage: `url(${user.bannerUrl})`,
            backgroundSize: "cover",
            backgroundPosition: "center"
          } : undefined}
        />
        
        {/* Content */}
        <div className="relative px-4 pb-4">
          {/* Avatar */}
          <div className="absolute -top-8 left-4">
            <div className="relative">
              <Avatar className="w-16 h-16 border-4 border-popover">
                <AvatarImage src={user.avatarUrl || undefined} />
                <AvatarFallback className="text-xl">
                  {user.displayName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div 
                className={cn(
                  "absolute bottom-0 right-0 w-5 h-5 rounded-full border-4 border-popover",
                  statusColors[status]
                )}
              />
            </div>
          </div>

          {/* User info */}
          <div className="pt-10">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-bold text-lg">{user.displayName}</h3>
              {user.isOwner && (
                <Badge className="bg-amber-500/20 text-amber-500 gap-0.5">
                  <Crown className="w-3 h-3" />
                  Owner
                </Badge>
              )}
              {user.hasNitro && (
                <Badge className="bg-purple-500/20 text-purple-400 gap-0.5">
                  <Sparkles className="w-3 h-3" />
                  Nitro
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground">@{user.username}</p>

            {user.customStatus && (
              <p className="text-sm mt-2">{user.customStatus}</p>
            )}

            {user.aboutMe && (
              <div className="mt-3 p-3 bg-accent rounded-lg">
                <h4 className="text-xs font-semibold uppercase text-muted-foreground mb-1">
                  About Me
                </h4>
                <p className="text-sm">{user.aboutMe}</p>
              </div>
            )}

            <div className="mt-3 p-3 bg-accent rounded-lg">
              <h4 className="text-xs font-semibold uppercase text-muted-foreground mb-1">
                Member Since
              </h4>
              <p className="text-sm">
                {user.createdAt 
                  ? format(new Date(user.createdAt), "MMM d, yyyy")
                  : "Unknown"
                }
              </p>
            </div>

            {/* Actions */}
            <div className="flex gap-2 mt-4">
              {onMessage && (
                <Button 
                  className="flex-1"
                  onClick={onMessage}
                  data-testid="button-message-user"
                >
                  <MessageCircle className="w-4 h-4 mr-2" />
                  Message
                </Button>
              )}
              {onAddFriend && (
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={onAddFriend}
                  data-testid="button-add-friend"
                >
                  <UserPlus className="w-4 h-4" />
                </Button>
              )}
              <Button variant="secondary" size="icon">
                <MoreHorizontal className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
