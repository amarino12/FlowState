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
│   ├── NowPlayingScreen.tsx
│   ├── SettingsScreen.tsx
│   └── CreatePlaylistScreen.tsx
├── contexts/                 # React Contexts
│   ├── AuthContext.tsx
│   ├── PlayerContext.tsx
│   ├── PlaylistContext.tsx
│   ├── AppleMusicContext.tsx
│   └── SpotifyContext.tsx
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
├── apple-music.ts            # Apple MusicKit service
├── spotify.ts                # Spotify OAuth service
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
  - Real-time progress bar with time display (driven by MusicKit JS for Apple Music songs)
  - Clickable progress bar for seeking to a position
  - Large play/pause and skip controls
  - Extra controls: shuffle, repeat, like, queue
  - Queue position indicator ("Playing X of Y songs")
  - Swipe/tap chevron-down to dismiss back to mini bar
- Uses PlayerContext for state management across the app
- NowPlayingScreen added to RootStackNavigator with fullScreenModal presentation

## Apple Music Playback Integration (Popup Window Architecture)
- **Architecture**: Uses a popup window (`window.open()`) to host MusicKit JS v3, communicating with the main app via `postMessage`. This avoids iframe/Expo web initialization issues.
- **Player Page**: Backend serves `server/templates/musickit-player.html` at GET `/api/apple-music/player`. This is the standalone MusicKit player that runs in the popup.
- **Playback Service** (`client/services/musickit-playback.ts`):
  - `openPlayerSync()` — Opens the popup window synchronously (must be called within a user gesture handler to avoid browser blocking)
  - `setQueueAndPlay(songIds, startIndex)` — Sends song IDs to popup, which configures MusicKit and starts playback
  - `playMusic/pauseMusic/skipToNext/skipToPrevious/seekToTime` — Send control messages to popup via postMessage
  - Receives playback state updates (isPlaying, currentTime, duration, currentTrackIndex) from popup every 500ms
  - Handles `configured`, `playing`, `trackChange`, `playbackState` messages from popup
- **PlayerContext Integration**:
  - `play()` calls `openPlayerSync()` immediately (synchronous, within user tap) before any async work
  - Songs with `source: 'apple_music'` trigger real MusicKit playback on web
  - All UI controls (play/pause/skip/seek) drive MusicKit JS when playing Apple Music songs
  - `isMusicKitActive` flag tracks whether real playback is active
  - `currentTime` and `duration` state updated in real-time from MusicKit popup
  - `seekTo(time)` function for progress bar interaction
- **Song Type**: Extended with `source` and `sourceId` fields to identify Apple Music songs
- **Limitation**: Real audio playback works on web only; native requires MusicKit framework not available in Expo Go
- **Key Design Decision**: Popup opens synchronously on user interaction to avoid browser popup blockers. MusicKit configuration happens asynchronously after the popup loads.

## Apple MusicKit Integration
- **Status**: Prepared and ready for credentials
- **Backend Service** (`server/apple-music.ts`):
  - JWT developer token generation using ES256 algorithm
  - Fetch user playlists, playlist tracks, and library songs
  - Search Apple Music catalog
  - All functions map Apple Music API responses to FlowState's Song/Playlist types
- **API Endpoints**:
  - GET /api/apple-music/status - Check if MusicKit credentials are configured
  - GET /api/apple-music/developer-token - Get a developer token for MusicKit JS
  - POST /api/apple-music/playlists - Fetch user's library playlists
  - POST /api/apple-music/playlist-tracks - Fetch tracks for a specific playlist
  - POST /api/apple-music/library-songs - Fetch user's library songs
  - GET /api/apple-music/search - Search Apple Music catalog
- **Frontend Context** (`client/contexts/AppleMusicContext.tsx`):
  - Manages connection state, developer token, and music user token
  - Stores music user token in AsyncStorage for persistence
  - Provides methods: checkStatus, connect, disconnect, fetchPlaylists, fetchPlaylistTracks, fetchLibrarySongs, searchSongs
- **Required Environment Variables** (secrets):
  - APPLE_MUSIC_TEAM_ID - Apple Developer Team ID
  - APPLE_MUSIC_KEY_ID - MusicKit Key ID
  - APPLE_MUSIC_PRIVATE_KEY - MusicKit Private Key (ES256)
- **Settings Screen**: Shows Apple Music connection status and configuration guidance
- **Data Mapping**: PlaylistContext has importAppleMusicPlaylists and importAppleMusicSongs methods to merge Apple Music data with local data

## Spotify Integration
- **Status**: Prepared and ready for credentials (manual setup, not using Replit connector)
- **Backend Service** (`server/spotify.ts`):
  - OAuth 2.0 authorization code flow (auth URL generation, code-to-token exchange, token refresh)
  - Fetch user playlists, playlist tracks, and saved/liked tracks
  - Search Spotify catalog for tracks
  - All functions map Spotify API responses to FlowState's Song/Playlist types
- **API Endpoints**:
  - GET /api/spotify/status - Check if Spotify credentials are configured
  - GET /api/spotify/auth-url - Generate Spotify OAuth authorization URL
  - POST /api/spotify/token - Exchange authorization code for access/refresh tokens
  - POST /api/spotify/refresh - Refresh an expired access token
  - POST /api/spotify/playlists - Fetch user's playlists
  - POST /api/spotify/playlist-tracks - Fetch tracks for a specific playlist
  - POST /api/spotify/saved-tracks - Fetch user's liked/saved tracks
  - GET /api/spotify/search - Search Spotify catalog for tracks
- **Frontend Context** (`client/contexts/SpotifyContext.tsx`):
  - Manages OAuth state (access token, refresh token, expiry)
  - Auto-refreshes expired tokens before API calls
  - Stores tokens in AsyncStorage for persistence
  - Provides methods: checkStatus, getAuthUrl, handleAuthCallback, disconnect, fetchPlaylists, fetchPlaylistTracks, fetchSavedTracks, searchSongs
- **Required Environment Variables** (secrets):
  - SPOTIFY_CLIENT_ID - Spotify Developer App Client ID
  - SPOTIFY_CLIENT_SECRET - Spotify Developer App Client Secret
- **Settings Screen**: Shows Spotify connection status alongside Apple Music
- **Data Mapping**: PlaylistContext importAppleMusicPlaylists/importAppleMusicSongs methods also work for Spotify data (same Song/Playlist types)

## Settings Screen
- All confirmation/notification dialogs use custom modals (not Alert.alert) for web compatibility
- Modal system: showModal(title, message, buttons) with styled overlay matching app theme
- Apple Music: MusicKit JS v3 authorization on web, loading state with "Connecting..." feedback
- Spotify: OAuth popup flow on web, in-app browser on native
- Both services have "Sync Library" buttons that import playlists and songs into the app

## Recent Changes
- **UI Redesign** - Major visual refresh across all screens for a warmer, more welcoming feel:
  - HomeScreen: Time-based greeting, gradient purple hero shuffle card, 3 quick stat cards, accent bar section headers
  - ProfileScreen: Gradient avatar backdrop, redesigned stat cards with icons, gradient artist rank badges
  - NowPlayingBar: Gradient background, "Now Playing" label, styled play button with primary color circle
  - ShuffleHistoryCard: Gradient icon container, song count pills, bordered cards
  - PlaylistsScreen: Bordered search bar, playlist count header, Create Playlist shortcut button
  - DiscoverScreen: Rich header with compass icon + refresh pill button, bordered discover cards, match reason pills
  - Added Gradients config to theme.ts (primaryButton, hero, heroDark, heroLight, warm, accent)
  - Added primaryLight, primarySubtle, success colors to theme
  - StatCard extracted to separate component (client/components/StatCard.tsx)
  - FadeInUp animations throughout for smoother staggered entry
- Apple Music now fully functional: MusicKit JS v3 auth on web, sync endpoint (POST /api/apple-music/sync), syncLibrary in AppleMusicContext, "Sync Apple Music Library" button in Settings
- Replaced all Alert.alert calls in SettingsScreen with custom modals for web compatibility
- Added real album artwork on Discover page via Spotify Client Credentials API (POST /api/artwork/lookup endpoint, artwork caching in DiscoverScreen)
- Added dark/light mode toggle in Settings with ThemeContext and AsyncStorage persistence
- Migrated all hardcoded Colors.dark references to dynamic theme object across all components/screens/navigators
- Fixed delete playlist modal to use solid opaque background instead of see-through
- Added Spotify integration (backend OAuth service, API endpoints, frontend context, Settings UI)
- Added Apple MusicKit integration (backend service, API endpoints, frontend context, Settings UI)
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
