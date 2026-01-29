# FlowState - Design Guidelines

## Brand Identity
**Purpose**: A music app that delivers truly random playlist shuffles while intelligently avoiding artist/album repetition, for listeners tired of predictable shuffle algorithms.

**Aesthetic Direction**: **Refined Minimalism** - Premium dark aesthetic with breathing room. Think luxury headphones, not busy streaming apps. The memorable element is **dynamic motion**: subtle animations that respond to music state (playing, paused, shuffling), making the interface feel alive without distraction.

**Differentiation**: Every shuffle feels fresh. The interface celebrates discovery through clean visual hierarchies and smooth transitions that mirror music flow.

## Navigation Architecture
**Root Navigation**: Tab Bar (4 tabs) with floating shuffle action button

**Screens**:
1. **Home** - Currently playing, recent shuffles, quick actions
2. **Playlists** - All user playlists in grid layout
3. **Discover** - Personalized song suggestions from new artists
4. **Profile** - User info, listening stats, settings access

**Modals**: Login/Signup, Create Playlist, Add to Playlist, Settings (from Profile)

## Screen-by-Screen Specifications

### Login/Signup
- Stack navigation with transitions
- Centered content, no header
- Options: Apple Sign-In (primary), Email/Password, Phone/Password
- Privacy policy & terms links at bottom
- Safe area: top/bottom insets + Spacing.xl

### Home
- Transparent header with app logo (centered), settings icon (right)
- Scrollable content showing currently playing card, recent shuffle history
- Floating shuffle button (bottom center, above tab bar)
- Empty state: "No shuffle history yet" with decorative music wave illustration
- Safe area: top headerHeight + Spacing.xl, bottom tabBarHeight + 80

### Playlists
- Header with "Playlists" title, add playlist button (right), search bar
- Grid layout (2 columns) of playlist cards with cover art
- Pull to refresh
- Empty state: "Create your first playlist" with illustration
- Safe area: top headerHeight + Spacing.xl, bottom tabBarHeight + Spacing.xl

### Playlist Detail
- Stack navigation with back button, overflow menu (right)
- Hero image of playlist cover, title, song count
- Scrollable song list
- Shuffle button (prominent, below hero)
- Safe area: top Spacing.xl, bottom insets.bottom + Spacing.xl

### Discover
- Transparent header with "Discover" title
- Scrollable feed of suggested songs/artists in cards
- Each card has preview play button
- Empty state: "Building your recommendations..." with illustration
- Safe area: top headerHeight + Spacing.xl, bottom tabBarHeight + Spacing.xl

### Profile
- Transparent header, settings icon (right)
- User avatar (editable), display name
- Listening statistics cards (total shuffles, favorite artists)
- Settings link at bottom
- Safe area: top headerHeight + Spacing.xl, bottom tabBarHeight + Spacing.xl

### Settings
- Modal presentation
- Header with "Settings" title, close button (right)
- Scrollable form: notifications, connected services (Apple Music/Spotify), account actions
- Safe area: top Spacing.xl, bottom insets.bottom + Spacing.xl

## Color Palette
- **Background**: #0A0A0A (deep black with warmth)
- **Surface**: #1A1A1A (elevated cards)
- **Primary**: #A855F7 (vibrant purple - for shuffle button, active states)
- **Secondary**: #2A2A2A (subtle borders, dividers)
- **Text Primary**: #FFFFFF
- **Text Secondary**: #B3B3B3
- **Semantic Success**: #22C55E (green)
- **Semantic Error**: #FF4D6A

## Typography
- **Font**: Google Font **"Inter"** (clean, modern, excellent legibility)
- **Scale**:
  - Display: Inter Bold 32px (playlist titles)
  - Title: Inter SemiBold 24px (screen headers)
  - Headline: Inter SemiBold 18px (card titles)
  - Body: Inter Regular 16px
  - Caption: Inter Regular 14px (metadata)

## Visual Design
- **Cards**: Surface color with 16px border radius, no shadow
- **Buttons**: Primary buttons use Primary color with 12px radius
- **Floating Shuffle Button**: Primary color, 64px circular, subtle shadow (offset 0/2, opacity 0.10, radius 2)
- **Icons**: Feather icons, white or text-secondary color
- **Touch Feedback**: Reduce opacity to 0.7 on press
- **Transitions**: 200ms ease-in-out for all state changes

## Assets to Generate
1. **icon.png** - App icon: Abstract waveform/shuffle symbol in Primary purple color on dark background
2. **splash-icon.png** - Same as app icon
3. **empty-shuffle.png** - WHERE: Home screen empty state. Gentle abstract music waves in muted purple/gray tones
4. **empty-playlists.png** - WHERE: Playlists screen empty state. Simple playlist icon with subtle purple gradient
5. **empty-discover.png** - WHERE: Discover screen empty state. Constellation-like dots connecting (discovery metaphor)
6. **default-avatar.png** - WHERE: Profile screen. Minimal geometric avatar in Primary purple color
7. **default-playlist-cover.png** - WHERE: Playlists without custom art. Abstract gradient in brand purple colors