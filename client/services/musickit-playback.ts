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
type StatusCallback = (status: string) => void;

let musicInstance: any = null;
let configured = false;
let configuring = false;
let authorized = false;
let scriptLoaded = false;
let scriptLoading = false;
let playbackCallback: PlaybackStateCallback | null = null;
let trackChangeCallback: TrackChangeCallback | null = null;
let statusCallback: StatusCallback | null = null;
let progressInterval: ReturnType<typeof setInterval> | null = null;

function log(msg: string, ...args: any[]) {
  console.log(`[MusicKit] ${msg}`, ...args);
  if (statusCallback) statusCallback(msg);
}

function logError(msg: string, ...args: any[]) {
  console.error(`[MusicKit] ${msg}`, ...args);
  if (statusCallback) statusCallback(`Error: ${msg}`);
}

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
    } catch (e) {}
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
        if (!configuring) { clearInterval(check); resolve(configured); }
      }, 200);
      setTimeout(() => { clearInterval(check); resolve(false); }, 30000);
    });
  }

  configuring = true;

  try {
    log('Loading MusicKit JS...');
    await loadMusicKitScript();
    log('Script loaded');

    const devToken = await fetchDeveloperToken();
    if (!devToken) {
      logError('No developer token');
      configuring = false;
      return false;
    }
    log('Got developer token');

    const MK = getMusicKit();
    if (!MK) {
      logError('MusicKit not available after script load');
      configuring = false;
      return false;
    }

    await MK.configure({
      developerToken: devToken,
      app: { name: 'FlowState', build: '1.0.0' },
    });

    musicInstance = MK.getInstance();
    log('MusicKit configured');

    musicInstance.addEventListener('playbackStateDidChange', () => {
      try {
        const isPlaying = musicInstance.playbackState === MK.PlaybackStates.playing;
        const pbState = musicInstance.playbackState;
        const stateNames: Record<number, string> = {
          0: 'none', 1: 'loading', 2: 'playing', 3: 'paused',
          4: 'stopped', 5: 'ended', 6: 'seeking', 7: 'waiting',
          8: 'stalled', 9: 'completed',
        };
        log(`Playback state: ${stateNames[pbState] || pbState}`);

        if (playbackCallback) {
          playbackCallback({
            isPlaying,
            currentTime: musicInstance.currentPlaybackTime || 0,
            duration: musicInstance.currentPlaybackDuration || 0,
            currentTrackIndex: musicInstance.queue ? musicInstance.queue.position : 0,
          });
        }
        if (isPlaying) { startProgressTracking(); } else { stopProgressTracking(); }
      } catch (e) {}
    });

    musicInstance.addEventListener('nowPlayingItemDidChange', () => {
      try {
        const item = musicInstance.nowPlayingItem;
        if (item) {
          log(`Now playing: ${item.title || item.attributes?.name || 'unknown'}`);
        }
        const idx = musicInstance.queue ? musicInstance.queue.position : 0;
        if (trackChangeCallback) trackChangeCallback(idx);
      } catch (e) {}
    });

    configured = true;
    configuring = false;
    return true;
  } catch (e: any) {
    logError('Configuration failed: ' + (e?.message || e));
    configuring = false;
    return false;
  }
}

async function ensureAuthorized(): Promise<boolean> {
  if (!musicInstance) return false;

  if (musicInstance.isAuthorized) {
    log('Already authorized');
    authorized = true;
    return true;
  }

  const savedToken = await AsyncStorage.getItem(APPLE_TOKEN_KEY);
  if (savedToken) {
    try {
      musicInstance.musicUserToken = savedToken;
      if (musicInstance.isAuthorized) {
        log('Authorized with saved token');
        authorized = true;
        return true;
      }
    } catch (e) {
      log('Saved token invalid, will re-authorize');
    }
  }

  try {
    log('Requesting Apple Music authorization...');
    const userToken = await musicInstance.authorize();
    if (userToken) {
      await AsyncStorage.setItem(APPLE_TOKEN_KEY, userToken);
      log('Authorization successful');
      authorized = true;
      return true;
    }
    logError('Authorization returned no token');
    return false;
  } catch (e: any) {
    logError('Authorization failed: ' + (e?.message || e));
    return false;
  }
}

export function onPlaybackStateChange(cb: PlaybackStateCallback) {
  playbackCallback = cb;
}

export function onTrackChange(cb: TrackChangeCallback) {
  trackChangeCallback = cb;
}

export function onStatusChange(cb: StatusCallback) {
  statusCallback = cb;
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

  log(`Playing ${songIds.length} songs, start index ${startIndex}`);

  const ready = await configureMusicKit();
  if (!ready || !musicInstance) {
    logError('Not configured, cannot play');
    return false;
  }

  const auth = await ensureAuthorized();
  if (!auth) {
    logError('Not authorized, cannot play');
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

    log('Setting queue...');
    await musicInstance.setQueue(queueOpts);
    log('Queue set, starting playback...');
    await musicInstance.play();
    startProgressTracking();
    log('Playback started!');
    return true;
  } catch (e: any) {
    logError('Queue/play error: ' + (e?.message || e));
    try {
      const singleId = songIds[startIndex] || songIds[0];
      log('Retrying single song: ' + singleId);
      await musicInstance.setQueue({ song: singleId });
      await musicInstance.play();
      startProgressTracking();
      log('Single song playback started');
      return true;
    } catch (e2: any) {
      logError('All playback attempts failed: ' + (e2?.message || e2));
      return false;
    }
  }
}

export async function playMusic(): Promise<void> {
  if (!musicInstance) return;
  try { await musicInstance.play(); } catch (e: any) { logError('play: ' + e?.message); }
}

export async function pauseMusic(): Promise<void> {
  if (!musicInstance) return;
  try { await musicInstance.pause(); } catch (e: any) { logError('pause: ' + e?.message); }
}

export async function skipToNext(): Promise<void> {
  if (!musicInstance) return;
  try { await musicInstance.skipToNextItem(); } catch (e: any) { logError('skipNext: ' + e?.message); }
}

export async function skipToPrevious(): Promise<void> {
  if (!musicInstance) return;
  try { await musicInstance.skipToPreviousItem(); } catch (e: any) { logError('skipPrev: ' + e?.message); }
}

export async function seekToTime(time: number): Promise<void> {
  if (!musicInstance) return;
  try { await musicInstance.seekToTime(time); } catch (e: any) { logError('seek: ' + e?.message); }
}

export async function stopMusic(): Promise<void> {
  if (!musicInstance) return;
  try { await musicInstance.stop(); stopProgressTracking(); } catch (e: any) { logError('stop: ' + e?.message); }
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
