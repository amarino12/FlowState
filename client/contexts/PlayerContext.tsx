import React, { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from 'react';
import { Platform } from 'react-native';
import { Song } from '@/types/music';
import { smartShuffle } from '@/data/mockData';
import * as MusicKitPlayback from '@/services/musickit-playback';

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
  currentTime: number;
  duration: number;
  isMusicKitActive: boolean;
  musicKitStatus: string | null;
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
  seekTo: (time: number) => void;
}

const PlayerContext = createContext<PlayerContextType | undefined>(undefined);

function hasAppleMusicSource(songs: Song[]): boolean {
  return songs.some(s => s.source === 'apple_music' || s.source === 'apple_music_catalog');
}

function getAppleMusicId(song: Song): string | null {
  if (song.source === 'apple_music' || song.source === 'apple_music_catalog') {
    return song.sourceId || null;
  }
  return null;
}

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
    currentTime: 0,
    duration: 0,
    isMusicKitActive: false,
    musicKitStatus: null,
  });

  const stateRef = useRef(playerState);
  stateRef.current = playerState;

  useEffect(() => {
    if (Platform.OS !== 'web') return;

    MusicKitPlayback.onStatusChange((status) => {
      setPlayerState(prev => ({ ...prev, musicKitStatus: status }));
      setTimeout(() => {
        setPlayerState(prev => {
          if (prev.musicKitStatus === status) {
            return { ...prev, musicKitStatus: null };
          }
          return prev;
        });
      }, 5000);
    });

    MusicKitPlayback.onPlaybackStateChange((state) => {
      setPlayerState(prev => {
        if (!prev.isMusicKitActive) return prev;
        return {
          ...prev,
          isPlaying: state.isPlaying,
          currentTime: state.currentTime,
          duration: state.duration > 0 ? state.duration : prev.duration,
        };
      });
    });

    MusicKitPlayback.onTrackChange((trackIndex) => {
      setPlayerState(prev => {
        if (!prev.isMusicKitActive) return prev;
        if (trackIndex >= 0 && trackIndex < prev.queue.length && trackIndex !== prev.currentIndex) {
          return {
            ...prev,
            currentIndex: trackIndex,
            currentSong: prev.queue[trackIndex],
            currentTime: 0,
          };
        }
        return prev;
      });
    });
  }, []);

  const startMusicKitPlayback = useCallback(async (songIds: string[], startIndex: number) => {
    if (Platform.OS !== 'web' || songIds.length === 0) return;
    const success = await MusicKitPlayback.setQueueAndPlay(songIds, startIndex);
    if (!success) {
      console.warn('[Player] MusicKit playback failed');
    }
  }, []);

  const play = useCallback((song: Song, queue?: Song[]) => {
    const newQueue = queue || [song];
    const index = newQueue.findIndex(s => s.id === song.id);
    const startIndex = index >= 0 ? index : 0;

    const usesMusicKit = Platform.OS === 'web' && hasAppleMusicSource(newQueue);

    setPlayerState(prev => ({
      ...prev,
      currentSong: song,
      isPlaying: true,
      queue: newQueue,
      originalQueue: newQueue,
      currentIndex: startIndex,
      isShuffled: false,
      currentTime: 0,
      duration: song.duration,
      isMusicKitActive: usesMusicKit,
    }));

    if (usesMusicKit) {
      const sourceIds = newQueue
        .map(s => getAppleMusicId(s))
        .filter((id): id is string => id !== null);

      if (sourceIds.length > 0) {
        const sourceStartIndex = newQueue.slice(0, startIndex + 1)
          .filter(s => getAppleMusicId(s) !== null).length - 1;
        startMusicKitPlayback(sourceIds, Math.max(0, sourceStartIndex));
      }
    }
  }, [startMusicKitPlayback]);

  const pause = useCallback(() => {
    setPlayerState(prev => ({ ...prev, isPlaying: false }));
    if (stateRef.current.isMusicKitActive) {
      MusicKitPlayback.pauseMusic();
    }
  }, []);

  const resume = useCallback(() => {
    setPlayerState(prev => ({ ...prev, isPlaying: true }));
    if (stateRef.current.isMusicKitActive) {
      MusicKitPlayback.playMusic();
    }
  }, []);

  const skipNext = useCallback(() => {
    setPlayerState(prev => {
      if (prev.queue.length === 0) return prev;

      if (prev.repeatMode === 'one') {
        if (prev.isMusicKitActive) {
          MusicKitPlayback.seekToTime(0);
          MusicKitPlayback.playMusic();
        }
        return { ...prev, isPlaying: true, currentTime: 0 };
      }

      const isLast = prev.currentIndex >= prev.queue.length - 1;

      if (isLast && prev.repeatMode === 'off') {
        if (prev.isMusicKitActive) {
          MusicKitPlayback.pauseMusic();
        }
        return { ...prev, isPlaying: false, currentTime: 0 };
      }

      const nextIndex = isLast ? 0 : prev.currentIndex + 1;

      if (prev.isMusicKitActive) {
        MusicKitPlayback.skipToNext();
      }

      return {
        ...prev,
        currentSong: prev.queue[nextIndex],
        currentIndex: nextIndex,
        isPlaying: true,
        currentTime: 0,
        duration: prev.queue[nextIndex].duration,
      };
    });
  }, []);

  const skipPrevious = useCallback(() => {
    setPlayerState(prev => {
      if (prev.queue.length === 0) return prev;

      if (prev.isMusicKitActive && prev.currentTime > 3) {
        MusicKitPlayback.seekToTime(0);
        return { ...prev, currentTime: 0 };
      }

      const prevIndex = prev.currentIndex === 0 ? prev.queue.length - 1 : prev.currentIndex - 1;

      if (prev.isMusicKitActive) {
        MusicKitPlayback.skipToPrevious();
      }

      return {
        ...prev,
        currentSong: prev.queue[prevIndex],
        currentIndex: prevIndex,
        isPlaying: true,
        currentTime: 0,
        duration: prev.queue[prevIndex].duration,
      };
    });
  }, []);

  const clearPlayer = useCallback(() => {
    if (stateRef.current.isMusicKitActive) {
      MusicKitPlayback.stopMusic();
    }
    setPlayerState(prev => ({
      ...prev,
      currentSong: null,
      isPlaying: false,
      queue: [],
      originalQueue: [],
      currentIndex: 0,
      isShuffled: false,
      currentTime: 0,
      duration: 0,
      isMusicKitActive: false,
    }));
  }, []);

  const toggleShuffle = useCallback(() => {
    setPlayerState(prev => {
      if (prev.queue.length === 0) return prev;

      if (prev.isShuffled) {
        const currentSongId = prev.currentSong?.id;
        const newIndex = prev.originalQueue.findIndex(s => s.id === currentSongId);

        if (prev.isMusicKitActive) {
          const sourceIds = prev.originalQueue
            .map(s => getAppleMusicId(s))
            .filter((id): id is string => id !== null);
          if (sourceIds.length > 0) {
            const newSourceIndex = prev.originalQueue.slice(0, (newIndex >= 0 ? newIndex : 0) + 1)
              .filter(s => getAppleMusicId(s) !== null).length - 1;
            MusicKitPlayback.setQueueAndPlay(sourceIds, Math.max(0, newSourceIndex));
          }
        }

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

        if (prev.isMusicKitActive) {
          const sourceIds = newQueue
            .map(s => getAppleMusicId(s))
            .filter((id): id is string => id !== null);
          if (sourceIds.length > 0) {
            MusicKitPlayback.setQueueAndPlay(sourceIds, 0);
          }
        }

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

  const seekTo = useCallback((time: number) => {
    setPlayerState(prev => ({ ...prev, currentTime: time }));
    if (stateRef.current.isMusicKitActive) {
      MusicKitPlayback.seekToTime(time);
    }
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
        toggleShuffle,
        cycleRepeat,
        toggleLike,
        isLiked,
        seekTo,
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
