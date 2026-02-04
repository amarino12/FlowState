# FlowState - Smart Playlist Shuffle App

## Overview
FlowState is a music app that delivers truly random playlist shuffles while intelligently avoiding artist/album repetition. Built for music listeners who are tired of predictable shuffle algorithms.

## Project Architecture
- **Frontend**: React Native with Expo (port 8081)
- **Backend**: Express.js (port 5000)
- **State Management**: React Query for server state
- **Navigation**: React Navigation with bottom tabs (Home, Playlists, Discover, Profile)

## Key Features
- Smart shuffle algorithm that prevents consecutive songs from the same artist or album
- 4-tab navigation: Home, Playlists, Discover, Profile
- "Shuffle All Songs" button on Home screen (shuffles songs from all playlists)
- Each playlist has its own shuffle button (shuffles only that playlist's songs)
- Playlist management with grid view
- Song discovery with personalized recommendations
- Dark theme with vibrant purple (#A855F7) accent
- Continue as Guest option for exploring without an account

## Design System
- **Colors**: Dark background (#0A0A0A), Purple accent (#A855F7)
- **Typography**: Inter font family (Regular, SemiBold, Bold)
- **Spacing**: Uses consistent spacing scale from theme.ts
- **Components**: Button, Card, EmptyState, SongItem, PlaylistCard

## File Structure
```
client/
├── App.tsx                    # App entry with fonts and navigation
├── components/                # Reusable UI components
│   ├── Button.tsx
│   ├── Card.tsx
│   ├── EmptyState.tsx
│   ├── FloatingShuffleButton.tsx
│   ├── PlaylistCard.tsx
│   ├── SongItem.tsx
│   └── ...
├── screens/                   # App screens
│   ├── HomeScreen.tsx
│   ├── PlaylistsScreen.tsx
│   ├── DiscoverScreen.tsx
│   ├── ProfileScreen.tsx
│   ├── PlaylistDetailScreen.tsx
│   ├── ShuffleResultScreen.tsx
│   ├── SettingsScreen.tsx
│   └── CreatePlaylistScreen.tsx
├── navigation/               # Navigation structure
│   ├── RootStackNavigator.tsx
│   ├── MainTabNavigator.tsx
│   └── ...Stack navigators
├── data/mockData.ts          # Mock data and smart shuffle algorithm
├── types/music.ts            # TypeScript interfaces
└── constants/theme.ts        # Design tokens

server/
├── index.ts                  # Express server entry
├── routes.ts                 # API routes
└── storage.ts                # Data storage
```

## Smart Shuffle Algorithm
The `smartShuffle` function in `data/mockData.ts`:
1. Maintains a window of recent artists (3) and albums (2)
2. Prioritizes songs not in the recent windows
3. Falls back gracefully when constraints cannot be met

## Running the App
- Frontend: `npm run expo:dev` (port 8081)
- Backend: `npm run server:dev` (port 5000)

## Authentication System
- **Login Screen**: Email/password authentication with Apple Sign-In (iOS) and Google Sign-In
- **Backend**: JWT-based auth with bcrypt password hashing
- **Endpoints**:
  - POST /api/auth/register - Create new user
  - POST /api/auth/login - Login with credentials
  - POST /api/auth/logout - Logout user
  - GET /api/auth/me - Get current user session
- **Storage**: Tokens stored in AsyncStorage, backend uses in-memory storage (MemStorage)

## Now Playing Bar & Full-Screen Player
- Persistent mini player bar positioned above the tab bar
- Shows current song info (title, artist, album art)
- Play/pause and skip controls on mini bar
- Tapping song info expands to full-screen player
- Full-screen player features:
  - Large album artwork with purple glow effect
  - Song title, artist, and album info
  - Progress bar with time display (visual only)
  - Large play/pause and skip controls
  - Extra controls: shuffle, repeat, like, queue
  - Queue position indicator ("Playing X of Y songs")
  - Swipe/tap chevron-down to dismiss back to mini bar
- Uses PlayerContext for state management across the app
- NowPlayingScreen added to RootStackNavigator with fullScreenModal presentation

## Recent Changes
- Shuffle history now persists across the app - shuffling any playlist or all songs adds an entry to Recent Shuffles on Home screen
- Made entire app interactive with full playlist management using PlaylistContext
- All songs are now tappable throughout the app to play in NowPlayingBar
- Added playlist picker modal in Discover screen for adding songs to specific playlists
- Connected ProfileScreen to show real user data from AuthContext with dynamic stats
- Implemented delete playlist functionality with confirmation dialog
- Updated all screens to use context-based state management for persistence
- Fixed all color references from mint to purple (#A855F7) throughout components
- Changed color scheme from mint (#4DFFB8) to purple (#A855F7)
- Added full authentication system with email/password and social login options
- Implemented NowPlayingBar component with player controls
- Created PlayerContext for music playback state management
- Fixed tab bar height calculation using safe area insets
- Initial MVP build with all core screens
- Implemented smart shuffle algorithm
- Created design system with dark/purple theme
- Generated all visual assets

## Notes
- Spotify integration deferred - user can provide credentials later to enable real playlist data
