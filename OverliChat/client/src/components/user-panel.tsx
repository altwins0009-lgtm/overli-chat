import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useWebSocket } from "@/lib/websocket";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  Mic, 
  MicOff, 
  Headphones, 
  HeadphoneOff, 
  Settings, 
  Crown,
  Sparkles,
  Circle
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { UserSettingsDialog } from "./dialogs/user-settings-dialog";

export function UserPanel() {
  const { user, logout } = useAuth();
  const { updatePresence } = useWebSocket();
  const [isMuted, setIsMuted] = useState(false);
  const [isDeafened, setIsDeafened] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  if (!user) return null;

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
    offline: "Invisible",
  };

  const currentStatus = (user.status || "online") as keyof typeof statusColors;

  const handleStatusChange = (status: string) => {
    updatePresence(status);
  };

  return (
    <>
      <div className="h-[52px] bg-sidebar/80 border-t border-border px-2 flex items-center gap-2">
        {/* User info */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="flex-1 justify-start h-10 px-1 gap-2"
              data-testid="button-user-menu"
            >
              <div className="relative flex-shrink-0">
                <Avatar className="w-8 h-8">
                  <AvatarImage src={user.avatarUrl || undefined} />
                  <AvatarFallback className="text-xs">
                    {user.displayName.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div 
                  className={cn(
                    "absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-sidebar",
                    statusColors[currentStatus]
                  )}
                />
              </div>
              <div className="flex-1 min-w-0 text-left">
                <div className="flex items-center gap-1">
                  <span className="text-sm font-semibold truncate">
                    {user.displayName}
                  </span>
                  {user.isOwner && (
                    <Crown className="w-3 h-3 text-amber-500 flex-shrink-0" />
                  )}
                  {user.hasNitro && (
                    <Sparkles className="w-3 h-3 text-purple-400 flex-shrink-0" />
                  )}
                </div>
                <p className="text-xs text-muted-foreground truncate">
                  {user.customStatus || statusLabels[currentStatus]}
                </p>
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-52">
            <div className="px-2 py-1.5">
              <p className="font-semibold">{user.displayName}</p>
              <p className="text-xs text-muted-foreground">@{user.username}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => handleStatusChange("online")}>
              <Circle className="w-3 h-3 mr-2 fill-status-online text-status-online" />
              Online
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleStatusChange("idle")}>
              <Circle className="w-3 h-3 mr-2 fill-status-away text-status-away" />
              Idle
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleStatusChange("dnd")}>
              <Circle className="w-3 h-3 mr-2 fill-status-busy text-status-busy" />
              Do Not Disturb
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleStatusChange("offline")}>
              <Circle className="w-3 h-3 mr-2 fill-status-offline text-status-offline" />
              Invisible
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem 
              onClick={logout}
              className="text-destructive focus:text-destructive"
              data-testid="menu-logout"
            >
              Log Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Voice controls */}
        <div className="flex items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "h-8 w-8",
              isMuted && "text-destructive"
            )}
            onClick={() => setIsMuted(!isMuted)}
            data-testid="button-mute"
          >
            {isMuted ? (
              <MicOff className="w-4 h-4" />
            ) : (
              <Mic className="w-4 h-4" />
            )}
          </Button>
          
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "h-8 w-8",
              isDeafened && "text-destructive"
            )}
            onClick={() => setIsDeafened(!isDeafened)}
            data-testid="button-deafen"
          >
            {isDeafened ? (
              <HeadphoneOff className="w-4 h-4" />
            ) : (
              <Headphones className="w-4 h-4" />
            )}
          </Button>
          
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setShowSettings(true)}
            data-testid="button-settings"
          >
            <Settings className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <UserSettingsDialog 
        open={showSettings} 
        onOpenChange={setShowSettings} 
      />
    </>
  );
}
