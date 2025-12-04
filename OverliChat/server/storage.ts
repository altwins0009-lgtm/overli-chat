import { 
  users, servers, serverMembers, channels, categories, messages, 
  reactions, directMessages, friends, invites, bans, roles, memberRoles,
  type User, type InsertUser, type Server, type InsertServer,
  type Channel, type InsertChannel, type Category, type InsertCategory,
  type Message, type InsertMessage, type Ban, type InsertBan,
  type Friend, type InsertFriend, type Invite, type InsertInvite,
  type Role, type InsertRole, type ServerMember, type DirectMessage,
  type Reaction
} from "@shared/schema";
import { db } from "./db";
import { eq, and, or, desc, sql } from "drizzle-orm";
import { randomBytes } from "crypto";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser & { isOwner?: boolean; hasNitro?: boolean }): Promise<User>;
  updateUser(id: string, updates: Partial<User>): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  
  // Servers
  getServer(id: string): Promise<Server | undefined>;
  getServersByUser(userId: string): Promise<Server[]>;
  createServer(server: InsertServer, ownerId: string): Promise<Server>;
  updateServer(id: string, updates: Partial<Server>): Promise<Server | undefined>;
  deleteServer(id: string): Promise<void>;
  
  // Server Members
  addServerMember(serverId: string, userId: string): Promise<ServerMember>;
  removeServerMember(serverId: string, userId: string): Promise<void>;
  getServerMembers(serverId: string): Promise<(ServerMember & { user: User })[]>;
  isServerMember(serverId: string, userId: string): Promise<boolean>;
  
  // Channels
  getChannel(id: string): Promise<Channel | undefined>;
  getServerChannels(serverId: string): Promise<Channel[]>;
  createChannel(channel: InsertChannel, serverId: string): Promise<Channel>;
  updateChannel(id: string, updates: Partial<Channel>): Promise<Channel | undefined>;
  deleteChannel(id: string): Promise<void>;
  
  // Categories
  getServerCategories(serverId: string): Promise<Category[]>;
  createCategory(category: InsertCategory, serverId: string): Promise<Category>;
  
  // Messages
  getMessage(id: string): Promise<Message | undefined>;
  getChannelMessages(channelId: string, limit?: number): Promise<(Message & { author: User })[]>;
  getDMMessages(dmId: string, limit?: number): Promise<(Message & { author: User })[]>;
  createMessage(message: InsertMessage, channelId: string | null, dmId: string | null, authorId: string): Promise<Message>;
  updateMessage(id: string, content: string): Promise<Message | undefined>;
  deleteMessage(id: string): Promise<void>;
  
  // Direct Messages
  getDM(id: string): Promise<DirectMessage | undefined>;
  getDMByUsers(user1Id: string, user2Id: string): Promise<DirectMessage | undefined>;
  getUserDMs(userId: string): Promise<(DirectMessage & { otherUser: User; lastMessage?: Message })[]>;
  createDM(user1Id: string, user2Id: string): Promise<DirectMessage>;
  
  // Friends
  getFriends(userId: string): Promise<(Friend & { user: User })[]>;
  getFriendRequest(userId: string, friendId: string): Promise<Friend | undefined>;
  createFriendRequest(userId: string, friendId: string): Promise<Friend>;
  updateFriendStatus(id: string, status: string): Promise<Friend | undefined>;
  deleteFriend(id: string): Promise<void>;
  
  // Invites
  getInvite(id: string): Promise<Invite | undefined>;
  getInviteByCode(code: string): Promise<Invite | undefined>;
  getServerInvites(serverId: string): Promise<Invite[]>;
  createInvite(invite: InsertInvite, serverId: string, creatorId: string): Promise<Invite>;
  incrementInviteUses(id: string): Promise<void>;
  deleteInvite(id: string): Promise<void>;
  
  // Bans
  getBan(id: string): Promise<Ban | undefined>;
  getAllBans(): Promise<Ban[]>;
  getUserBans(userId: string): Promise<Ban[]>;
  checkBan(userId?: string, ip?: string, device?: string): Promise<Ban | undefined>;
  createBan(ban: InsertBan, bannedBy: string): Promise<Ban>;
  deleteBan(id: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // Users
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser & { isOwner?: boolean; hasNitro?: boolean }): Promise<User> {
    const [user] = await db
      .insert(users)
      .values({
        ...insertUser,
        isOwner: insertUser.isOwner || false,
        hasNitro: insertUser.hasNitro || false,
        status: "online"
      })
      .returning();
    return user;
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, id))
      .returning();
    return user || undefined;
  }

  async getAllUsers(): Promise<User[]> {
    return db.select().from(users);
  }

  // Servers
  async getServer(id: string): Promise<Server | undefined> {
    const [server] = await db.select().from(servers).where(eq(servers.id, id));
    return server || undefined;
  }

  async getServersByUser(userId: string): Promise<Server[]> {
    const memberServers = await db
      .select({ server: servers })
      .from(serverMembers)
      .innerJoin(servers, eq(serverMembers.serverId, servers.id))
      .where(eq(serverMembers.userId, userId));
    return memberServers.map(m => m.server);
  }

  async createServer(serverData: InsertServer, ownerId: string): Promise<Server> {
    const inviteCode = randomBytes(4).toString("hex");
    const [server] = await db
      .insert(servers)
      .values({
        ...serverData,
        ownerId,
        inviteCode
      })
      .returning();
    
    // Add owner as member
    await this.addServerMember(server.id, ownerId);
    
    // Create default channel
    await this.createChannel({ name: "general", type: "text" }, server.id);
    
    return server;
  }

  async updateServer(id: string, updates: Partial<Server>): Promise<Server | undefined> {
    const [server] = await db
      .update(servers)
      .set(updates)
      .where(eq(servers.id, id))
      .returning();
    return server || undefined;
  }

  async deleteServer(id: string): Promise<void> {
    // Delete all related data
    await db.delete(messages).where(
      sql`${messages.channelId} IN (SELECT id FROM ${channels} WHERE ${channels.serverId} = ${id})`
    );
    await db.delete(channels).where(eq(channels.serverId, id));
    await db.delete(categories).where(eq(categories.serverId, id));
    await db.delete(invites).where(eq(invites.serverId, id));
    await db.delete(serverMembers).where(eq(serverMembers.serverId, id));
    await db.delete(roles).where(eq(roles.serverId, id));
    await db.delete(servers).where(eq(servers.id, id));
  }

  // Server Members
  async addServerMember(serverId: string, userId: string): Promise<ServerMember> {
    const [member] = await db
      .insert(serverMembers)
      .values({ serverId, userId })
      .returning();
    return member;
  }

  async removeServerMember(serverId: string, userId: string): Promise<void> {
    await db
      .delete(serverMembers)
      .where(and(eq(serverMembers.serverId, serverId), eq(serverMembers.userId, userId)));
  }

  async getServerMembers(serverId: string): Promise<(ServerMember & { user: User })[]> {
    const members = await db
      .select({ member: serverMembers, user: users })
      .from(serverMembers)
      .innerJoin(users, eq(serverMembers.userId, users.id))
      .where(eq(serverMembers.serverId, serverId));
    return members.map(m => ({ ...m.member, user: m.user }));
  }

  async isServerMember(serverId: string, userId: string): Promise<boolean> {
    const [member] = await db
      .select()
      .from(serverMembers)
      .where(and(eq(serverMembers.serverId, serverId), eq(serverMembers.userId, userId)));
    return !!member;
  }

  // Channels
  async getChannel(id: string): Promise<Channel | undefined> {
    const [channel] = await db.select().from(channels).where(eq(channels.id, id));
    return channel || undefined;
  }

  async getServerChannels(serverId: string): Promise<Channel[]> {
    return db
      .select()
      .from(channels)
      .where(eq(channels.serverId, serverId))
      .orderBy(channels.position);
  }

  async createChannel(channelData: InsertChannel, serverId: string): Promise<Channel> {
    const [channel] = await db
      .insert(channels)
      .values({ ...channelData, serverId })
      .returning();
    return channel;
  }

  async updateChannel(id: string, updates: Partial<Channel>): Promise<Channel | undefined> {
    const [channel] = await db
      .update(channels)
      .set(updates)
      .where(eq(channels.id, id))
      .returning();
    return channel || undefined;
  }

  async deleteChannel(id: string): Promise<void> {
    await db.delete(messages).where(eq(messages.channelId, id));
    await db.delete(channels).where(eq(channels.id, id));
  }

  // Categories
  async getServerCategories(serverId: string): Promise<Category[]> {
    return db
      .select()
      .from(categories)
      .where(eq(categories.serverId, serverId))
      .orderBy(categories.position);
  }

  async createCategory(categoryData: InsertCategory, serverId: string): Promise<Category> {
    const [category] = await db
      .insert(categories)
      .values({ ...categoryData, serverId })
      .returning();
    return category;
  }

  // Messages
  async getMessage(id: string): Promise<Message | undefined> {
    const [message] = await db.select().from(messages).where(eq(messages.id, id));
    return message || undefined;
  }

  async getChannelMessages(channelId: string, limit = 50): Promise<(Message & { author: User })[]> {
    const result = await db
      .select({ message: messages, author: users })
      .from(messages)
      .innerJoin(users, eq(messages.authorId, users.id))
      .where(eq(messages.channelId, channelId))
      .orderBy(desc(messages.createdAt))
      .limit(limit);
    return result.map(r => ({ ...r.message, author: r.author })).reverse();
  }

  async getDMMessages(dmId: string, limit = 50): Promise<(Message & { author: User })[]> {
    const result = await db
      .select({ message: messages, author: users })
      .from(messages)
      .innerJoin(users, eq(messages.authorId, users.id))
      .where(eq(messages.dmId, dmId))
      .orderBy(desc(messages.createdAt))
      .limit(limit);
    return result.map(r => ({ ...r.message, author: r.author })).reverse();
  }

  async createMessage(
    messageData: InsertMessage, 
    channelId: string | null, 
    dmId: string | null, 
    authorId: string
  ): Promise<Message> {
    const [message] = await db
      .insert(messages)
      .values({
        ...messageData,
        channelId,
        dmId,
        authorId
      })
      .returning();
    
    // Update DM last message timestamp
    if (dmId) {
      await db
        .update(directMessages)
        .set({ lastMessageAt: new Date() })
        .where(eq(directMessages.id, dmId));
    }
    
    return message;
  }

  async updateMessage(id: string, content: string): Promise<Message | undefined> {
    const [message] = await db
      .update(messages)
      .set({ content, isEdited: true, updatedAt: new Date() })
      .where(eq(messages.id, id))
      .returning();
    return message || undefined;
  }

  async deleteMessage(id: string): Promise<void> {
    await db.delete(reactions).where(eq(reactions.messageId, id));
    await db.delete(messages).where(eq(messages.id, id));
  }

  // Direct Messages
  async getDM(id: string): Promise<DirectMessage | undefined> {
    const [dm] = await db.select().from(directMessages).where(eq(directMessages.id, id));
    return dm || undefined;
  }

  async getDMByUsers(user1Id: string, user2Id: string): Promise<DirectMessage | undefined> {
    const [dm] = await db
      .select()
      .from(directMessages)
      .where(
        or(
          and(eq(directMessages.user1Id, user1Id), eq(directMessages.user2Id, user2Id)),
          and(eq(directMessages.user1Id, user2Id), eq(directMessages.user2Id, user1Id))
        )
      );
    return dm || undefined;
  }

  async getUserDMs(userId: string): Promise<(DirectMessage & { otherUser: User; lastMessage?: Message })[]> {
    const dms = await db
      .select()
      .from(directMessages)
      .where(or(eq(directMessages.user1Id, userId), eq(directMessages.user2Id, userId)))
      .orderBy(desc(directMessages.lastMessageAt));
    
    const result = await Promise.all(dms.map(async (dm) => {
      const otherUserId = dm.user1Id === userId ? dm.user2Id : dm.user1Id;
      const [otherUser] = await db.select().from(users).where(eq(users.id, otherUserId));
      const [lastMessage] = await db
        .select()
        .from(messages)
        .where(eq(messages.dmId, dm.id))
        .orderBy(desc(messages.createdAt))
        .limit(1);
      
      return { ...dm, otherUser, lastMessage };
    }));
    
    return result;
  }

  async createDM(user1Id: string, user2Id: string): Promise<DirectMessage> {
    // Check if DM already exists
    const existing = await this.getDMByUsers(user1Id, user2Id);
    if (existing) return existing;
    
    const [dm] = await db
      .insert(directMessages)
      .values({ user1Id, user2Id })
      .returning();
    return dm;
  }

  // Friends
  async getFriends(userId: string): Promise<(Friend & { user: User })[]> {
    const friendsList = await db
      .select({ friend: friends, user: users })
      .from(friends)
      .innerJoin(users, eq(friends.friendId, users.id))
      .where(eq(friends.userId, userId));
    
    // Also get incoming requests
    const incomingRequests = await db
      .select({ friend: friends, user: users })
      .from(friends)
      .innerJoin(users, eq(friends.userId, users.id))
      .where(and(eq(friends.friendId, userId), eq(friends.status, "pending")));
    
    return [
      ...friendsList.map(f => ({ ...f.friend, user: f.user })),
      ...incomingRequests.map(f => ({ ...f.friend, user: f.user }))
    ];
  }

  async getFriendRequest(userId: string, friendId: string): Promise<Friend | undefined> {
    const [friend] = await db
      .select()
      .from(friends)
      .where(
        or(
          and(eq(friends.userId, userId), eq(friends.friendId, friendId)),
          and(eq(friends.userId, friendId), eq(friends.friendId, userId))
        )
      );
    return friend || undefined;
  }

  async createFriendRequest(userId: string, friendId: string): Promise<Friend> {
    const [friend] = await db
      .insert(friends)
      .values({ userId, friendId, status: "pending" })
      .returning();
    return friend;
  }

  async updateFriendStatus(id: string, status: string): Promise<Friend | undefined> {
    const [friend] = await db
      .update(friends)
      .set({ status })
      .where(eq(friends.id, id))
      .returning();
    return friend || undefined;
  }

  async deleteFriend(id: string): Promise<void> {
    await db.delete(friends).where(eq(friends.id, id));
  }

  // Invites
  async getInvite(id: string): Promise<Invite | undefined> {
    const [invite] = await db.select().from(invites).where(eq(invites.id, id));
    return invite || undefined;
  }

  async getInviteByCode(code: string): Promise<Invite | undefined> {
    const [invite] = await db.select().from(invites).where(eq(invites.code, code));
    return invite || undefined;
  }

  async getServerInvites(serverId: string): Promise<Invite[]> {
    return db.select().from(invites).where(eq(invites.serverId, serverId));
  }

  async createInvite(inviteData: InsertInvite, serverId: string, creatorId: string): Promise<Invite> {
    const code = randomBytes(4).toString("hex");
    const [invite] = await db
      .insert(invites)
      .values({ ...inviteData, serverId, creatorId, code })
      .returning();
    return invite;
  }

  async incrementInviteUses(id: string): Promise<void> {
    await db
      .update(invites)
      .set({ uses: sql`${invites.uses} + 1` })
      .where(eq(invites.id, id));
  }

  async deleteInvite(id: string): Promise<void> {
    await db.delete(invites).where(eq(invites.id, id));
  }

  // Bans
  async getBan(id: string): Promise<Ban | undefined> {
    const [ban] = await db.select().from(bans).where(eq(bans.id, id));
    return ban || undefined;
  }

  async getAllBans(): Promise<Ban[]> {
    return db.select().from(bans).orderBy(desc(bans.createdAt));
  }

  async getUserBans(userId: string): Promise<Ban[]> {
    return db.select().from(bans).where(eq(bans.targetUserId, userId));
  }

  async checkBan(userId?: string, ip?: string, device?: string): Promise<Ban | undefined> {
    const conditions = [];
    if (userId) conditions.push(eq(bans.targetUserId, userId));
    if (ip) conditions.push(eq(bans.targetIp, ip));
    if (device) conditions.push(eq(bans.targetDevice, device));
    
    if (conditions.length === 0) return undefined;
    
    const [ban] = await db
      .select()
      .from(bans)
      .where(or(...conditions));
    
    // Check if ban is expired
    if (ban && ban.expiresAt && new Date(ban.expiresAt) < new Date()) {
      await this.deleteBan(ban.id);
      return undefined;
    }
    
    return ban || undefined;
  }

  async createBan(banData: InsertBan, bannedBy: string): Promise<Ban> {
    const [ban] = await db
      .insert(bans)
      .values({ ...banData, bannedBy })
      .returning();
    return ban;
  }

  async deleteBan(id: string): Promise<void> {
    await db.delete(bans).where(eq(bans.id, id));
  }
}

export const storage = new DatabaseStorage();
