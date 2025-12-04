import { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import type { Message, User } from "@shared/schema";

export type WSMessageType = 
  | "message_create"
  | "message_update" 
  | "message_delete"
  | "typing_start"
  | "typing_stop"
  | "presence_update"
  | "channel_update"
  | "server_update"
  | "member_join"
  | "member_leave"
  | "reaction_add"
  | "reaction_remove"
  | "friend_request"
  | "friend_accept"
  | "dm_message";

export interface WSMessage {
  type: WSMessageType;
  data: any;
  channelId?: string;
  serverId?: string;
  userId?: string;
}

interface WebSocketContextType {
  isConnected: boolean;
  sendMessage: (message: WSMessage) => void;
  subscribe: (type: WSMessageType, callback: (data: any) => void) => () => void;
  setTyping: (channelId: string, isTyping: boolean) => void;
  updatePresence: (status: string) => void;
}

const WebSocketContext = createContext<WebSocketContextType | null>(null);

export function WebSocketProvider({ children, userId }: { children: React.ReactNode; userId?: string }) {
  const [isConnected, setIsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const subscribersRef = useRef<Map<WSMessageType, Set<(data: any) => void>>>(new Map());
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>();

  const connect = useCallback(() => {
    if (!userId) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws?userId=${userId}`;
    
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setIsConnected(true);
    };

    ws.onclose = () => {
      setIsConnected(false);
      reconnectTimeoutRef.current = setTimeout(connect, 3000);
    };

    ws.onerror = () => {
      ws.close();
    };

    ws.onmessage = (event) => {
      try {
        const message: WSMessage = JSON.parse(event.data);
        const callbacks = subscribersRef.current.get(message.type);
        if (callbacks) {
          callbacks.forEach(cb => cb(message.data));
        }
      } catch (e) {
        console.error("Failed to parse WebSocket message:", e);
      }
    };

    return () => {
      ws.close();
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [userId]);

  useEffect(() => {
    const cleanup = connect();
    return () => {
      cleanup?.();
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [connect]);

  const sendMessage = useCallback((message: WSMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
    }
  }, []);

  const subscribe = useCallback((type: WSMessageType, callback: (data: any) => void) => {
    if (!subscribersRef.current.has(type)) {
      subscribersRef.current.set(type, new Set());
    }
    subscribersRef.current.get(type)!.add(callback);

    return () => {
      subscribersRef.current.get(type)?.delete(callback);
    };
  }, []);

  const setTyping = useCallback((channelId: string, isTyping: boolean) => {
    sendMessage({
      type: isTyping ? "typing_start" : "typing_stop",
      data: { channelId },
      channelId,
    });
  }, [sendMessage]);

  const updatePresence = useCallback((status: string) => {
    sendMessage({
      type: "presence_update",
      data: { status },
    });
  }, [sendMessage]);

  return (
    <WebSocketContext.Provider value={{ isConnected, sendMessage, subscribe, setTyping, updatePresence }}>
      {children}
    </WebSocketContext.Provider>
  );
}

export function useWebSocket() {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error("useWebSocket must be used within a WebSocketProvider");
  }
  return context;
}
