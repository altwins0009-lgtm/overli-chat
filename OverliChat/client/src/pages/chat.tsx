import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { ServerList } from "@/components/server-list";
import { ChannelSidebar } from "@/components/channel-sidebar";
import { DMSidebar } from "@/components/dm-sidebar";
import { MessageArea } from "@/components/message-area";
import { MemberList } from "@/components/member-list";
import { UserPanel } from "@/components/user-panel";
import { ModerationPanel } from "@/components/moderation-panel";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/theme-provider";
import { Users, Moon, Sun } from "lucide-react";
import type { Server, Channel, DMWithUser } from "@shared/schema";

export default function ChatPage() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [selectedServerId, setSelectedServerId] = useState<string | null>(null);
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
  const [selectedDM, setSelectedDM] = useState<DMWithUser | null>(null);
  const [isDMView, setIsDMView] = useState(true);
  const [showMemberList, setShowMemberList] = useState(true);
  const [dmActiveTab, setDmActiveTab] = useState<"friends" | "dms">("friends");

  // Fetch servers
  const { data: servers = [] } = useQuery<Server[]>({
    queryKey: ["/api/servers"],
    enabled: !!user,
  });

  // Fetch channels for selected server
  const { data: channels = [] } = useQuery<Channel[]>({
    queryKey: ["/api/servers", selectedServerId, "channels"],
    enabled: !!selectedServerId,
  });

  // Get selected server and channel
  const selectedServer = servers.find(s => s.id === selectedServerId) || null;
  const selectedChannel = channels.find(c => c.id === selectedChannelId) || null;

  // Auto-select first channel when server changes
  useEffect(() => {
    if (selectedServerId && channels.length > 0 && !selectedChannelId) {
      const textChannels = channels.filter(c => c.type === "text");
      if (textChannels.length > 0) {
        setSelectedChannelId(textChannels[0].id);
      }
    }
  }, [selectedServerId, channels, selectedChannelId]);

  // Handle server selection
  const handleSelectServer = (serverId: string | null) => {
    setSelectedServerId(serverId);
    setSelectedChannelId(null);
    setSelectedDM(null);
    setIsDMView(false);
  };

  // Handle DM view
  const handleSelectDMView = () => {
    setSelectedServerId(null);
    setSelectedChannelId(null);
    setIsDMView(true);
  };

  // Handle DM selection
  const handleSelectDM = (dm: DMWithUser) => {
    setSelectedDM(dm);
    setDmActiveTab("dms");
  };

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden">
      {/* Server list */}
      <ServerList
        selectedServerId={selectedServerId}
        onSelectServer={handleSelectServer}
        onSelectDM={handleSelectDMView}
        isDMView={isDMView}
      />

      {/* Channel/DM sidebar */}
      <div className="flex flex-col bg-sidebar">
        {isDMView ? (
          <DMSidebar
            selectedDMId={selectedDM?.id || null}
            onSelectDM={handleSelectDM}
            activeTab={dmActiveTab}
            onTabChange={setDmActiveTab}
          />
        ) : (
          <ChannelSidebar
            server={selectedServer}
            selectedChannelId={selectedChannelId}
            onSelectChannel={setSelectedChannelId}
          />
        )}
        <UserPanel />
      </div>

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-12 px-4 flex items-center justify-end gap-2 border-b border-border bg-background flex-shrink-0">
          {!isDMView && selectedServer && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowMemberList(!showMemberList)}
              className={showMemberList ? "text-foreground" : "text-muted-foreground"}
              data-testid="button-toggle-members"
            >
              <Users className="w-5 h-5" />
            </Button>
          )}
          
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            data-testid="button-toggle-theme"
          >
            {theme === "dark" ? (
              <Sun className="w-5 h-5" />
            ) : (
              <Moon className="w-5 h-5" />
            )}
          </Button>

          {/* Moderation panel - only visible to owner */}
          <ModerationPanel />
        </header>

        {/* Messages + Member list */}
        <div className="flex-1 flex min-h-0">
          {isDMView ? (
            <MessageArea
              channel={null}
              dmUser={selectedDM?.otherUser}
              isDM={!!selectedDM}
            />
          ) : (
            <>
              <MessageArea channel={selectedChannel} />
              {showMemberList && selectedServerId && (
                <MemberList serverId={selectedServerId} />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
