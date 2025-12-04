# OverliChat

## Overview

OverliChat is a Discord-inspired real-time communication platform built with React, Express, WebSockets, and PostgreSQL. The application enables users to create and join servers, participate in text channels, send direct messages, manage friend lists, and communicate in real-time. It features a comprehensive moderation system, user presence tracking, and a Discord-like UI with light/dark themes.

The platform supports:
- Server-based communities with channels and categories
- Real-time messaging with typing indicators and reactions
- Direct messaging and friend management
- User presence and status updates
- Administrative and moderation tools
- Invite system for server discovery
- WebSocket-driven live updates

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Technology Stack:**
- **React 18** with TypeScript for UI components
- **Wouter** for client-side routing
- **TanStack Query** (React Query) for server state management and caching
- **Vite** as build tool and dev server
- **Tailwind CSS** with custom design tokens for styling
- **shadcn/ui** component library (Radix UI primitives)

**Design System:**
- Discord-inspired UI with 3-column layout: server list (72px), sidebar (240px), main content (flex)
- Custom color tokens for light/dark themes with HSL-based CSS variables
- Typography using Inter/DM Sans fonts
- Component-based architecture with reusable UI primitives

**State Management:**
- Authentication state via React Context (`AuthProvider`)
- WebSocket connection state via React Context (`WebSocketProvider`)
- Server/API state cached with React Query
- Local component state for UI interactions

**Key Components:**
- `ServerList`: Navigation between servers and DM view
- `ChannelSidebar`: Display channels organized by categories
- `DMSidebar`: Friends list and direct message conversations
- `MessageArea`: Message display and input with real-time updates
- `MemberList`: Server member list with role indicators
- `UserPanel`: User status, settings, and voice controls

### Backend Architecture

**Technology Stack:**
- **Node.js** with **Express** for HTTP server
- **WebSocket (ws)** for real-time bidirectional communication
- **Drizzle ORM** for database operations
- **PostgreSQL** as primary database
- **express-session** with connect-pg-simple for session management
- **scrypt** for password hashing

**API Design:**
- RESTful endpoints for CRUD operations
- Session-based authentication with HTTP-only cookies
- WebSocket connections authenticated via session cookies
- JSON request/response bodies

**WebSocket Architecture:**
- Persistent WebSocket connections per authenticated user
- Event-based message passing with typed events:
  - `message_create`, `message_update`, `message_delete`
  - `typing_start`, `typing_stop`
  - `presence_update`
  - `friend_request`, `friend_accept`
- Broadcast patterns for channel-specific and server-wide updates
- Connection map tracking userId to WebSocket instance

**Authentication Flow:**
1. User submits credentials to `/api/auth/login` or `/api/auth/register`
2. Server validates credentials and creates session
3. Session stored in PostgreSQL via connect-pg-simple
4. Client receives session cookie
5. Subsequent requests include cookie for authentication
6. WebSocket connections authenticate by passing userId from session

**Database Schema Design:**

Core entities:
- **users**: User accounts with authentication, profile data, status, and device tracking
- **servers**: Community spaces owned by users
- **serverMembers**: Many-to-many relationship between users and servers
- **channels**: Communication channels within servers (text, voice, announcement, rules)
- **categories**: Organizational folders for channels
- **messages**: Chat messages in channels or DMs
- **directMessages**: One-to-one or group DM conversations
- **friends**: Friend relationships between users (pending/accepted)
- **invites**: Server invite links with expiration and usage limits
- **roles**: Permission groups within servers
- **memberRoles**: Assignment of roles to server members
- **bans**: Moderation records (account, IP, device bans)
- **reactions**: Emoji reactions on messages

Key design decisions:
- UUIDs as primary keys (using `gen_random_uuid()`)
- Timestamps with `defaultNow()` for audit trails
- Soft relationships with nullable foreign keys for flexibility
- Status enums stored as text fields
- JSON fields avoided in favor of normalized relations

**File Organization:**
```
server/
  ├── index.ts          # Express app setup, middleware, logging
  ├── routes.ts         # API route handlers, WebSocket setup
  ├── storage.ts        # Data access layer (IStorage interface)
  ├── db.ts            # Database connection and Drizzle instance
  ├── static.ts        # Static file serving for production
  └── vite.ts          # Vite dev server integration

client/
  ├── src/
  │   ├── App.tsx              # Root component with routing
  │   ├── main.tsx             # React entry point
  │   ├── components/          # Reusable UI components
  │   ├── pages/               # Route-level components
  │   ├── lib/                 # Utilities and providers
  │   └── hooks/               # Custom React hooks
  └── index.html

shared/
  └── schema.ts         # Shared TypeScript types and Drizzle schema
```

### External Dependencies

**Database:**
- PostgreSQL database (provisioned via `DATABASE_URL` environment variable)
- Drizzle ORM for schema definition and queries
- Migrations managed in `/migrations` directory

**Third-Party UI Libraries:**
- **Radix UI**: Unstyled accessible component primitives
  - Dialog, Dropdown, Popover, Tooltip, Accordion, etc.
- **cmdk**: Command palette component
- **embla-carousel**: Carousel/slider component
- **lucide-react**: Icon library
- **date-fns**: Date formatting utilities

**Development Tools:**
- **tsx**: TypeScript execution for development
- **esbuild**: Server bundle compilation for production
- **Vite**: Client build tool with HMR
- **TypeScript**: Type checking across full stack

**Session Storage:**
- **connect-pg-simple**: PostgreSQL-backed session store
- Sessions stored in database for persistence across restarts

**Notable Architectural Patterns:**
- **Monorepo structure**: Client, server, and shared code in single repository
- **Type sharing**: Schema types exported from `shared/schema.ts` used by both client and server
- **Proxy pattern**: Vite dev server proxies API requests to Express in development
- **Query invalidation**: WebSocket events trigger React Query cache invalidation for real-time UI updates
- **Optimistic UI**: Client updates UI immediately before server confirmation
- **Repository pattern**: `storage.ts` abstracts database operations behind interface

**Build Process:**
1. Development: `tsx` runs server with Vite middleware for HMR
2. Production build: `script/build.ts` compiles client with Vite and server with esbuild
3. Client assets output to `dist/public`
4. Server bundled to `dist/index.cjs` with selective dependency bundling
5. Production: Node runs compiled server which serves static client files

**Security Considerations:**
- Password hashing with scrypt and salt
- HTTP-only session cookies prevent XSS attacks
- IP and device fingerprinting for ban enforcement
- Session validation on WebSocket connections
- Owner-only permissions for critical server operations
- Input validation using Zod schemas (via drizzle-zod)