import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useWebSocket } from "@/lib/websocket";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Hash, 
  Send, 
  Smile, 
  PlusCircle,
  Crown,
  Sparkles,
  MoreHorizontal,
  Edit2,
  Trash2,
  Pin
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Channel, MessageWithAuthor, User } from "@shared/schema";
import { format, isToday, isYesterday } from "date-fns";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmojiPicker } from "./emoji-picker";

interface MessageAreaProps {
  channel: Channel | null;
  dmUser?: User | null;
  isDM?: boolean;
}

export function MessageArea({ channel, dmUser, isDM = false }: MessageAreaProps) {
  const { user } = useAuth();
  const { subscribe, sendMessage: wsSend, setTyping } = useWebSocket();
  const [messageContent, setMessageContent] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();

  const channelId = channel?.id;
  const dmId = dmUser?.id;

  const { data: messages = [], isLoading } = useQuery<MessageWithAuthor[]>({
    queryKey: isDM ? ["/api/dms", dmId, "messages"] : ["/api/channels", channelId, "messages"],
    enabled: isDM ? !!dmId : !!channelId,
  });

  const sendMessageMutation = useMutation({
    mutationFn: async (content: string) => {
      if (isDM) {
        return apiRequest("POST", `/api/dms/${dmId}/messages`, { content });
      }
      return apiRequest("POST", `/api/channels/${channelId}/messages`, { content });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ 
        queryKey: isDM ? ["/api/dms", dmId, "messages"] : ["/api/channels", channelId, "messages"]
      });
      setMessageContent("");
    },
  });

  // Subscribe to real-time messages
  useEffect(() => {
    const unsubMessage = subscribe("message_create", (data) => {
      if ((isDM && data.dmId === dmId) || (!isDM && data.channelId === channelId)) {
        queryClient.invalidateQueries({ 
          queryKey: isDM ? ["/api/dms", dmId, "messages"] : ["/api/channels", channelId, "messages"]
        });
      }
    });

    const unsubTyping = subscribe("typing_start", (data) => {
      if (data.channelId === channelId && data.userId !== user?.id) {
        setTypingUsers(prev => [...new Set([...prev, data.username])]);
      }
    });

    const unsubTypingStop = subscribe("typing_stop", (data) => {
      if (data.channelId === channelId) {
        setTypingUsers(prev => prev.filter(u => u !== data.username));
      }
    });

    return () => {
      unsubMessage();
      unsubTyping();
      unsubTypingStop();
    };
  }, [subscribe, channelId, dmId, isDM, user?.id]);

  // Auto-scroll to bottom on new messages or channel change
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, channelId, dmId, scrollToBottom]);

  const handleTyping = useCallback(() => {
    if (channelId) {
      setTyping(channelId, true);
      
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      
      typingTimeoutRef.current = setTimeout(() => {
        setTyping(channelId, false);
      }, 3000);
    }
  }, [channelId, setTyping]);

  const handleSendMessage = () => {
    if (messageContent.trim()) {
      sendMessageMutation.mutate(messageContent.trim());
      if (channelId) {
        setTyping(channelId, false);
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const addEmoji = (emoji: string) => {
    setMessageContent(prev => prev + emoji);
    setShowEmojiPicker(false);
    textareaRef.current?.focus();
  };

  // Group messages by date and author
  const groupedMessages = messages.reduce((groups, message, index) => {
    const messageDate = new Date(message.createdAt!);
    const dateKey = format(messageDate, "yyyy-MM-dd");
    
    if (!groups[dateKey]) {
      groups[dateKey] = [];
    }
    
    const prevMessage = messages[index - 1];
    const isSameAuthor = prevMessage?.authorId === message.authorId;
    const isWithinTimeWindow = prevMessage && 
      (messageDate.getTime() - new Date(prevMessage.createdAt!).getTime()) < 5 * 60 * 1000;
    
    groups[dateKey].push({
      ...message,
      showHeader: !isSameAuthor || !isWithinTimeWindow,
    });
    
    return groups;
  }, {} as Record<string, (MessageWithAuthor & { showHeader: boolean })[]>);

  if (!channel && !isDM) {
    return (
      <div className="flex-1 flex items-center justify-center bg-background">
        <div className="text-center space-y-2">
          <Hash className="w-16 h-16 mx-auto text-muted-foreground/30" />
          <p className="text-muted-foreground">Select a channel to start chatting</p>
        </div>
      </div>
    );
  }

  if (channel?.type === "voice") {
    return (
      <div className="flex-1 flex flex-col bg-background">
        <div className="h-12 px-4 flex items-center gap-2 border-b border-border flex-shrink-0">
          <Hash className="w-5 h-5 text-muted-foreground" />
          <span className="font-semibold">{channel?.name}</span>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-4 max-w-md">
            <div className="w-24 h-24 rounded-full bg-primary/20 flex items-center justify-center mx-auto">
              <Hash className="w-12 h-12 text-primary" />
            </div>
            <h2 className="text-2xl font-bold">{channel?.name}</h2>
            <p className="text-muted-foreground">
              Voice channel - Join with other members to chat via voice and video
            </p>
            <Button size="lg" className="gap-2">
              Join Voice
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const formatDateHeader = (dateStr: string) => {
    const date = new Date(dateStr);
    if (isToday(date)) return "Today";
    if (isYesterday(date)) return "Yesterday";
    return format(date, "MMMM d, yyyy");
  };

  return (
    <div className="flex-1 flex flex-col bg-background">
      {/* Channel header */}
      <div className="h-12 px-4 flex items-center gap-2 border-b border-border flex-shrink-0">
        {isDM ? (
          <>
            <Avatar className="w-6 h-6">
              <AvatarImage src={dmUser?.avatarUrl || undefined} />
              <AvatarFallback className="text-xs">
                {dmUser?.displayName?.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <span className="font-semibold">{dmUser?.displayName}</span>
          </>
        ) : (
          <>
            <Hash className="w-5 h-5 text-muted-foreground" />
            <span className="font-semibold">{channel?.name}</span>
            {channel?.topic && (
              <>
                <div className="w-px h-6 bg-border mx-2" />
                <span className="text-sm text-muted-foreground truncate">
                  {channel.topic}
                </span>
              </>
            )}
          </>
        )}
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 px-4" ref={scrollRef}>
        {isLoading ? (
          <div className="space-y-4 py-4">
            {[1, 2, 3, 4, 5].map(i => (
              <MessageSkeleton key={i} />
            ))}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full py-8">
            <div className="w-16 h-16 rounded-full bg-accent flex items-center justify-center mb-4">
              <Hash className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-bold mb-2">
              Welcome to #{channel?.name}!
            </h3>
            <p className="text-muted-foreground text-center max-w-md">
              This is the beginning of the channel. Send a message to start the conversation.
            </p>
          </div>
        ) : (
          <div className="py-4 space-y-4">
            {Object.entries(groupedMessages).map(([date, dateMessages]) => (
              <div key={date}>
                {/* Date separator */}
                <div className="flex items-center gap-2 my-4">
                  <div className="flex-1 h-px bg-border" />
                  <span className="text-xs text-muted-foreground font-medium px-2">
                    {formatDateHeader(date)}
                  </span>
                  <div className="flex-1 h-px bg-border" />
                </div>

                {/* Messages for this date */}
                <div className="space-y-0.5">
                  {dateMessages.map(message => (
                    <MessageItem 
                      key={message.id} 
                      message={message} 
                      showHeader={message.showHeader}
                      currentUserId={user?.id}
                    />
                  ))}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}
      </ScrollArea>

      {/* Typing indicator */}
      {typingUsers.length > 0 && (
        <div className="px-4 py-1 text-sm text-muted-foreground flex items-center gap-2">
          <div className="flex gap-0.5">
            <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
            <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
            <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
          </div>
          <span>
            {typingUsers.length === 1 
              ? `${typingUsers[0]} is typing...`
              : typingUsers.length === 2
              ? `${typingUsers[0]} and ${typingUsers[1]} are typing...`
              : typingUsers.length === 3
              ? `${typingUsers[0]}, ${typingUsers[1]}, and ${typingUsers[2]} are typing...`
              : "A lot of people are typing..."
            }
          </span>
        </div>
      )}

      {/* Message input */}
      <div className="p-4 pt-0">
        <div className="relative bg-accent rounded-lg">
          <div className="flex items-end gap-2 p-2">
            <Button
              variant="ghost"
              size="icon"
              className="flex-shrink-0"
              data-testid="button-attach-file"
            >
              <PlusCircle className="w-5 h-5" />
            </Button>
            
            <Textarea
              ref={textareaRef}
              value={messageContent}
              onChange={(e) => {
                setMessageContent(e.target.value);
                handleTyping();
              }}
              onKeyDown={handleKeyDown}
              placeholder={`Message ${isDM ? dmUser?.displayName : `#${channel?.name}`}`}
              className="min-h-[40px] max-h-[200px] resize-none border-0 bg-transparent focus-visible:ring-0 text-foreground placeholder:text-muted-foreground"
              data-testid="input-message"
            />

            <div className="flex items-center gap-1 flex-shrink-0">
              <div className="relative">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                  data-testid="button-emoji"
                >
                  <Smile className="w-5 h-5" />
                </Button>
                {showEmojiPicker && (
                  <div className="absolute bottom-full right-0 mb-2">
                    <EmojiPicker onSelect={addEmoji} onClose={() => setShowEmojiPicker(false)} />
                  </div>
                )}
              </div>
              
              <Button
                variant="ghost"
                size="icon"
                onClick={handleSendMessage}
                disabled={!messageContent.trim() || sendMessageMutation.isPending}
                data-testid="button-send-message"
              >
                <Send className="w-5 h-5" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MessageContent({ content, className }: { content: string; className?: string }) {
  const parts = content.split(/(@\w+)/g);
  
  return (
    <p className={cn("text-foreground break-words whitespace-pre-wrap", className)}>
      {parts.map((part, index) => {
        if (part.startsWith("@")) {
          return (
            <span 
              key={index}
              className="bg-primary/20 text-primary rounded px-1 hover:bg-primary/30 cursor-pointer"
            >
              {part}
            </span>
          );
        }
        return part;
      })}
    </p>
  );
}

function MessageItem({ 
  message, 
  showHeader,
  currentUserId
}: { 
  message: MessageWithAuthor & { showHeader: boolean };
  currentUserId?: string;
}) {
  const isOwner = message.author?.isOwner;
  const hasNitro = message.author?.hasNitro;
  const isOwnMessage = message.authorId === currentUserId;

  return (
    <div 
      className={cn(
        "group relative px-4 py-0.5 hover:bg-accent/30 rounded transition-colors",
        showHeader && "mt-4 pt-2"
      )}
      data-testid={`message-${message.id}`}
    >
      {showHeader ? (
        <div className="flex items-start gap-4">
          <Avatar className="w-10 h-10 flex-shrink-0 mt-0.5">
            <AvatarImage src={message.author?.avatarUrl || undefined} />
            <AvatarFallback>
              {message.author?.displayName?.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold hover:underline cursor-pointer">
                {message.author?.displayName}
              </span>
              {isOwner && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-amber-500/20 text-amber-500 rounded text-xs font-medium">
                  <Crown className="w-3 h-3" />
                  Owner
                </span>
              )}
              {hasNitro && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-purple-500/20 text-purple-400 rounded text-xs font-medium">
                  <Sparkles className="w-3 h-3" />
                  Nitro
                </span>
              )}
              <span className="text-xs text-muted-foreground">
                {format(new Date(message.createdAt!), "h:mm a")}
              </span>
              {message.isEdited && (
                <span className="text-xs text-muted-foreground">(edited)</span>
              )}
            </div>
            <MessageContent content={message.content} />
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-4">
          <span className="w-10 text-xs text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity text-right flex-shrink-0 pt-1">
            {format(new Date(message.createdAt!), "h:mm")}
          </span>
          <MessageContent content={message.content} className="flex-1" />
        </div>
      )}

      {/* Message actions */}
      <div className="absolute right-2 -top-3 opacity-0 group-hover:opacity-100 transition-opacity">
        <div className="flex items-center gap-0.5 bg-popover border border-border rounded-md shadow-lg p-0.5">
          <Button variant="ghost" size="icon" className="h-7 w-7">
            <Smile className="w-4 h-4" />
          </Button>
          {isOwnMessage && (
            <>
              <Button variant="ghost" size="icon" className="h-7 w-7">
                <Edit2 className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive">
                <Trash2 className="w-4 h-4" />
              </Button>
            </>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7">
                <MoreHorizontal className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>
                <Pin className="w-4 h-4 mr-2" />
                Pin Message
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}

function MessageSkeleton() {
  return (
    <div className="flex items-start gap-4 px-4">
      <Skeleton className="w-10 h-10 rounded-full" />
      <div className="flex-1 space-y-2">
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-12" />
        </div>
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
    </div>
  );
}
