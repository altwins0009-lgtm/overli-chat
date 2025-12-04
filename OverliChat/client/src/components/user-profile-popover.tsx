import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Crown, Sparkles, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { User } from "@shared/schema";

interface UserProfilePopoverProps {
  userId: string;
  children: React.ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  onMessage?: () => void;
}

export function UserProfilePopover({ 
  userId, 
  children, 
  side = "left",
  onMessage 
}: UserProfilePopoverProps) {
  const [open, setOpen] = useState(false);

  const { data: profileUser, isLoading } = useQuery<User>({
    queryKey: ["/api/users", userId],
    enabled: open && !!userId,
  });

  const statusColors = {
    online: "bg-status-online",
    idle: "bg-status-away",
    dnd: "bg-status-busy",
    offline: "bg-status-offline",
  };

  const statusLabels = {
    online: "Online",
    idle: "Idle",
    dnd: "Do Not Disturb",
    offline: "Offline",
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {children}
      </PopoverTrigger>
      <PopoverContent 
        side={side} 
        align="start"
        className="w-80 p-0 rounded-lg overflow-hidden"
      >
        {isLoading || !profileUser ? (
          <div className="h-48 bg-accent animate-pulse" />
        ) : (
          <div className="relative">
            <div 
              className="h-16 bg-gradient-to-r from-primary to-primary/50"
              style={profileUser.bannerUrl ? { 
                backgroundImage: `url(${profileUser.bannerUrl})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center'
              } : undefined}
            />
            
            <div className="px-4 pb-4">
              <div className="relative -mt-8 mb-3">
                <Avatar className="w-16 h-16 border-4 border-popover">
                  <AvatarImage src={profileUser.avatarUrl || undefined} />
                  <AvatarFallback className="text-xl">
                    {profileUser.displayName?.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div 
                  className={cn(
                    "absolute bottom-0 right-0 w-5 h-5 rounded-full border-4 border-popover",
                    statusColors[(profileUser.status as keyof typeof statusColors) || "offline"]
                  )}
                />
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-lg">
                      {profileUser.displayName}
                    </h3>
                    {profileUser.isOwner && (
                      <Crown className="w-4 h-4 text-amber-500" />
                    )}
                    {profileUser.hasNitro && (
                      <Sparkles className="w-4 h-4 text-purple-400" />
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    @{profileUser.username}
                  </p>
                </div>

                <div className="flex items-center gap-2 text-sm">
                  <div 
                    className={cn(
                      "w-2 h-2 rounded-full",
                      statusColors[(profileUser.status as keyof typeof statusColors) || "offline"]
                    )}
                  />
                  <span className="text-muted-foreground">
                    {statusLabels[(profileUser.status as keyof typeof statusLabels) || "offline"]}
                  </span>
                  {profileUser.customStatus && (
                    <span className="text-muted-foreground truncate">
                      - {profileUser.customStatus}
                    </span>
                  )}
                </div>

                {profileUser.aboutMe && (
                  <div className="bg-accent rounded-lg p-3">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase mb-1">
                      About Me
                    </h4>
                    <p className="text-sm whitespace-pre-wrap">
                      {profileUser.aboutMe}
                    </p>
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <Button 
                    size="sm" 
                    className="flex-1"
                    onClick={() => {
                      onMessage?.();
                      setOpen(false);
                    }}
                  >
                    <MessageCircle className="w-4 h-4 mr-2" />
                    Message
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
