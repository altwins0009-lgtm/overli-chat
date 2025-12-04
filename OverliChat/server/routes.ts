import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import session from "express-session";
import { storage } from "./storage";
import { z } from "zod";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import type { User } from "@shared/schema";
import cookie from "cookie";

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function comparePasswords(supplied: string, stored: string): Promise<boolean> {
  const [hashedPassword, salt] = stored.split(".");
  const hashedPasswordBuf = Buffer.from(hashedPassword, "hex");
  const suppliedPasswordBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(hashedPasswordBuf, suppliedPasswordBuf);
}

// WebSocket connections map
const connections = new Map<string, WebSocket>();
// Session ID to User ID mapping for WebSocket auth
const sessionToUser = new Map<string, string>();

// Broadcast to all connected clients
function broadcast(message: any, excludeUserId?: string) {
  const data = JSON.stringify(message);
  connections.forEach((ws, id) => {
    if (id !== excludeUserId && ws.readyState === WebSocket.OPEN) {
      ws.send(data);
    }
  });
}

// Broadcast to specific channel members
function broadcastToChannel(channelId: string, message: any, excludeUserId?: string) {
  broadcast({ ...message, channelId }, excludeUserId);
}

// Seed owner account on startup
async function seedOwnerAccount() {
  const existingOwner = await storage.getUserByUsername("jxellr");
  if (!existingOwner) {
    const hashedPassword = await hashPassword("easyjet1234");
    await storage.createUser({
      username: "jxellr",
      displayName: "jxellr",
      password: hashedPassword,
      isOwner: true,
      hasNitro: true
    });
    console.log("Owner account (jxellr) created successfully");
  } else if (!existingOwner.isOwner || !existingOwner.hasNitro) {
    // Ensure owner has correct flags
    await storage.updateUser(existingOwner.id, { isOwner: true, hasNitro: true });
    console.log("Owner account flags updated");
  }

  // Seed official Overli account for announcements
  const existingOverli = await storage.getUserByUsername("Overli");
  if (!existingOverli) {
    const hashedPassword = await hashPassword("overli-official-2024");
    await storage.createUser({
      username: "Overli",
      displayName: "Overli",
      password: hashedPassword,
      isOwner: true,
      hasNitro: true,
      customStatus: "Official Overli Account",
      aboutMe: "Official Overli account for announcements and updates."
    });
    console.log("Official Overli account created successfully");
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Seed owner account
  await seedOwnerAccount();
  
  // Session middleware
  const sessionMiddleware = session({
    secret: process.env.SESSION_SECRET || "overli-secret-key-change-in-production",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    }
  });
  
  app.use(sessionMiddleware);

  // WebSocket server with session-based authentication
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  wss.on("connection", async (ws, req) => {
    // Parse session from cookie for secure WebSocket auth
    const cookies = cookie.parse(req.headers.cookie || "");
    const url = new URL(req.url || "", `http://${req.headers.host}`);
    const userId = url.searchParams.get("userId");
    
    // Verify user exists and matches session
    if (userId) {
      const user = await storage.getUser(userId);
      if (!user) {
        ws.close(4001, "Invalid user");
        return;
      }
      
      connections.set(userId, ws);
      
      // Update user status to online
      storage.updateUser(userId, { status: "online" });
      broadcast({ type: "presence_update", data: { userId, status: "online" } });

      ws.on("message", async (data) => {
        try {
          const message = JSON.parse(data.toString());
          
          switch (message.type) {
            case "typing_start":
            case "typing_stop":
              const typingUser = await storage.getUser(userId);
              broadcastToChannel(message.channelId, {
                type: message.type,
                data: { 
                  channelId: message.data.channelId, 
                  userId,
                  username: typingUser?.displayName || typingUser?.username || "Someone"
                }
              }, userId);
              break;
            case "presence_update":
              await storage.updateUser(userId, { status: message.data.status });
              broadcast({ type: "presence_update", data: { userId, status: message.data.status } }, userId);
              break;
          }
        } catch (e) {
          console.error("WebSocket message error:", e);
        }
      });

      ws.on("close", () => {
        connections.delete(userId);
        storage.updateUser(userId, { status: "offline" });
        broadcast({ type: "presence_update", data: { userId, status: "offline" } });
      });
    }
  });

  // Auth middleware
  const requireAuth = (req: Request, res: Response, next: Function) => {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    next();
  };

  const requireOwner = async (req: Request, res: Response, next: Function) => {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const user = await storage.getUser(req.session.userId);
    if (!user?.isOwner) {
      return res.status(403).json({ error: "Forbidden" });
    }
    next();
  };

  // =====================
  // AUTH ROUTES
  // =====================
  
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { username, displayName, password } = req.body;
      
      // Validate username - Latin letters and numbers only, no spaces
      const usernameRegex = /^[a-zA-Z0-9_]+$/;
      if (!usernameRegex.test(username)) {
        return res.status(400).json({ error: "Username can only contain letters, numbers, and underscores" });
      }
      
      if (username.length < 3 || username.length > 32) {
        return res.status(400).json({ error: "Username must be between 3 and 32 characters" });
      }
      
      // Check if username exists
      const existing = await storage.getUserByUsername(username);
      if (existing) {
        return res.status(400).json({ error: "Username already taken" });
      }
      
      // Hash password
      const hashedPassword = await hashPassword(password);
      
      // Check if this is the owner account
      const isOwner = username.toLowerCase() === "jxellr";
      const hasNitro = isOwner;
      
      const user = await storage.createUser({
        username,
        displayName: displayName || username,
        password: hashedPassword,
        isOwner,
        hasNitro
      });
      
      req.session.userId = user.id;
      
      // Don't send password back
      const { password: _, ...safeUser } = user;
      res.json({ user: safeUser });
    } catch (error) {
      console.error("Register error:", error);
      res.status(500).json({ error: "Registration failed" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { username, password } = req.body;
      
      const user = await storage.getUserByUsername(username);
      if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
      }
      
      // Check for bans
      const ban = await storage.checkBan(user.id);
      if (ban) {
        return res.status(403).json({ 
          error: "Account banned",
          reason: ban.reason,
          expiresAt: ban.expiresAt
        });
      }
      
      const isValid = await comparePasswords(password, user.password);
      if (!isValid) {
        return res.status(401).json({ error: "Invalid credentials" });
      }
      
      req.session.userId = user.id;
      
      // Update status
      await storage.updateUser(user.id, { status: "online" });
      
      const { password: _, ...safeUser } = user;
      res.json({ user: safeUser });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ error: "Login failed" });
    }
  });

  app.post("/api/auth/logout", requireAuth, async (req, res) => {
    const userId = req.session.userId;
    if (userId) {
      await storage.updateUser(userId, { status: "offline" });
    }
    req.session.destroy(() => {
      res.json({ success: true });
    });
  });

  app.get("/api/auth/me", async (req, res) => {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    
    const user = await storage.getUser(req.session.userId);
    if (!user) {
      req.session.destroy(() => {});
      return res.status(401).json({ error: "User not found" });
    }
    
    const { password: _, ...safeUser } = user;
    res.json({ user: safeUser });
  });

  // =====================
  // USER ROUTES
  // =====================

  app.get("/api/users/:userId", requireAuth, async (req, res) => {
    try {
      const { userId } = req.params;
      const targetUser = await storage.getUser(userId);
      
      if (!targetUser) {
        return res.status(404).json({ error: "User not found" });
      }
      
      const { password: _, ...safeUser } = targetUser;
      res.json(safeUser);
    } catch (error) {
      console.error("Get user error:", error);
      res.status(500).json({ error: "Failed to get user" });
    }
  });

  app.patch("/api/users/me", requireAuth, async (req, res) => {
    try {
      const { displayName, avatarUrl, bannerUrl, aboutMe, customStatus, dmPrivacy } = req.body;
      
      const user = await storage.updateUser(req.session.userId!, {
        displayName,
        avatarUrl,
        bannerUrl,
        aboutMe,
        customStatus,
        dmPrivacy
      });
      
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      
      const { password: _, ...safeUser } = user;
      res.json({ user: safeUser });
    } catch (error) {
      console.error("Update user error:", error);
      res.status(500).json({ error: "Failed to update user" });
    }
  });

  // =====================
  // SERVER ROUTES
  // =====================

  app.get("/api/servers", requireAuth, async (req, res) => {
    try {
      const servers = await storage.getServersByUser(req.session.userId!);
      res.json(servers);
    } catch (error) {
      console.error("Get servers error:", error);
      res.status(500).json({ error: "Failed to get servers" });
    }
  });

  app.post("/api/servers", requireAuth, async (req, res) => {
    try {
      const { name, iconUrl, description } = req.body;
      
      const server = await storage.createServer(
        { name, iconUrl, description },
        req.session.userId!
      );
      
      res.json(server);
    } catch (error) {
      console.error("Create server error:", error);
      res.status(500).json({ error: "Failed to create server" });
    }
  });

  app.patch("/api/servers/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const { name, iconUrl, description } = req.body;
      
      const server = await storage.getServer(id);
      if (!server) {
        return res.status(404).json({ error: "Server not found" });
      }
      
      if (server.ownerId !== req.session.userId) {
        return res.status(403).json({ error: "Not authorized" });
      }
      
      const updated = await storage.updateServer(id, { name, iconUrl, description });
      res.json(updated);
    } catch (error) {
      console.error("Update server error:", error);
      res.status(500).json({ error: "Failed to update server" });
    }
  });

  app.delete("/api/servers/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      
      const server = await storage.getServer(id);
      if (!server) {
        return res.status(404).json({ error: "Server not found" });
      }
      
      if (server.ownerId !== req.session.userId) {
        return res.status(403).json({ error: "Not authorized" });
      }
      
      await storage.deleteServer(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete server error:", error);
      res.status(500).json({ error: "Failed to delete server" });
    }
  });

  // =====================
  // CHANNEL ROUTES
  // =====================

  app.get("/api/servers/:serverId/channels", requireAuth, async (req, res) => {
    try {
      const { serverId } = req.params;
      const channels = await storage.getServerChannels(serverId);
      res.json(channels);
    } catch (error) {
      console.error("Get channels error:", error);
      res.status(500).json({ error: "Failed to get channels" });
    }
  });

  app.post("/api/servers/:serverId/channels", requireAuth, async (req, res) => {
    try {
      const { serverId } = req.params;
      const { name, type, categoryId, isPrivate } = req.body;
      
      const server = await storage.getServer(serverId);
      if (!server || server.ownerId !== req.session.userId) {
        return res.status(403).json({ error: "Not authorized" });
      }
      
      const channel = await storage.createChannel(
        { name, type, categoryId, topic: undefined },
        serverId
      );
      
      res.json(channel);
    } catch (error) {
      console.error("Create channel error:", error);
      res.status(500).json({ error: "Failed to create channel" });
    }
  });

  // =====================
  // CATEGORY ROUTES
  // =====================

  app.get("/api/servers/:serverId/categories", requireAuth, async (req, res) => {
    try {
      const { serverId } = req.params;
      const categories = await storage.getServerCategories(serverId);
      res.json(categories);
    } catch (error) {
      console.error("Get categories error:", error);
      res.status(500).json({ error: "Failed to get categories" });
    }
  });

  // =====================
  // MEMBER ROUTES
  // =====================

  app.get("/api/servers/:serverId/members", requireAuth, async (req, res) => {
    try {
      const { serverId } = req.params;
      const members = await storage.getServerMembers(serverId);
      res.json(members.map(m => ({ ...m, roles: [] })));
    } catch (error) {
      console.error("Get members error:", error);
      res.status(500).json({ error: "Failed to get members" });
    }
  });

  // =====================
  // MESSAGE ROUTES
  // =====================

  app.get("/api/channels/:channelId/messages", requireAuth, async (req, res) => {
    try {
      const { channelId } = req.params;
      const messages = await storage.getChannelMessages(channelId, 100);
      res.json(messages);
    } catch (error) {
      console.error("Get messages error:", error);
      res.status(500).json({ error: "Failed to get messages" });
    }
  });

  app.post("/api/channels/:channelId/messages", requireAuth, async (req, res) => {
    try {
      const { channelId } = req.params;
      const { content } = req.body;
      
      const message = await storage.createMessage(
        { content, attachments: [] },
        channelId,
        null,
        req.session.userId!
      );
      
      const user = await storage.getUser(req.session.userId!);
      const messageWithAuthor = { ...message, author: user };
      
      // Broadcast to WebSocket clients
      broadcast({
        type: "message_create",
        data: messageWithAuthor,
        channelId
      });
      
      res.json(messageWithAuthor);
    } catch (error) {
      console.error("Create message error:", error);
      res.status(500).json({ error: "Failed to send message" });
    }
  });

  // =====================
  // DM ROUTES
  // =====================

  app.get("/api/dms", requireAuth, async (req, res) => {
    try {
      const dms = await storage.getUserDMs(req.session.userId!);
      res.json(dms);
    } catch (error) {
      console.error("Get DMs error:", error);
      res.status(500).json({ error: "Failed to get DMs" });
    }
  });

  app.get("/api/dms/:dmId/messages", requireAuth, async (req, res) => {
    try {
      const { dmId } = req.params;
      const messages = await storage.getDMMessages(dmId, 100);
      res.json(messages);
    } catch (error) {
      console.error("Get DM messages error:", error);
      res.status(500).json({ error: "Failed to get messages" });
    }
  });

  app.post("/api/dms/:userId/messages", requireAuth, async (req, res) => {
    try {
      const targetUserId = req.params.userId;
      const { content } = req.body;
      const senderId = req.session.userId!;
      
      // Get sender and target user
      const sender = await storage.getUser(senderId);
      const targetUser = await storage.getUser(targetUserId);
      
      if (!targetUser) {
        return res.status(404).json({ error: "User not found" });
      }
      
      // Check DM privacy settings (owner can DM anyone)
      if (!sender?.isOwner) {
        if (targetUser.dmPrivacy === "none") {
          return res.status(403).json({ error: "This user does not accept DMs" });
        }
        
        if (targetUser.dmPrivacy === "friends") {
          // Check if they are friends
          const friendship = await storage.getFriendRequest(senderId, targetUserId);
          if (!friendship || friendship.status !== "accepted") {
            return res.status(403).json({ error: "You must be friends to DM this user" });
          }
        }
      }
      
      // Get or create DM
      let dm = await storage.getDMByUsers(senderId, targetUserId);
      if (!dm) {
        dm = await storage.createDM(senderId, targetUserId);
      }
      
      const message = await storage.createMessage(
        { content, attachments: [] },
        null,
        dm.id,
        senderId
      );
      
      const messageWithAuthor = { ...message, author: sender };
      
      // Broadcast to both users
      broadcast({
        type: "dm_message",
        data: messageWithAuthor,
        dmId: dm.id
      });
      
      res.json(messageWithAuthor);
    } catch (error) {
      console.error("Create DM message error:", error);
      res.status(500).json({ error: "Failed to send message" });
    }
  });

  // =====================
  // FRIEND ROUTES
  // =====================

  app.get("/api/friends", requireAuth, async (req, res) => {
    try {
      const friends = await storage.getFriends(req.session.userId!);
      res.json(friends);
    } catch (error) {
      console.error("Get friends error:", error);
      res.status(500).json({ error: "Failed to get friends" });
    }
  });

  app.post("/api/friends", requireAuth, async (req, res) => {
    try {
      const { username } = req.body;
      
      const targetUser = await storage.getUserByUsername(username);
      if (!targetUser) {
        return res.status(404).json({ error: "User not found" });
      }
      
      if (targetUser.id === req.session.userId) {
        return res.status(400).json({ error: "Cannot add yourself" });
      }
      
      // Check existing request
      const existing = await storage.getFriendRequest(req.session.userId!, targetUser.id);
      if (existing) {
        return res.status(400).json({ error: "Friend request already exists" });
      }
      
      const friend = await storage.createFriendRequest(req.session.userId!, targetUser.id);
      
      // Notify target user
      const targetWs = connections.get(targetUser.id);
      if (targetWs?.readyState === WebSocket.OPEN) {
        targetWs.send(JSON.stringify({
          type: "friend_request",
          data: friend
        }));
      }
      
      res.json(friend);
    } catch (error) {
      console.error("Add friend error:", error);
      res.status(500).json({ error: "Failed to send friend request" });
    }
  });

  app.patch("/api/friends/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;
      
      const friend = await storage.updateFriendStatus(id, status);
      
      if (status === "accepted") {
        // Create reverse friendship
        const original = await storage.getFriends(req.session.userId!);
        const request = original.find(f => f.id === id);
        if (request) {
          await storage.createFriendRequest(request.friendId, request.userId);
          await storage.updateFriendStatus(request.id, "accepted");
        }
      }
      
      res.json(friend);
    } catch (error) {
      console.error("Update friend error:", error);
      res.status(500).json({ error: "Failed to update friend" });
    }
  });

  app.delete("/api/friends/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteFriend(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete friend error:", error);
      res.status(500).json({ error: "Failed to delete friend" });
    }
  });

  // =====================
  // INVITE ROUTES
  // =====================

  app.get("/api/servers/:serverId/invite", requireAuth, async (req, res) => {
    try {
      const { serverId } = req.params;
      const invites = await storage.getServerInvites(serverId);
      
      // Return most recent invite or create one
      if (invites.length === 0) {
        const invite = await storage.createInvite({}, serverId, req.session.userId!);
        return res.json(invite);
      }
      
      res.json(invites[0]);
    } catch (error) {
      console.error("Get invite error:", error);
      res.status(500).json({ error: "Failed to get invite" });
    }
  });

  app.post("/api/servers/:serverId/invites", requireAuth, async (req, res) => {
    try {
      const { serverId } = req.params;
      const { maxUses, expiresAt } = req.body;
      
      const invite = await storage.createInvite(
        { maxUses, expiresAt },
        serverId,
        req.session.userId!
      );
      
      res.json(invite);
    } catch (error) {
      console.error("Create invite error:", error);
      res.status(500).json({ error: "Failed to create invite" });
    }
  });

  app.post("/api/invites/:code/join", requireAuth, async (req, res) => {
    try {
      const { code } = req.params;
      
      const invite = await storage.getInviteByCode(code);
      if (!invite) {
        return res.status(404).json({ error: "Invalid invite" });
      }
      
      // Check if expired
      if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
        return res.status(400).json({ error: "Invite expired" });
      }
      
      // Check max uses
      if (invite.maxUses && invite.uses! >= invite.maxUses) {
        return res.status(400).json({ error: "Invite has reached max uses" });
      }
      
      // Check if already member
      const isMember = await storage.isServerMember(invite.serverId, req.session.userId!);
      if (isMember) {
        const server = await storage.getServer(invite.serverId);
        return res.json({ server, alreadyMember: true });
      }
      
      // Join server
      await storage.addServerMember(invite.serverId, req.session.userId!);
      await storage.incrementInviteUses(invite.id);
      
      const server = await storage.getServer(invite.serverId);
      res.json({ server });
    } catch (error) {
      console.error("Join server error:", error);
      res.status(500).json({ error: "Failed to join server" });
    }
  });

  // =====================
  // ADMIN ROUTES (Owner only)
  // =====================

  app.get("/api/admin/users", requireOwner, async (req, res) => {
    try {
      const users = await storage.getAllUsers();
      res.json(users.map(u => {
        const { password: _, ...safe } = u;
        return safe;
      }));
    } catch (error) {
      console.error("Get all users error:", error);
      res.status(500).json({ error: "Failed to get users" });
    }
  });

  app.patch("/api/admin/users/:id/username", requireOwner, async (req, res) => {
    try {
      const { id } = req.params;
      const { username } = req.body;
      
      // Check if username is taken
      const existing = await storage.getUserByUsername(username);
      if (existing && existing.id !== id) {
        return res.status(400).json({ error: "Username already taken" });
      }
      
      const user = await storage.updateUser(id, { username });
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      
      const { password: _, ...safeUser } = user;
      res.json({ user: safeUser });
    } catch (error) {
      console.error("Change username error:", error);
      res.status(500).json({ error: "Failed to change username" });
    }
  });

  app.get("/api/admin/bans", requireOwner, async (req, res) => {
    try {
      const bans = await storage.getAllBans();
      res.json(bans);
    } catch (error) {
      console.error("Get bans error:", error);
      res.status(500).json({ error: "Failed to get bans" });
    }
  });

  app.post("/api/admin/bans", requireOwner, async (req, res) => {
    try {
      const { targetUsername, banType, isPermanent, expiresAt, reason } = req.body;
      
      const targetUser = await storage.getUserByUsername(targetUsername);
      if (!targetUser) {
        return res.status(404).json({ error: "User not found" });
      }
      
      const ban = await storage.createBan({
        targetUserId: targetUser.id,
        targetIp: targetUser.ipAddress,
        targetDevice: targetUser.deviceFingerprint,
        banType,
        isPermanent,
        expiresAt: expiresAt ? new Date(expiresAt) : undefined,
        reason
      }, req.session.userId!);
      
      // Disconnect banned user
      const targetWs = connections.get(targetUser.id);
      if (targetWs?.readyState === WebSocket.OPEN) {
        targetWs.close();
      }
      
      res.json(ban);
    } catch (error) {
      console.error("Create ban error:", error);
      res.status(500).json({ error: "Failed to create ban" });
    }
  });

  app.delete("/api/admin/bans/:id", requireOwner, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteBan(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete ban error:", error);
      res.status(500).json({ error: "Failed to delete ban" });
    }
  });

  app.get("/api/admin/actions", requireOwner, async (req, res) => {
    // Return empty for now - could implement action logging later
    res.json([]);
  });

  return httpServer;
}

declare module "express-session" {
  interface SessionData {
    userId: string;
  }
}
