import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Hash, 
  Volume2, 
  ChevronDown, 
  ChevronRight, 
  Plus, 
  Settings,
  Crown,
  Sparkles,
  UserPlus,
  Megaphone,
  ScrollText
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import type { Server, Channel, Category } from "@shared/schema";
import { CreateChannelDialog } from "./dialogs/create-channel-dialog";
import { ServerSettingsDialog } from "./dialogs/server-settings-dialog";
import { InviteDialog } from "./dialogs/invite-dialog";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";

interface ChannelSidebarProps {
  server: Server | null;
  selectedChannelId: string | null;
  onSelectChannel: (channelId: string) => void;
}

export function ChannelSidebar({ 
  server, 
  selectedChannelId, 
  onSelectChannel 
}: ChannelSidebarProps) {
  const { user } = useAuth();
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set());
  const [showCreateChannel, setShowCreateChannel] = useState(false);
  const [showServerSettings, setShowServerSettings] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const { data: channels = [] } = useQuery<Channel[]>({
    queryKey: ["/api/servers", server?.id, "channels"],
    enabled: !!server?.id,
  });

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ["/api/servers", server?.id, "categories"],
    enabled: !!server?.id,
  });

  if (!server) {
    return (
      <div className="w-60 bg-sidebar flex flex-col items-center justify-center p-4">
        <p className="text-muted-foreground text-center text-sm">
          Select a server to view channels
        </p>
      </div>
    );
  }

  const isOwner = server.ownerId === user?.id;

  const toggleCategory = (categoryId: string) => {
    setCollapsedCategories(prev => {
      const next = new Set(prev);
      if (next.has(categoryId)) {
        next.delete(categoryId);
      } else {
        next.add(categoryId);
      }
      return next;
    });
  };

  const channelsByCategory = categories.reduce((acc, cat) => {
    acc[cat.id] = channels.filter(ch => ch.categoryId === cat.id);
    return acc;
  }, {} as Record<string, Channel[]>);

  const uncategorizedChannels = channels.filter(ch => !ch.categoryId);

  return (
    <>
      <div className="w-60 bg-sidebar flex flex-col">
        {/* Server header */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="h-12 w-full justify-between px-4 rounded-none border-b border-border hover-elevate"
              data-testid="button-server-menu"
            >
              <div className="flex items-center gap-2 truncate">
                <span className="font-semibold truncate">{server.name}</span>
                {server.boostCount && server.boostCount > 0 && (
                  <Sparkles className="w-4 h-4 text-purple-400 flex-shrink-0" />
                )}
              </div>
              <ChevronDown className="w-4 h-4 flex-shrink-0" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuItem 
              onClick={() => setShowInvite(true)}
              data-testid="menu-invite-people"
            >
              <UserPlus className="w-4 h-4 mr-2" />
              Invite People
            </DropdownMenuItem>
            {isOwner && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  onClick={() => setShowServerSettings(true)}
                  data-testid="menu-server-settings"
                >
                  <Settings className="w-4 h-4 mr-2" />
                  Server Settings
                </DropdownMenuItem>
                <DropdownMenuItem 
                  onClick={() => {
                    setSelectedCategory(null);
                    setShowCreateChannel(true);
                  }}
                  data-testid="menu-create-channel"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Create Channel
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Channels list */}
        <ScrollArea className="flex-1">
          <div className="p-2 space-y-4">
            {/* Uncategorized channels */}
            {uncategorizedChannels.length > 0 && (
              <div className="space-y-0.5">
                {uncategorizedChannels.map(channel => (
                  <ChannelItem
                    key={channel.id}
                    channel={channel}
                    isSelected={selectedChannelId === channel.id}
                    onClick={() => onSelectChannel(channel.id)}
                  />
                ))}
              </div>
            )}

            {/* Categorized channels */}
            {categories.map(category => (
              <div key={category.id} className="space-y-0.5">
                <div className="flex items-center group">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 px-0.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide hover:text-foreground"
                    onClick={() => toggleCategory(category.id)}
                    data-testid={`button-category-${category.id}`}
                  >
                    {collapsedCategories.has(category.id) ? (
                      <ChevronRight className="w-3 h-3 mr-0.5" />
                    ) : (
                      <ChevronDown className="w-3 h-3 mr-0.5" />
                    )}
                    {category.name}
                  </Button>
                  {isOwner && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-4 w-4 ml-auto opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => {
                        setSelectedCategory(category.id);
                        setShowCreateChannel(true);
                      }}
                      data-testid={`button-add-channel-${category.id}`}
                    >
                      <Plus className="w-3 h-3" />
                    </Button>
                  )}
                </div>

                {!collapsedCategories.has(category.id) && (
                  <div className="space-y-0.5">
                    {channelsByCategory[category.id]?.map(channel => (
                      <ChannelItem
                        key={channel.id}
                        channel={channel}
                        isSelected={selectedChannelId === channel.id}
                        onClick={() => onSelectChannel(channel.id)}
                      />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </ScrollArea>
      </div>

      {server && (
        <>
          <CreateChannelDialog
            open={showCreateChannel}
            onOpenChange={setShowCreateChannel}
            serverId={server.id}
            categoryId={selectedCategory}
          />
          <ServerSettingsDialog
            open={showServerSettings}
            onOpenChange={setShowServerSettings}
            server={server}
          />
          <InviteDialog
            open={showInvite}
            onOpenChange={setShowInvite}
            serverId={server.id}
          />
        </>
      )}
    </>
  );
}

function ChannelItem({ 
  channel, 
  isSelected, 
  onClick 
}: { 
  channel: Channel; 
  isSelected: boolean; 
  onClick: () => void;
}) {
  const getChannelIcon = () => {
    switch (channel.type) {
      case "voice":
        return Volume2;
      case "announcement":
        return Megaphone;
      case "rules":
        return ScrollText;
      default:
        return Hash;
    }
  };
  
  const Icon = getChannelIcon();

  return (
    <Button
      variant="ghost"
      className={cn(
        "w-full justify-start h-8 px-2 gap-1.5 font-medium",
        isSelected 
          ? "bg-accent text-accent-foreground" 
          : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
      )}
      onClick={onClick}
      data-testid={`button-channel-${channel.id}`}
    >
      <Icon className="w-4 h-4 flex-shrink-0 opacity-70" />
      <span className="truncate">{channel.name}</span>
      {channel.isPrivate && (
        <span className="ml-auto text-xs opacity-50">Private</span>
      )}
    </Button>
  );
}
