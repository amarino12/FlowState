export interface Song {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  artworkUrl?: string;
  source?: 'apple_music' | 'apple_music_catalog' | 'spotify' | 'local';
  sourceId?: string;
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  artworkUrl?: string;
  songs: Song[];
  createdAt: Date;
  lastShuffled?: Date;
}

export interface ShuffleHistory {
  id: string;
  playlistId: string;
  playlistName: string;
  timestamp: Date;
  songCount: number;
  isFavorite?: boolean;
}

export interface DiscoverSong extends Song {
  matchReason: string;
  previewUrl?: string;
}

export interface UserProfile {
  id: string;
  displayName: string;
  email: string;
  avatarUrl?: string;
  totalShuffles: number;
  favoriteArtists: string[];
  joinedAt: Date;
}
