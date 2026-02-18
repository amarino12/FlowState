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
let configPromise: Promise<boolean> | null = null;
let playbackCallback: PlaybackStateCallback | null = null;
let trackChangeCallback: TrackChangeCallback | null = null;
let messageListenerSetup = false;

function sendToPlayer(action: string, data: Record<string, any> = {}) {
  if (!playerWindow || playerWindow.closed) {
    console.warn('[MusicKit] Player window not available');
    return;
  }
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
        console.log('[MusicKit] Configured:', msg.success);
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

      case 'pong':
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

function openPlayerWindow(): Window | null {
  if (typeof window === 'undefined') return null;

  if (playerWindow && !playerWindow.closed) {
    return playerWindow;
  }

  const baseUrl = getApiUrl();
  const playerUrl = new URL('/api/apple-music/player', baseUrl).toString();

  playerWindow = window.open(
    playerUrl,
    'flowstate-player',
    'width=420,height=350,resizable=yes,scrollbars=no,status=no,menubar=no,toolbar=no'
  );

  return playerWindow;
}

export async function initMusicKit(): Promise<boolean> {
  if (Platform.OS !== 'web') return false;
  if (isConfigured && playerWindow && !playerWindow.closed) return true;

  if (configPromise) return configPromise;

  setupMessageListener();

  configPromise = (async () => {
    try {
      const devToken = await fetchDeveloperToken();
      if (!devToken) {
        console.log('[MusicKit] No developer token available');
        configPromise = null;
        return false;
      }

      const win = openPlayerWindow();
      if (!win) {
        console.error('[MusicKit] Failed to open player window (popup blocked?)');
        configPromise = null;
        return false;
      }

      await new Promise(resolve => setTimeout(resolve, 3000));

      const userToken = await AsyncStorage.getItem(APPLE_TOKEN_KEY);

      return new Promise<boolean>((resolve) => {
        const onConfigured = (event: MessageEvent) => {
          const msg = event.data;
          if (msg?.source === 'musickit-player' && msg?.type === 'configured') {
            window.removeEventListener('message', onConfigured);
            if (msg.success) {
              isConfigured = true;
              console.log('[MusicKit] Successfully configured via popup');
              resolve(true);
            } else {
              console.error('[MusicKit] Configuration failed:', msg.error);
              isConfigured = false;
              configPromise = null;
              resolve(false);
            }
          }
        };
        window.addEventListener('message', onConfigured);

        sendToPlayer('configure', {
          developerToken: devToken,
          musicUserToken: userToken || undefined,
        });

        setTimeout(() => {
          window.removeEventListener('message', onConfigured);
          if (!isConfigured) {
            console.error('[MusicKit] Configure timed out');
            configPromise = null;
            resolve(false);
          }
        }, 25000);
      });
    } catch (e: any) {
      console.error('[MusicKit] Init failed:', e?.message || e);
      isConfigured = false;
      configPromise = null;
      return false;
    }
  })();

  return configPromise;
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
  const ready = await initMusicKit();
  if (!ready) {
    console.error('[MusicKit] Cannot play - not initialized');
    return false;
  }

  console.log(`[MusicKit] setQueueAndPlay: ${songIds.length} songs, startIndex=${startIndex}`);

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
