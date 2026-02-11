import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { Playlist, Song, ShuffleHistory } from '@/types/music';
import { mockPlaylists, mockSongs } from '@/data/mockData';

interface PlaylistContextType {
  playlists: Playlist[];
  allSongs: Song[];
  shuffleHistory: ShuffleHistory[];
  shuffleCounts: Record<string, number>;
  createPlaylist: (name: string, description?: string) => Playlist;
  deletePlaylist: (playlistId: string) => void;
  addSongToPlaylist: (playlistId: string, song: Song) => void;
  removeSongFromPlaylist: (playlistId: string, songId: string) => void;
  getPlaylistById: (playlistId: string) => Playlist | undefined;
  addShuffleHistory: (playlistId: string, playlistName: string, songCount: number) => void;
  getShuffleCount: (playlistId: string) => number;
  importAppleMusicPlaylists: (playlists: Playlist[]) => void;
  importAppleMusicSongs: (songs: Song[]) => void;
}

const PlaylistContext = createContext<PlaylistContextType | undefined>(undefined);

export function PlaylistProvider({ children }: { children: ReactNode }) {
  const [playlists, setPlaylists] = useState<Playlist[]>(mockPlaylists);
  const [allSongs, setAllSongs] = useState<Song[]>(mockSongs);
  const [shuffleHistory, setShuffleHistory] = useState<ShuffleHistory[]>([]);
  const [shuffleCounts, setShuffleCounts] = useState<Record<string, number>>({});

  const createPlaylist = useCallback((name: string, description?: string): Playlist => {
    const newPlaylist: Playlist = {
      id: Date.now().toString(),
      name,
      description,
      songs: [],
      createdAt: new Date(),
    };
    setPlaylists(prev => [newPlaylist, ...prev]);
    return newPlaylist;
  }, []);

  const deletePlaylist = useCallback((playlistId: string) => {
    setPlaylists(prev => prev.filter(p => p.id !== playlistId));
  }, []);

  const addSongToPlaylist = useCallback((playlistId: string, song: Song) => {
    setPlaylists(prev => prev.map(playlist => {
      if (playlist.id === playlistId) {
        const songExists = playlist.songs.some(s => s.id === song.id);
        if (!songExists) {
          return { ...playlist, songs: [...playlist.songs, song] };
        }
      }
      return playlist;
    }));
  }, []);

  const removeSongFromPlaylist = useCallback((playlistId: string, songId: string) => {
    setPlaylists(prev => prev.map(playlist => {
      if (playlist.id === playlistId) {
        return { ...playlist, songs: playlist.songs.filter(s => s.id !== songId) };
      }
      return playlist;
    }));
  }, []);

  const getPlaylistById = useCallback((playlistId: string): Playlist | undefined => {
    return playlists.find(p => p.id === playlistId);
  }, [playlists]);

  const addShuffleHistory = useCallback((playlistId: string, playlistName: string, songCount: number) => {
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
  }, []);

  const getShuffleCount = useCallback((playlistId: string): number => {
    return shuffleCounts[playlistId] || 0;
  }, [shuffleCounts]);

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
        shuffleCounts,
        createPlaylist,
        deletePlaylist,
        addSongToPlaylist,
        removeSongFromPlaylist,
        getPlaylistById,
        addShuffleHistory,
        getShuffleCount,
        importAppleMusicPlaylists,
        importAppleMusicSongs,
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
