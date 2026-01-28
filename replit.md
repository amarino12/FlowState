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
- Floating shuffle button on Home screen
- Playlist management with grid view
- Song discovery with personalized recommendations
- Dark theme with electric mint (#4DFFB8) accent

## Design System
- **Colors**: Dark background (#0A0A0A), Mint accent (#4DFFB8)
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

## Recent Changes
- Initial MVP build with all core screens
- Implemented smart shuffle algorithm
- Created design system with dark/mint theme
- Generated all visual assets
