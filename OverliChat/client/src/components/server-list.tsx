import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Plus, Compass, MessageCircle, Sparkles, Settings } from "lucide-react";
import { useAuth } from "@/lib/auth";
import type { Server, DMWithUser } from "@shared/schema";
import { cn } from "@/lib/utils";
import { CreateServerDialog } from "./dialogs/create-server-dialog";
import { JoinServerDialog } from "./dialogs/join-server-dialog";

interface ServerListProps {
  selectedServerId: string | null;
  onSelectServer: (serverId: string | null) => void;
  onSelectDM: () => void;
  isDMView: boolean;
}

export function ServerList({ 
  selectedServerId, 
  onSelectServer, 
  onSelectDM,
  isDMView 
}: ServerListProps) {
  const { user } = useAuth();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showJoinDialog, setShowJoinDialog] = useState(false);

  const { data: servers = [] } = useQuery<Server[]>({
    queryKey: ["/api/servers"],
    enabled: !!user,
  });

  const { data: dmConversations = [] } = useQuery<DMWithUser[]>({
    queryKey: ["/api/dms"],
    enabled: !!user,
  });

  const unreadDMs = dmConversations.filter(dm => dm.lastMessage).length;

  return (
    <>
      <div className="w-[72px] bg-sidebar flex flex-col items-center py-3 gap-2">
        {/* Home / DMs button */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className={cn(
                "w-12 h-12 rounded-[24px] transition-all duration-200 relative",
                isDMView 
                  ? "bg-primary text-primary-foreground rounded-[16px]" 
                  : "bg-accent hover:rounded-[16px]"
              )}
              onClick={onSelectDM}
              data-testid="button-home"
            >
              <MessageCircle className="w-6 h-6" />
              {unreadDMs > 0 && (
                <span className="absolute -bottom-1 -right-1 w-5 h-5 bg-destructive text-destructive-foreground text-xs rounded-full flex items-center justify-center font-medium">
                  {unreadDMs > 9 ? "9+" : unreadDMs}
                </span>
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={8}>
            Direct Messages
          </TooltipContent>
        </Tooltip>

        <Separator className="w-8 bg-border/50" />

        {/* Server list */}
        <ScrollArea className="flex-1 w-full">
          <div className="flex flex-col items-center gap-2 px-3">
            {servers.map((server) => (
              <ServerIcon
                key={server.id}
                server={server}
                isSelected={selectedServerId === server.id}
                onClick={() => onSelectServer(server.id)}
              />
            ))}
          </div>
        </ScrollArea>

        <Separator className="w-8 bg-border/50" />

        {/* Actions */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="w-12 h-12 rounded-[24px] bg-accent text-accent-foreground hover:bg-primary hover:text-primary-foreground hover:rounded-[16px] transition-all duration-200"
              onClick={() => setShowCreateDialog(true)}
              data-testid="button-create-server"
            >
              <Plus className="w-6 h-6" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={8}>
            Create a Server
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="w-12 h-12 rounded-[24px] bg-accent text-accent-foreground hover:bg-primary hover:text-primary-foreground hover:rounded-[16px] transition-all duration-200"
              onClick={() => setShowJoinDialog(true)}
              data-testid="button-explore-servers"
            >
              <Compass className="w-6 h-6" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={8}>
            Join a Server
          </TooltipContent>
        </Tooltip>

        {/* Nitro indicator for owner */}
        {user?.hasNitro && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="w-12 h-12 rounded-[24px] bg-gradient-to-br from-purple-500 to-pink-500 text-white hover:opacity-90 transition-all duration-200"
                data-testid="button-nitro"
              >
                <Sparkles className="w-6 h-6" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={8}>
              Nitro Subscriber
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      <CreateServerDialog 
        open={showCreateDialog} 
        onOpenChange={setShowCreateDialog} 
      />
      <JoinServerDialog 
        open={showJoinDialog} 
        onOpenChange={setShowJoinDialog} 
      />
    </>
  );
}

function ServerIcon({ 
  server, 
  isSelected, 
  onClick 
}: { 
  server: Server; 
  isSelected: boolean; 
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className="relative group">
          {/* Selection indicator */}
          <div 
            className={cn(
              "absolute -left-3 top-1/2 -translate-y-1/2 w-1 bg-foreground rounded-r-full transition-all duration-200",
              isSelected ? "h-10" : "h-0 group-hover:h-5"
            )}
          />
          
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "w-12 h-12 p-0 transition-all duration-200",
              isSelected 
                ? "rounded-[16px]" 
                : "rounded-[24px] hover:rounded-[16px]"
            )}
            onClick={onClick}
            data-testid={`button-server-${server.id}`}
          >
            <Avatar className={cn(
              "w-12 h-12 transition-all duration-200",
              isSelected ? "rounded-[16px]" : "rounded-[24px]"
            )}>
              <AvatarImage src={server.iconUrl || undefined} alt={server.name} />
              <AvatarFallback className={cn(
                "bg-accent text-foreground font-semibold text-lg",
                isSelected ? "rounded-[16px]" : "rounded-[24px]"
              )}>
                {server.name.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
          </Button>
        </div>
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {server.name}
      </TooltipContent>
    </Tooltip>
  );
}
