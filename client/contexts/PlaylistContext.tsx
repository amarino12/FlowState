import React, { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Playlist, Song, ShuffleHistory } from '@/types/music';
import { getApiUrl } from '@/lib/query-client';
import { useAuth } from '@/contexts/AuthContext';

const AUTH_TOKEN_KEY = 'flowstate_auth_token';

interface PlaylistContextType {
  playlists: Playlist[];
  allSongs: Song[];
  shuffleHistory: ShuffleHistory[];
  favoriteShuffles: ShuffleHistory[];
  shuffleCounts: Record<string, number>;
  isLoading: boolean;
  createPlaylist: (name: string, description?: string) => Promise<Playlist>;
  deletePlaylist: (playlistId: string) => Promise<void>;
  addSongToPlaylist: (playlistId: string, song: Song) => Promise<void>;
  removeSongFromPlaylist: (playlistId: string, songId: string) => Promise<void>;
  getPlaylistById: (playlistId: string) => Playlist | undefined;
  addShuffleHistory: (playlistId: string, playlistName: string, songCount: number) => Promise<void>;
  toggleShuffleFavorite: (id: string) => Promise<void>;
  getShuffleCount: (playlistId: string) => number;
  clearShuffleHistory: () => Promise<void>;
  importAppleMusicPlaylists: (playlists: Playlist[]) => void;
  importAppleMusicSongs: (songs: Song[]) => void;
  refreshPlaylists: () => Promise<void>;
}

const PlaylistContext = createContext<PlaylistContextType | undefined>(undefined);

async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem(AUTH_TOKEN_KEY);
}

async function authFetch(path: string, options: RequestInit = {}) {
  const token = await getToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (options.body) {
    headers['Content-Type'] = 'application/json';
  }
  const url = new URL(path, getApiUrl()).toString();
  return fetch(url, { ...options, headers });
}

export function PlaylistProvider({ children }: { children: ReactNode }) {
  const { user, isGuest, isAuthenticated } = useAuth();
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [allSongs, setAllSongs] = useState<Song[]>([]);
  const [shuffleHistory, setShuffleHistory] = useState<ShuffleHistory[]>([]);
  const [favoriteShuffles, setFavoriteShuffles] = useState<ShuffleHistory[]>([]);
  const [shuffleCounts, setShuffleCounts] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(false);

  const refreshPlaylists = useCallback(async () => {
    if (isGuest || !isAuthenticated) return;
    setIsLoading(true);
    try {
      const res = await authFetch('/api/playlists');
      if (res.ok) {
        const data = await res.json();
        const mapped: Playlist[] = data.playlists.map((p: any) => ({
          id: p.id,
          name: p.name,
          description: p.description,
          artworkUrl: p.artworkUrl,
          songs: (p.songs || []).map((s: any) => ({
            id: s.id,
            title: s.title,
            artist: s.artist,
            album: s.album,
            duration: s.duration,
            artworkUrl: s.artworkUrl,
          })),
          createdAt: new Date(p.createdAt),
          lastShuffled: p.lastShuffled ? new Date(p.lastShuffled) : undefined,
        }));
        setPlaylists(mapped);
        const songs = mapped.flatMap((p: Playlist) => p.songs);
        const uniqueSongs = Array.from(new Map(songs.map((s: Song) => [s.id, s])).values());
        setAllSongs(uniqueSongs);
      }
    } catch (error) {
      console.error('Failed to fetch playlists:', error);
    } finally {
      setIsLoading(false);
    }
  }, [isGuest, isAuthenticated]);

  const mapHistory = (h: any): ShuffleHistory => ({
    id: h.id,
    playlistId: h.playlistId || 'all',
    playlistName: h.playlistName,
    timestamp: new Date(h.timestamp),
    songCount: h.songCount,
    isFavorite: !!h.isFavorite,
  });

  const refreshHistory = useCallback(async () => {
    if (isGuest || !isAuthenticated) return;
    try {
      const res = await authFetch('/api/shuffle-history');
      if (res.ok) {
        const data = await res.json();
        const mapped = data.history.map(mapHistory);
        setShuffleHistory(mapped);
        const counts: Record<string, number> = {};
        mapped.forEach((h: ShuffleHistory) => {
          counts[h.playlistId] = (counts[h.playlistId] || 0) + 1;
        });
        setShuffleCounts(counts);
      }
    } catch (error) {
      console.error('Failed to fetch shuffle history:', error);
    }
  }, [isGuest, isAuthenticated]);

  const refreshFavorites = useCallback(async () => {
    if (isGuest || !isAuthenticated) return;
    try {
      const res = await authFetch('/api/shuffle-favorites');
      if (res.ok) {
        const data = await res.json();
        setFavoriteShuffles(data.favorites.map(mapHistory));
      }
    } catch (error) {
      console.error('Failed to fetch favorite shuffles:', error);
    }
  }, [isGuest, isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated && !isGuest) {
      refreshPlaylists();
      refreshHistory();
      refreshFavorites();
    } else {
      setPlaylists([]);
      setAllSongs([]);
      setShuffleHistory([]);
      setFavoriteShuffles([]);
      setShuffleCounts({});
    }
  }, [isAuthenticated, isGuest, user?.id]);

  const createPlaylist = useCallback(async (name: string, description?: string): Promise<Playlist> => {
    if (isGuest) {
      const newPlaylist: Playlist = {
        id: Date.now().toString(),
        name,
        description,
        songs: [],
        createdAt: new Date(),
      };
      setPlaylists(prev => [newPlaylist, ...prev]);
      return newPlaylist;
    }

    const res = await authFetch('/api/playlists', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    });
    if (!res.ok) throw new Error('Failed to create playlist');
    const data = await res.json();
    const newPlaylist: Playlist = {
      id: data.playlist.id,
      name: data.playlist.name,
      description: data.playlist.description,
      songs: [],
      createdAt: new Date(data.playlist.createdAt),
    };
    setPlaylists(prev => [newPlaylist, ...prev]);
    return newPlaylist;
  }, [isGuest]);

  const deletePlaylist = useCallback(async (playlistId: string) => {
    if (!isGuest) {
      const res = await authFetch(`/api/playlists/${playlistId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete playlist');
    }
    setPlaylists(prev => prev.filter(p => p.id !== playlistId));
  }, [isGuest]);

  const addSongToPlaylist = useCallback(async (playlistId: string, song: Song) => {
    if (!isGuest) {
      await authFetch(`/api/playlists/${playlistId}/songs`, {
        method: 'POST',
        body: JSON.stringify({
          title: song.title,
          artist: song.artist,
          album: song.album,
          duration: song.duration,
          artworkUrl: song.artworkUrl,
        }),
      });
    }

    setPlaylists(prev => prev.map(playlist => {
      if (playlist.id === playlistId) {
        const songExists = playlist.songs.some(s =>
          s.title === song.title && s.artist === song.artist && s.album === song.album
        );
        if (!songExists) {
          return { ...playlist, songs: [...playlist.songs, song] };
        }
      }
      return playlist;
    }));

    await refreshPlaylists();
  }, [isGuest, refreshPlaylists]);

  const removeSongFromPlaylist = useCallback(async (playlistId: string, songId: string) => {
    if (!isGuest) {
      await authFetch(`/api/playlists/${playlistId}/songs/${songId}`, { method: 'DELETE' });
    }
    setPlaylists(prev => prev.map(playlist => {
      if (playlist.id === playlistId) {
        return { ...playlist, songs: playlist.songs.filter(s => s.id !== songId) };
      }
      return playlist;
    }));
  }, [isGuest]);

  const getPlaylistById = useCallback((playlistId: string): Playlist | undefined => {
    return playlists.find(p => p.id === playlistId);
  }, [playlists]);

  const addShuffleHistory = useCallback(async (playlistId: string, playlistName: string, songCount: number) => {
    if (!isGuest) {
      try {
        await authFetch('/api/shuffle-history', {
          method: 'POST',
          body: JSON.stringify({
            playlistId: playlistId === 'all' ? null : playlistId,
            playlistName,
            songCount,
          }),
        });
        await refreshHistory();
        return;
      } catch (error) {
        console.error('Failed to save shuffle history:', error);
      }
    }

    const newHistory: ShuffleHistory = {
      id: Date.now().toString(),
      playlistId,
      playlistName,
      timestamp: new Date(),
      songCount,
    };
    setShuffleHistory(prev => [newHistory, ...prev.slice(0, 9)]);
    setShuffleCounts(prev => ({
      ...prev,
      [playlistId]: (prev[playlistId] || 0) + 1,
    }));
  }, [isGuest, refreshHistory]);

  const toggleShuffleFavorite = useCallback(async (id: string) => {
    if (!isGuest) {
      try {
        await authFetch(`/api/shuffle-history/${id}/favorite`, { method: 'POST' });
        await refreshHistory();
        await refreshFavorites();
      } catch (error) {
        console.error('Failed to toggle shuffle favorite:', error);
      }
    } else {
      setShuffleHistory(prev => prev.map(h =>
        h.id === id ? { ...h, isFavorite: !h.isFavorite } : h
      ));
      setFavoriteShuffles(prev => {
        const existing = prev.find(h => h.id === id);
        if (existing) {
          return prev.filter(h => h.id !== id);
        }
        const item = shuffleHistory.find(h => h.id === id);
        return item ? [...prev, { ...item, isFavorite: true }] : prev;
      });
    }
  }, [isGuest, refreshHistory, refreshFavorites, shuffleHistory]);

  const getShuffleCount = useCallback((playlistId: string): number => {
    return shuffleCounts[playlistId] || 0;
  }, [shuffleCounts]);

  const clearShuffleHistory = useCallback(async () => {
    if (!isGuest) {
      try {
        await authFetch('/api/shuffle-history', { method: 'DELETE' });
      } catch (error) {
        console.error('Failed to clear shuffle history:', error);
      }
    }
    setShuffleHistory([]);
    setFavoriteShuffles([]);
    setShuffleCounts({});
  }, [isGuest]);

  const importAppleMusicPlaylists = useCallback((imported: Playlist[]) => {
    setPlaylists(prev => {
      const existingIds = new Set(prev.map(p => p.id));
      const newPlaylists = imported.filter(p => !existingIds.has(p.id));
      return [...prev, ...newPlaylists];
    });
  }, []);

  const importAppleMusicSongs = useCallback((imported: Song[]) => {
    setAllSongs(prev => {
      const existingIds = new Set(prev.map(s => s.id));
      const newSongs = imported.filter(s => !existingIds.has(s.id));
      return [...prev, ...newSongs];
    });
  }, []);

  return (
    <PlaylistContext.Provider
      value={{
        playlists,
        allSongs,
        shuffleHistory,
        favoriteShuffles,
        shuffleCounts,
        isLoading,
        createPlaylist,
        deletePlaylist,
        addSongToPlaylist,
        removeSongFromPlaylist,
        getPlaylistById,
        addShuffleHistory,
        toggleShuffleFavorite,
        getShuffleCount,
        clearShuffleHistory,
        importAppleMusicPlaylists,
        importAppleMusicSongs,
        refreshPlaylists,
      }}
    >
      {children}
    </PlaylistContext.Provider>
  );
}

export function usePlaylists() {
  const context = useContext(PlaylistContext);
  if (context === undefined) {
    throw new Error('usePlaylists must be used within a PlaylistProvider');
  }
  return context;
}
