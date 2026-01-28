import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { Song } from '@/types/music';

interface PlayerState {
  currentSong: Song | null;
  isPlaying: boolean;
  queue: Song[];
  currentIndex: number;
}

interface PlayerContextType {
  playerState: PlayerState;
  play: (song: Song, queue?: Song[]) => void;
  pause: () => void;
  resume: () => void;
  skipNext: () => void;
  skipPrevious: () => void;
  clearPlayer: () => void;
}

const PlayerContext = createContext<PlayerContextType | undefined>(undefined);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [playerState, setPlayerState] = useState<PlayerState>({
    currentSong: null,
    isPlaying: false,
    queue: [],
    currentIndex: 0,
  });

  const play = useCallback((song: Song, queue?: Song[]) => {
    const newQueue = queue || [song];
    const index = newQueue.findIndex(s => s.id === song.id);
    setPlayerState({
      currentSong: song,
      isPlaying: true,
      queue: newQueue,
      currentIndex: index >= 0 ? index : 0,
    });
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
      const nextIndex = (prev.currentIndex + 1) % prev.queue.length;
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
    setPlayerState({
      currentSong: null,
      isPlaying: false,
      queue: [],
      currentIndex: 0,
    });
  }, []);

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
