import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { Song } from '@/types/music';
import { smartShuffle } from '@/data/mockData';

type RepeatMode = 'off' | 'all' | 'one';

interface PlayerState {
  currentSong: Song | null;
  isPlaying: boolean;
  queue: Song[];
  originalQueue: Song[];
  currentIndex: number;
  isShuffled: boolean;
  repeatMode: RepeatMode;
  likedSongIds: Set<string>;
}

interface PlayerContextType {
  playerState: PlayerState;
  play: (song: Song, queue?: Song[]) => void;
  pause: () => void;
  resume: () => void;
  skipNext: () => void;
  skipPrevious: () => void;
  clearPlayer: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  toggleLike: (songId: string) => void;
  isLiked: (songId: string) => boolean;
}

const PlayerContext = createContext<PlayerContextType | undefined>(undefined);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [playerState, setPlayerState] = useState<PlayerState>({
    currentSong: null,
    isPlaying: false,
    queue: [],
    originalQueue: [],
    currentIndex: 0,
    isShuffled: false,
    repeatMode: 'off',
    likedSongIds: new Set<string>(),
  });

  const play = useCallback((song: Song, queue?: Song[]) => {
    const newQueue = queue || [song];
    const index = newQueue.findIndex(s => s.id === song.id);
    setPlayerState(prev => ({
      ...prev,
      currentSong: song,
      isPlaying: true,
      queue: newQueue,
      originalQueue: newQueue,
      currentIndex: index >= 0 ? index : 0,
      isShuffled: false,
    }));
  }, []);

  const pause = useCallback(() => {
    setPlayerState(prev => ({ ...prev, isPlaying: false }));
  }, []);

  const resume = useCallback(() => {
    setPlayerState(prev => ({ ...prev, isPlaying: true }));
  }, []);

  const skipNext = useCallback(() => {
    setPlayerState(prev => {
      if (prev.queue.length === 0) return prev;

      if (prev.repeatMode === 'one') {
        return { ...prev, isPlaying: true };
      }

      const isLast = prev.currentIndex >= prev.queue.length - 1;

      if (isLast && prev.repeatMode === 'off') {
        return { ...prev, isPlaying: false };
      }

      const nextIndex = isLast ? 0 : prev.currentIndex + 1;
      return {
        ...prev,
        currentSong: prev.queue[nextIndex],
        currentIndex: nextIndex,
        isPlaying: true,
      };
    });
  }, []);

  const skipPrevious = useCallback(() => {
    setPlayerState(prev => {
      if (prev.queue.length === 0) return prev;
      const prevIndex = prev.currentIndex === 0 ? prev.queue.length - 1 : prev.currentIndex - 1;
      return {
        ...prev,
        currentSong: prev.queue[prevIndex],
        currentIndex: prevIndex,
        isPlaying: true,
      };
    });
  }, []);

  const clearPlayer = useCallback(() => {
    setPlayerState(prev => ({
      ...prev,
      currentSong: null,
      isPlaying: false,
      queue: [],
      originalQueue: [],
      currentIndex: 0,
      isShuffled: false,
    }));
  }, []);

  const toggleShuffle = useCallback(() => {
    setPlayerState(prev => {
      if (prev.queue.length === 0) return prev;

      if (prev.isShuffled) {
        const currentSongId = prev.currentSong?.id;
        const newIndex = prev.originalQueue.findIndex(s => s.id === currentSongId);
        return {
          ...prev,
          queue: prev.originalQueue,
          currentIndex: newIndex >= 0 ? newIndex : 0,
          isShuffled: false,
        };
      } else {
        const currentSong = prev.currentSong;
        const otherSongs = prev.queue.filter(s => s.id !== currentSong?.id);
        const shuffled = smartShuffle(otherSongs);
        const newQueue = currentSong ? [currentSong, ...shuffled] : shuffled;
        return {
          ...prev,
          queue: newQueue,
          currentIndex: 0,
          isShuffled: true,
        };
      }
    });
  }, []);

  const cycleRepeat = useCallback(() => {
    setPlayerState(prev => {
      const modes: RepeatMode[] = ['off', 'all', 'one'];
      const currentIdx = modes.indexOf(prev.repeatMode);
      const nextMode = modes[(currentIdx + 1) % modes.length];
      return { ...prev, repeatMode: nextMode };
    });
  }, []);

  const toggleLike = useCallback((songId: string) => {
    setPlayerState(prev => {
      const newLiked = new Set(prev.likedSongIds);
      if (newLiked.has(songId)) {
        newLiked.delete(songId);
      } else {
        newLiked.add(songId);
      }
      return { ...prev, likedSongIds: newLiked };
    });
  }, []);

  const isLiked = useCallback((songId: string) => {
    return playerState.likedSongIds.has(songId);
  }, [playerState.likedSongIds]);

  return (
    <PlayerContext.Provider
      value={{
        playerState,
        play,
        pause,
        resume,
        skipNext,
        skipPrevious,
        clearPlayer,
        toggleShuffle,
        cycleRepeat,
        toggleLike,
        isLiked,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const context = useContext(PlayerContext);
  if (context === undefined) {
    throw new Error('usePlayer must be used within a PlayerProvider');
  }
  return context;
}
