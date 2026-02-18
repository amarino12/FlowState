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

let playerWindow: Window | null = null;
let isConfigured = false;
let configuring = false;
let playbackCallback: PlaybackStateCallback | null = null;
let trackChangeCallback: TrackChangeCallback | null = null;
let messageListenerSetup = false;
let pendingPlay: { songIds: string[]; startIndex: number; resolve: (v: boolean) => void } | null = null;

function sendToPlayer(action: string, data: Record<string, any> = {}) {
  if (!playerWindow || playerWindow.closed) return;
  playerWindow.postMessage({ source: 'musickit-host', action, ...data }, '*');
}

function setupMessageListener() {
  if (typeof window === 'undefined' || messageListenerSetup) return;
  messageListenerSetup = true;

  window.addEventListener('message', (event) => {
    const msg = event.data;
    if (!msg || msg.source !== 'musickit-player') return;

    switch (msg.type) {
      case 'playbackState':
        if (playbackCallback) {
          playbackCallback({
            isPlaying: msg.isPlaying,
            currentTime: msg.currentTime || 0,
            duration: msg.duration || 0,
            currentTrackIndex: msg.currentTrackIndex || 0,
          });
        }
        break;

      case 'trackChange':
        if (trackChangeCallback) {
          trackChangeCallback(msg.currentTrackIndex || 0);
        }
        break;

      case 'configured':
        if (msg.success) {
          isConfigured = true;
          configuring = false;
          console.log('[MusicKit] Configured successfully');
          if (pendingPlay) {
            const pp = pendingPlay;
            pendingPlay = null;
            doSetQueueAndPlay(pp.songIds, pp.startIndex).then(pp.resolve);
          }
        } else {
          isConfigured = false;
          configuring = false;
          console.error('[MusicKit] Configuration failed:', msg.error);
          if (pendingPlay) {
            pendingPlay.resolve(false);
            pendingPlay = null;
          }
        }
        break;

      case 'playing':
        console.log('[MusicKit] Playback started');
        break;

      case 'ready':
        console.log('[MusicKit] Player window ready');
        break;

      case 'log':
        console.log('[MusicKit-player]', msg.message);
        break;

      case 'error':
        console.error('[MusicKit-player]', msg.message);
        break;
    }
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

function openPlayerPopup(): boolean {
  if (typeof window === 'undefined') return false;
  if (playerWindow && !playerWindow.closed) return true;

  const baseUrl = getApiUrl();
  const playerUrl = new URL('/api/apple-music/player', baseUrl).toString();

  playerWindow = window.open(
    playerUrl,
    'flowstate-player',
    'width=420,height=350,resizable=yes,scrollbars=no,status=no,menubar=no,toolbar=no'
  );

  if (!playerWindow) {
    console.error('[MusicKit] Popup was blocked by browser');
    return false;
  }

  console.log('[MusicKit] Player popup opened');
  return true;
}

async function configureAfterOpen(): Promise<boolean> {
  if (isConfigured) return true;
  if (configuring) return false;
  configuring = true;

  try {
    const devToken = await fetchDeveloperToken();
    if (!devToken) {
      console.log('[MusicKit] No developer token');
      configuring = false;
      return false;
    }

    await new Promise(r => setTimeout(r, 2500));

    if (!playerWindow || playerWindow.closed) {
      configuring = false;
      return false;
    }

    const userToken = await AsyncStorage.getItem(APPLE_TOKEN_KEY);

    sendToPlayer('configure', {
      developerToken: devToken,
      musicUserToken: userToken || undefined,
    });

    return true;
  } catch (e: any) {
    console.error('[MusicKit] Config error:', e?.message);
    configuring = false;
    return false;
  }
}

async function doSetQueueAndPlay(songIds: string[], startIndex: number): Promise<boolean> {
  console.log(`[MusicKit] Playing ${songIds.length} songs, start=${startIndex}`);

  return new Promise((resolve) => {
    const onResult = (event: MessageEvent) => {
      const msg = event.data;
      if (msg?.source !== 'musickit-player') return;
      if (msg.type === 'playing') {
        window.removeEventListener('message', onResult);
        resolve(true);
      } else if (msg.type === 'error' && msg.message?.includes('Play failed')) {
        window.removeEventListener('message', onResult);
        resolve(false);
      }
    };
    window.addEventListener('message', onResult);

    sendToPlayer('setQueueAndPlay', { songIds, startIndex });

    setTimeout(() => {
      window.removeEventListener('message', onResult);
      resolve(false);
    }, 20000);
  });
}

setupMessageListener();

export function onPlaybackStateChange(cb: PlaybackStateCallback) {
  playbackCallback = cb;
}

export function onTrackChange(cb: TrackChangeCallback) {
  trackChangeCallback = cb;
}

export function openPlayerSync(): boolean {
  if (Platform.OS !== 'web') return false;
  setupMessageListener();
  return openPlayerPopup();
}

export async function setQueueAndPlay(
  songIds: string[],
  startIndex: number = 0
): Promise<boolean> {
  if (Platform.OS !== 'web') return false;

  if (isConfigured && playerWindow && !playerWindow.closed) {
    return doSetQueueAndPlay(songIds, startIndex);
  }

  if (!playerWindow || playerWindow.closed) {
    if (!openPlayerPopup()) return false;
  }

  return new Promise((resolve) => {
    pendingPlay = { songIds, startIndex, resolve };
    configureAfterOpen();

    setTimeout(() => {
      if (pendingPlay) {
        pendingPlay = null;
        resolve(false);
      }
    }, 35000);
  });
}

export async function playMusic(): Promise<void> {
  if (!isConfigured || !playerWindow || playerWindow.closed) return;
  sendToPlayer('play');
}

export async function pauseMusic(): Promise<void> {
  if (!isConfigured || !playerWindow || playerWindow.closed) return;
  sendToPlayer('pause');
}

export async function skipToNext(): Promise<void> {
  if (!isConfigured || !playerWindow || playerWindow.closed) return;
  sendToPlayer('skipNext');
}

export async function skipToPrevious(): Promise<void> {
  if (!isConfigured || !playerWindow || playerWindow.closed) return;
  sendToPlayer('skipPrevious');
}

export async function seekToTime(time: number): Promise<void> {
  if (!isConfigured || !playerWindow || playerWindow.closed) return;
  sendToPlayer('seekTo', { time });
}

export async function stopMusic(): Promise<void> {
  if (!isConfigured || !playerWindow || playerWindow.closed) return;
  sendToPlayer('stop');
}

export function isAvailable(): boolean {
  return Platform.OS === 'web' && isConfigured && !!playerWindow && !playerWindow.closed;
}

export function getPlaybackTime(): { currentTime: number; duration: number } {
  return { currentTime: 0, duration: 0 };
}

export async function initMusicKit(): Promise<boolean> {
  return false;
}
