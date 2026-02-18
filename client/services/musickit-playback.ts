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

let musicInstance: any = null;
let configured = false;
let configuring = false;
let scriptLoaded = false;
let scriptLoading = false;
let playbackCallback: PlaybackStateCallback | null = null;
let trackChangeCallback: TrackChangeCallback | null = null;
let progressInterval: ReturnType<typeof setInterval> | null = null;

function getMusicKit(): any {
  if (typeof window === 'undefined') return null;
  return (window as any).MusicKit;
}

function loadMusicKitScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (scriptLoaded) { resolve(); return; }
    if (typeof window === 'undefined') { reject(new Error('No window')); return; }

    const MK = getMusicKit();
    if (MK && typeof MK.configure === 'function') {
      scriptLoaded = true;
      resolve();
      return;
    }

    if (scriptLoading) {
      const check = setInterval(() => {
        const mk = getMusicKit();
        if (mk && typeof mk.configure === 'function') {
          clearInterval(check);
          scriptLoaded = true;
          resolve();
        }
      }, 200);
      setTimeout(() => { clearInterval(check); reject(new Error('Timeout waiting for MusicKit')); }, 25000);
      return;
    }

    scriptLoading = true;

    const existing = document.querySelector('script[src*="musickit"]');
    if (existing) {
      const check = setInterval(() => {
        const mk = getMusicKit();
        if (mk && typeof mk.configure === 'function') {
          clearInterval(check);
          scriptLoaded = true;
          scriptLoading = false;
          resolve();
        }
      }, 200);
      setTimeout(() => { clearInterval(check); scriptLoading = false; reject(new Error('Timeout')); }, 25000);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://js-cdn.music.apple.com/musickit/v3/musickit.js';
    script.crossOrigin = 'anonymous';
    script.async = true;

    const onLoaded = () => {
      document.removeEventListener('musickitloaded', onLoaded);
      scriptLoaded = true;
      scriptLoading = false;
      resolve();
    };
    document.addEventListener('musickitloaded', onLoaded);

    script.onload = () => {
      setTimeout(() => {
        const mk = getMusicKit();
        if (mk && typeof mk.configure === 'function') {
          document.removeEventListener('musickitloaded', onLoaded);
          scriptLoaded = true;
          scriptLoading = false;
          resolve();
        }
      }, 500);
    };

    script.onerror = () => {
      document.removeEventListener('musickitloaded', onLoaded);
      scriptLoading = false;
      reject(new Error('Failed to load MusicKit JS'));
    };

    document.head.appendChild(script);

    setTimeout(() => {
      if (!scriptLoaded) {
        document.removeEventListener('musickitloaded', onLoaded);
        scriptLoading = false;
        reject(new Error('MusicKit load timeout'));
      }
    }, 25000);
  });
}

async function fetchDeveloperToken(): Promise<string | null> {
  try {
    const baseUrl = getApiUrl();
    const url = new URL('/api/apple-music/developer-token', baseUrl);
    const res = await fetch(url.toString(), { credentials: 'include' });
    if (!res.ok) return null;
    const data = await res.json();
    return data.token || null;
  } catch {
    return null;
  }
}

function startProgressTracking() {
  stopProgressTracking();
  progressInterval = setInterval(() => {
    if (!musicInstance) return;
    try {
      const MK = getMusicKit();
      if (!MK) return;
      const isPlaying = musicInstance.playbackState === MK.PlaybackStates.playing;
      const state = {
        isPlaying,
        currentTime: musicInstance.currentPlaybackTime || 0,
        duration: musicInstance.currentPlaybackDuration || 0,
        currentTrackIndex: musicInstance.queue ? musicInstance.queue.position : 0,
      };
      if (playbackCallback) playbackCallback(state);
    } catch (e) {
      console.warn('[MusicKit] Progress error:', e);
    }
  }, 500);
}

function stopProgressTracking() {
  if (progressInterval) {
    clearInterval(progressInterval);
    progressInterval = null;
  }
}

async function configureMusicKit(): Promise<boolean> {
  if (configured && musicInstance) return true;
  if (configuring) {
    return new Promise((resolve) => {
      const check = setInterval(() => {
        if (!configuring) {
          clearInterval(check);
          resolve(configured);
        }
      }, 200);
      setTimeout(() => { clearInterval(check); resolve(false); }, 30000);
    });
  }

  configuring = true;

  try {
    console.log('[MusicKit] Loading script...');
    await loadMusicKitScript();
    console.log('[MusicKit] Script loaded');

    const devToken = await fetchDeveloperToken();
    if (!devToken) {
      console.error('[MusicKit] No developer token available');
      configuring = false;
      return false;
    }
    console.log('[MusicKit] Got developer token');

    const MK = getMusicKit();
    if (!MK) {
      console.error('[MusicKit] MusicKit not available after script load');
      configuring = false;
      return false;
    }

    await MK.configure({
      developerToken: devToken,
      app: { name: 'FlowState', build: '1.0.0' },
    });

    musicInstance = MK.getInstance();
    console.log('[MusicKit] Configured successfully');

    const userToken = await AsyncStorage.getItem(APPLE_TOKEN_KEY);
    if (userToken) {
      musicInstance.musicUserToken = userToken;
      console.log('[MusicKit] User token set');
    }

    musicInstance.addEventListener('playbackStateDidChange', () => {
      const isPlaying = musicInstance.playbackState === MK.PlaybackStates.playing;
      if (playbackCallback) {
        playbackCallback({
          isPlaying,
          currentTime: musicInstance.currentPlaybackTime || 0,
          duration: musicInstance.currentPlaybackDuration || 0,
          currentTrackIndex: musicInstance.queue ? musicInstance.queue.position : 0,
        });
      }
      if (isPlaying) {
        startProgressTracking();
      } else {
        stopProgressTracking();
      }
    });

    musicInstance.addEventListener('nowPlayingItemDidChange', () => {
      const idx = musicInstance.queue ? musicInstance.queue.position : 0;
      if (trackChangeCallback) trackChangeCallback(idx);
    });

    configured = true;
    configuring = false;
    return true;
  } catch (e: any) {
    console.error('[MusicKit] Configuration failed:', e?.message || e);
    configuring = false;
    return false;
  }
}

export function onPlaybackStateChange(cb: PlaybackStateCallback) {
  playbackCallback = cb;
}

export function onTrackChange(cb: TrackChangeCallback) {
  trackChangeCallback = cb;
}

export function openPlayerSync(): boolean {
  return false;
}

export async function initMusicKit(): Promise<boolean> {
  if (Platform.OS !== 'web') return false;
  return configureMusicKit();
}

export async function setQueueAndPlay(
  songIds: string[],
  startIndex: number = 0
): Promise<boolean> {
  if (Platform.OS !== 'web') return false;
  if (songIds.length === 0) return false;

  console.log(`[MusicKit] setQueueAndPlay: ${songIds.length} songs, startIndex=${startIndex}`);

  const ready = await configureMusicKit();
  if (!ready || !musicInstance) {
    console.error('[MusicKit] Not configured, cannot play');
    return false;
  }

  try {
    const queueOpts: any = {};
    if (songIds.length === 1) {
      queueOpts.song = songIds[0];
    } else {
      queueOpts.songs = songIds;
      if (typeof startIndex === 'number' && startIndex > 0) {
        queueOpts.startWith = startIndex;
      }
    }

    console.log('[MusicKit] Setting queue...');
    await musicInstance.setQueue(queueOpts);
    console.log('[MusicKit] Queue set, playing...');
    await musicInstance.play();
    startProgressTracking();
    console.log('[MusicKit] Playback started');
    return true;
  } catch (e: any) {
    console.error('[MusicKit] Queue/play error:', e?.message || e);
    try {
      const singleId = songIds[startIndex] || songIds[0];
      console.log('[MusicKit] Trying single song:', singleId);
      await musicInstance.setQueue({ song: singleId });
      await musicInstance.play();
      startProgressTracking();
      return true;
    } catch (e2: any) {
      console.error('[MusicKit] Single song play failed:', e2?.message || e2);
      return false;
    }
  }
}

export async function playMusic(): Promise<void> {
  if (!musicInstance) return;
  try { await musicInstance.play(); } catch (e) { console.warn('[MusicKit] play error:', e); }
}

export async function pauseMusic(): Promise<void> {
  if (!musicInstance) return;
  try { await musicInstance.pause(); } catch (e) { console.warn('[MusicKit] pause error:', e); }
}

export async function skipToNext(): Promise<void> {
  if (!musicInstance) return;
  try { await musicInstance.skipToNextItem(); } catch (e) { console.warn('[MusicKit] skipNext error:', e); }
}

export async function skipToPrevious(): Promise<void> {
  if (!musicInstance) return;
  try { await musicInstance.skipToPreviousItem(); } catch (e) { console.warn('[MusicKit] skipPrev error:', e); }
}

export async function seekToTime(time: number): Promise<void> {
  if (!musicInstance) return;
  try { await musicInstance.seekToTime(time); } catch (e) { console.warn('[MusicKit] seek error:', e); }
}

export async function stopMusic(): Promise<void> {
  if (!musicInstance) return;
  try { await musicInstance.stop(); stopProgressTracking(); } catch (e) { console.warn('[MusicKit] stop error:', e); }
}

export function isAvailable(): boolean {
  return Platform.OS === 'web' && configured && !!musicInstance;
}

export function getPlaybackTime(): { currentTime: number; duration: number } {
  if (!musicInstance) return { currentTime: 0, duration: 0 };
  return {
    currentTime: musicInstance.currentPlaybackTime || 0,
    duration: musicInstance.currentPlaybackDuration || 0,
  };
}
