# Overli Design Guidelines

## Design Approach
**Reference-Based: Discord-Inspired Communication Platform**

Drawing from Discord's proven UX patterns while maintaining originality. Key principles:
- **Information density**: Maximize visible content without clutter
- **Instant clarity**: Users should immediately understand state and context
- **Consistent hierarchy**: Clear visual priority for active/inactive states
- **Functional minimalism**: Every element serves a purpose

## Typography

**Font Stack**: Use Inter or DM Sans via Google Fonts CDN
- **Display/Headers**: 600-700 weight, 24-32px
- **Body/Messages**: 400-500 weight, 14-16px
- **Labels/Meta**: 500 weight, 12-14px, uppercase tracking for categories
- **Usernames**: 600 weight, 14px
- **Timestamps**: 400 weight, 11px, reduced opacity

## Layout System

**Spacing Primitives**: Use Tailwind units of **2, 3, 4, 6, 8** for consistency
- Component padding: `p-3`, `p-4`
- Message spacing: `space-y-2`, `space-y-3`
- Section gaps: `gap-4`, `gap-6`
- Container margins: `m-4`, `m-6`, `m-8`

**Grid Structure**:
- **3-column layout**: Server list (64px) | Channel sidebar (240px) | Main content (flex-1)
- Server list: Fixed width, icon-only, vertical scroll
- Channel sidebar: Collapsible categories, nested channel lists
- Main area: Message feed + member list (200px, toggleable)

## Component Library

### Navigation & Structure
- **Server Icons**: 48px circles with 12px rounded squares on hover, stack vertically
- **Channel List**: Nested tree structure, category headers with collapse arrows, hashtag/speaker icons for channel types
- **Top Bar**: Fixed height (48px), channel name + description left, search/members/settings right
- **User Status Bar**: Bottom-fixed (52px), avatar (32px) + username + status controls

### Messaging
- **Message Cards**: Compact mode (no avatar repetition for consecutive messages from same user), avatar (40px) on first message, username + timestamp inline, message content with word wrap
- **Message Input**: Fixed bottom, multi-line textarea with auto-expand (max 10 rows), attachment + emoji buttons, send button
- **Typing Indicators**: Small text below input, "Username is typing..." with animated dots
- **Reactions**: Small emoji bubbles below messages, count badge, click to add/remove

### User Interface
- **Modals**: Centered overlays (max-w-md to max-w-2xl), semi-transparent backdrop, close button top-right
- **Forms**: Stacked inputs with labels, full-width fields, helper text below, error states in accent color
- **Badges**: Small pills (Owner, Nitro), positioned next to usernames, icon + text or icon-only
- **Avatars**: Circular, sizes: 24px (small), 32px (default), 40px (messages), 80px (profiles)

### Owner Moderation Panel
- **Access**: Hidden icon in top-right (visible only to jxellr account)
- **Panel Layout**: Slide-in sidebar (360px) from right, tabbed sections (Bans, Username Changes, User Lookup)
- **Ban Interface**: User search, ban type radio buttons (Account/IP/Device), duration selector (Permanent/Temporary with date picker), reason textarea, confirm button
- **Action Log**: Recent moderation actions with timestamps, reversible actions

### Server & Channel Management
- **Server Settings**: Modal with tabbed navigation, overview/roles/channels/moderation sections
- **Invite Creator**: Modal with options (expiration, max uses), generated link with copy button
- **Member List**: Right sidebar, role-grouped users, status indicators (green/yellow/gray dots)

### Friend & DM System
- **Friends List**: Left sidebar view, tabs (All/Pending/Blocked), user cards with status and message button
- **DM Channels**: Mixed with server list, use @ icon, show last message preview
- **Friend Requests**: Notification badge, accept/decline buttons

### Premium Features (Nitro)
- **Badge Display**: Sparkle icon next to username in messages and profiles
- **Profile Enhancements**: Animated avatars (GIF support), custom banner (300px height), about me section

## Spacing & Density

- **Message density**: 2-4px between messages from same user, 16px between different users
- **Sidebar padding**: `px-2 py-1` for channel items, `px-3 py-2` for categories
- **Content padding**: `p-4` for main containers, `p-6` for modals
- **Vertical rhythm**: Consistent 4px/8px grid alignment

## Interactive States

- **Hover**: Slight background tint, 150ms transition
- **Active/Selected**: Stronger background, left border accent (4px)
- **Focus**: Outline ring on keyboard navigation
- **Disabled**: 50% opacity, no pointer events

## Images

**Profile Pictures**: User-uploaded avatars throughout app (messages, member list, profiles)
**Server Icons**: Custom server branding in server list
**Message Attachments**: Inline image/video previews with lightbox on click, max-width constraints

**No hero images** - This is a functional web application, not a marketing site.

## Accessibility

- Keyboard navigation: Tab through channels, messages, and controls
- ARIA labels: Screen reader support for all interactive elements
- Focus indicators: Visible focus rings on all inputs and buttons
- Status indicators: Text + visual (not color-only)

## Layout Behavior

- **Responsive**: Collapse server list to hamburger menu on mobile (<768px), full-screen channel view, bottom navigation
- **Scrolling**: Infinite scroll in message feed, auto-scroll to bottom on new messages, sticky date separators
- **Real-time updates**: WebSocket-driven, instant message appearance, typing indicators, presence changes