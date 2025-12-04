import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, boolean, timestamp, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Users table
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  password: text("password").notNull(),
  email: text("email"),
  avatarUrl: text("avatar_url"),
  bannerUrl: text("banner_url"),
  aboutMe: text("about_me"),
  status: text("status").default("offline"), // online, idle, dnd, offline
  customStatus: text("custom_status"),
  isOwner: boolean("is_owner").default(false),
  hasNitro: boolean("has_nitro").default(false),
  dmPrivacy: text("dm_privacy").default("everyone"), // everyone, friends, none
  ipAddress: text("ip_address"),
  deviceFingerprint: text("device_fingerprint"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Bans table (account, IP, device bans)
export const bans = pgTable("bans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  targetUserId: varchar("target_user_id").references(() => users.id),
  targetIp: text("target_ip"),
  targetDevice: text("target_device"),
  banType: text("ban_type").notNull(), // account, ip, device
  isPermanent: boolean("is_permanent").default(false),
  expiresAt: timestamp("expires_at"),
  reason: text("reason"),
  bannedBy: varchar("banned_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

// Servers table
export const servers = pgTable("servers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  iconUrl: text("icon_url"),
  bannerUrl: text("banner_url"),
  description: text("description"),
  ownerId: varchar("owner_id").references(() => users.id).notNull(),
  inviteCode: text("invite_code").unique(),
  boostCount: integer("boost_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// Server members
export const serverMembers = pgTable("server_members", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  serverId: varchar("server_id").references(() => servers.id).notNull(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  nickname: text("nickname"),
  joinedAt: timestamp("joined_at").defaultNow(),
});

// Roles
export const roles = pgTable("roles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  serverId: varchar("server_id").references(() => servers.id).notNull(),
  name: text("name").notNull(),
  color: text("color").default("#99aab5"),
  permissions: jsonb("permissions").default({}),
  position: integer("position").default(0),
  isDefault: boolean("is_default").default(false),
});

// Member roles
export const memberRoles = pgTable("member_roles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  memberId: varchar("member_id").references(() => serverMembers.id).notNull(),
  roleId: varchar("role_id").references(() => roles.id).notNull(),
});

// Categories for organizing channels
export const categories = pgTable("categories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  serverId: varchar("server_id").references(() => servers.id).notNull(),
  name: text("name").notNull(),
  position: integer("position").default(0),
});

// Channels
export const channels = pgTable("channels", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  serverId: varchar("server_id").references(() => servers.id).notNull(),
  categoryId: varchar("category_id").references(() => categories.id),
  name: text("name").notNull(),
  type: text("type").default("text"), // text, voice, announcement, rules
  topic: text("topic"),
  position: integer("position").default(0),
  isPrivate: boolean("is_private").default(false),
});

// Messages
export const messages = pgTable("messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  channelId: varchar("channel_id").references(() => channels.id),
  dmId: varchar("dm_id").references(() => directMessages.id),
  authorId: varchar("author_id").references(() => users.id).notNull(),
  content: text("content").notNull(),
  attachments: jsonb("attachments").default([]),
  isEdited: boolean("is_edited").default(false),
  isPinned: boolean("is_pinned").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at"),
});

// Message reactions
export const reactions = pgTable("reactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  messageId: varchar("message_id").references(() => messages.id).notNull(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  emoji: text("emoji").notNull(),
});

// Direct messages (conversation)
export const directMessages = pgTable("direct_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  user1Id: varchar("user1_id").references(() => users.id).notNull(),
  user2Id: varchar("user2_id").references(() => users.id).notNull(),
  lastMessageAt: timestamp("last_message_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Friends
export const friends = pgTable("friends", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  friendId: varchar("friend_id").references(() => users.id).notNull(),
  status: text("status").default("pending"), // pending, accepted, blocked
  createdAt: timestamp("created_at").defaultNow(),
});

// Server invites
export const invites = pgTable("invites", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  serverId: varchar("server_id").references(() => servers.id).notNull(),
  code: text("code").notNull().unique(),
  creatorId: varchar("creator_id").references(() => users.id).notNull(),
  maxUses: integer("max_uses"),
  uses: integer("uses").default(0),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  servers: many(serverMembers),
  messages: many(messages),
  friends: many(friends),
  bans: many(bans),
}));

export const serversRelations = relations(servers, ({ one, many }) => ({
  owner: one(users, { fields: [servers.ownerId], references: [users.id] }),
  members: many(serverMembers),
  channels: many(channels),
  categories: many(categories),
  roles: many(roles),
}));

export const channelsRelations = relations(channels, ({ one, many }) => ({
  server: one(servers, { fields: [channels.serverId], references: [servers.id] }),
  category: one(categories, { fields: [channels.categoryId], references: [categories.id] }),
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one, many }) => ({
  channel: one(channels, { fields: [messages.channelId], references: [channels.id] }),
  dm: one(directMessages, { fields: [messages.dmId], references: [directMessages.id] }),
  author: one(users, { fields: [messages.authorId], references: [users.id] }),
  reactions: many(reactions),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  displayName: true,
  password: true,
  email: true,
});

export const insertServerSchema = createInsertSchema(servers).pick({
  name: true,
  iconUrl: true,
  description: true,
});

export const insertChannelSchema = createInsertSchema(channels).pick({
  name: true,
  type: true,
  topic: true,
  categoryId: true,
});

export const insertCategorySchema = createInsertSchema(categories).pick({
  name: true,
});

export const insertMessageSchema = createInsertSchema(messages).pick({
  content: true,
  attachments: true,
});

export const insertBanSchema = createInsertSchema(bans).pick({
  targetUserId: true,
  targetIp: true,
  targetDevice: true,
  banType: true,
  isPermanent: true,
  expiresAt: true,
  reason: true,
});

export const insertFriendSchema = createInsertSchema(friends).pick({
  friendId: true,
});

export const insertInviteSchema = createInsertSchema(invites).pick({
  maxUses: true,
  expiresAt: true,
});

export const insertRoleSchema = createInsertSchema(roles).pick({
  name: true,
  color: true,
  permissions: true,
});

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Server = typeof servers.$inferSelect;
export type InsertServer = z.infer<typeof insertServerSchema>;
export type Channel = typeof channels.$inferSelect;
export type InsertChannel = z.infer<typeof insertChannelSchema>;
export type Category = typeof categories.$inferSelect;
export type InsertCategory = z.infer<typeof insertCategorySchema>;
export type Message = typeof messages.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Ban = typeof bans.$inferSelect;
export type InsertBan = z.infer<typeof insertBanSchema>;
export type Friend = typeof friends.$inferSelect;
export type InsertFriend = z.infer<typeof insertFriendSchema>;
export type Invite = typeof invites.$inferSelect;
export type InsertInvite = z.infer<typeof insertInviteSchema>;
export type Role = typeof roles.$inferSelect;
export type InsertRole = z.infer<typeof insertRoleSchema>;
export type ServerMember = typeof serverMembers.$inferSelect;
export type DirectMessage = typeof directMessages.$inferSelect;
export type Reaction = typeof reactions.$inferSelect;
export type MemberRole = typeof memberRoles.$inferSelect;

// Extended types for frontend
export interface UserWithStatus extends User {
  isOnline?: boolean;
}

export interface MessageWithAuthor extends Message {
  author: User;
  reactions?: ReactionWithUsers[];
}

export interface ReactionWithUsers extends Reaction {
  users: User[];
  count: number;
}

export interface ServerWithMembers extends Server {
  members: ServerMember[];
  memberCount: number;
}

export interface ChannelWithMessages extends Channel {
  messages: MessageWithAuthor[];
}

export interface DMWithUser extends DirectMessage {
  otherUser: User;
  lastMessage?: Message;
}

export interface FriendWithUser extends Friend {
  user: User;
}
