import { Platform } from 'react-native';
import { getApiUrl } from '@/lib/query-client';
import AsyncStorage from '@react-native-async-storage/async-storage';

const APPLE_TOKEN_KEY = '@flowstate_apple_music_token';

type PlaybackStateCallback = (state: {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  currentTrackIndex: number;
}) => void;

type TrackChangeCallback = (trackIndex: number) => void;

let musicKitInstance: any = null;
let isInitializing = false;
let initPromise: Promise<any> | null = null;
let playbackCallback: PlaybackStateCallback | null = null;
let trackChangeCallback: TrackChangeCallback | null = null;
let progressInterval: ReturnType<typeof setInterval> | null = null;

declare global {
  interface Window {
    MusicKit: any;
  }
}

function loadMusicKitScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Not in browser'));
      return;
    }

    if (window.MusicKit && typeof window.MusicKit.configure === 'function') {
      resolve();
      return;
    }

    const onLoaded = () => {
      document.removeEventListener('musickitloaded', onLoaded);
      resolve();
    };
    document.addEventListener('musickitloaded', onLoaded);

    const existing = document.querySelector('script[src*="musickit"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://js-cdn.music.apple.com/musickit/v3/musickit.js';
      script.async = true;
      script.onerror = () => {
        document.removeEventListener('musickitloaded', onLoaded);
        reject(new Error('Failed to load MusicKit JS'));
      };
      document.head.appendChild(script);
    }

    setTimeout(() => {
      document.removeEventListener('musickitloaded', onLoaded);
      if (window.MusicKit && typeof window.MusicKit.configure === 'function') {
        resolve();
      } else {
        reject(new Error('MusicKit JS load timed out'));
      }
    }, 15000);
  });
}

async function fetchDeveloperToken(): Promise<string | null> {
  try {
    const baseUrl = getApiUrl();
    const url = new URL('/api/apple-music/developer-token', baseUrl);
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) return null;
    const data = await res.json();
    return data.token || null;
  } catch {
    return null;
  }
}

export async function initMusicKit(): Promise<any> {
  if (Platform.OS !== 'web') return null;
  if (musicKitInstance) return musicKitInstance;
  if (initPromise) return initPromise;

  isInitializing = true;
  initPromise = (async () => {
    try {
      const devToken = await fetchDeveloperToken();
      if (!devToken) {
        console.log('[MusicKit] No developer token available');
        return null;
      }

      await loadMusicKitScript();

      await window.MusicKit.configure({
        developerToken: devToken,
        app: { name: 'FlowState', build: '1.0.0' },
      });

      musicKitInstance = window.MusicKit.getInstance();

      const userToken = await AsyncStorage.getItem(APPLE_TOKEN_KEY);
      if (userToken) {
        try {
          musicKitInstance.musicUserToken = userToken;
        } catch (e) {
          console.log('[MusicKit] Could not set user token:', e);
        }
      }

      musicKitInstance.addEventListener('playbackStateDidChange', handlePlaybackStateChange);
      musicKitInstance.addEventListener('nowPlayingItemDidChange', handleNowPlayingChange);

      console.log('[MusicKit] Initialized successfully');
      return musicKitInstance;
    } catch (e) {
      console.error('[MusicKit] Init failed:', e);
      return null;
    } finally {
      isInitializing = false;
    }
  })();

  return initPromise;
}

function handlePlaybackStateChange() {
  if (!musicKitInstance || !playbackCallback) return;
  const state = musicKitInstance.playbackState;
  const isPlaying = state === window.MusicKit.PlaybackStates.playing;

  playbackCallback({
    isPlaying,
    currentTime: musicKitInstance.currentPlaybackTime || 0,
    duration: musicKitInstance.currentPlaybackDuration || 0,
    currentTrackIndex: musicKitInstance.queue?.position ?? 0,
  });
}

function handleNowPlayingChange() {
  if (!musicKitInstance || !trackChangeCallback) return;
  const position = musicKitInstance.queue?.position ?? 0;
  trackChangeCallback(position);
}

function startProgressTracking() {
  stopProgressTracking();
  progressInterval = setInterval(() => {
    if (!musicKitInstance || !playbackCallback) return;
    const state = musicKitInstance.playbackState;
    const isPlaying = state === window.MusicKit.PlaybackStates?.playing;
    playbackCallback({
      isPlaying,
      currentTime: musicKitInstance.currentPlaybackTime || 0,
      duration: musicKitInstance.currentPlaybackDuration || 0,
      currentTrackIndex: musicKitInstance.queue?.position ?? 0,
    });
  }, 1000);
}

function stopProgressTracking() {
  if (progressInterval) {
    clearInterval(progressInterval);
    progressInterval = null;
  }
}

export function onPlaybackStateChange(cb: PlaybackStateCallback) {
  playbackCallback = cb;
}

export function onTrackChange(cb: TrackChangeCallback) {
  trackChangeCallback = cb;
}

export async function setQueueAndPlay(
  songIds: string[],
  startIndex: number = 0
): Promise<boolean> {
  const mk = await initMusicKit();
  if (!mk) return false;

  try {
    const librarySongIds = songIds.filter(id => !id.startsWith('am_catalog_'));
    const catalogSongIds = songIds.filter(id => id.startsWith('am_catalog_'));

    let queueItems: any[] = [];

    if (librarySongIds.length > 0) {
      queueItems = songIds.map(id => {
        if (id.startsWith('am_catalog_')) {
          return { song: id };
        }
        return { libraryItem: id };
      });

      await mk.setQueue({ items: queueItems });
    } else if (catalogSongIds.length > 0) {
      await mk.setQueue({ songs: catalogSongIds });
    }

    if (startIndex > 0) {
      await mk.changeToMediaAtIndex(startIndex);
    }

    await mk.play();
    startProgressTracking();
    return true;
  } catch (e) {
    console.error('[MusicKit] Failed to set queue and play:', e);

    try {
      const firstId = songIds[startIndex] || songIds[0];
      if (firstId) {
        await mk.setQueue({ song: firstId });
        await mk.play();
        startProgressTracking();
        return true;
      }
    } catch (e2) {
      console.error('[MusicKit] Fallback play also failed:', e2);
    }
    return false;
  }
}

export async function playMusic(): Promise<void> {
  const mk = await initMusicKit();
  if (!mk) return;
  try {
    await mk.play();
    startProgressTracking();
  } catch (e) {
    console.error('[MusicKit] Play error:', e);
  }
}

export async function pauseMusic(): Promise<void> {
  const mk = await initMusicKit();
  if (!mk) return;
  try {
    await mk.pause();
    stopProgressTracking();
  } catch (e) {
    console.error('[MusicKit] Pause error:', e);
  }
}

export async function skipToNext(): Promise<void> {
  const mk = await initMusicKit();
  if (!mk) return;
  try {
    await mk.skipToNextItem();
  } catch (e) {
    console.error('[MusicKit] Skip next error:', e);
  }
}

export async function skipToPrevious(): Promise<void> {
  const mk = await initMusicKit();
  if (!mk) return;
  try {
    await mk.skipToPreviousItem();
  } catch (e) {
    console.error('[MusicKit] Skip previous error:', e);
  }
}

export async function seekToTime(time: number): Promise<void> {
  const mk = await initMusicKit();
  if (!mk) return;
  try {
    await mk.seekToTime(time);
  } catch (e) {
    console.error('[MusicKit] Seek error:', e);
  }
}

export async function stopMusic(): Promise<void> {
  const mk = await initMusicKit();
  if (!mk) return;
  try {
    await mk.stop();
    stopProgressTracking();
  } catch (e) {
    console.error('[MusicKit] Stop error:', e);
  }
}

export function isAvailable(): boolean {
  return Platform.OS === 'web' && musicKitInstance !== null;
}

export function getPlaybackTime(): { currentTime: number; duration: number } {
  if (!musicKitInstance) return { currentTime: 0, duration: 0 };
  return {
    currentTime: musicKitInstance.currentPlaybackTime || 0,
    duration: musicKitInstance.currentPlaybackDuration || 0,
  };
}
