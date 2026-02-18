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

let playerIframe: HTMLIFrameElement | null = null;
let isConfigured = false;
let configPromise: Promise<boolean> | null = null;
let playbackCallback: PlaybackStateCallback | null = null;
let trackChangeCallback: TrackChangeCallback | null = null;

function sendToPlayer(action: string, data: Record<string, any> = {}) {
  if (!playerIframe?.contentWindow) return;
  playerIframe.contentWindow.postMessage({ source: 'musickit-host', action, ...data }, '*');
}

function setupMessageListener() {
  if (typeof window === 'undefined') return;
  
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

      case 'log':
        console.log('[MusicKit-iframe]', msg.message);
        break;

      case 'error':
        console.error('[MusicKit-iframe]', msg.message);
        break;

      case 'configured':
        console.log('[MusicKit] Configured via iframe:', msg.success);
        break;

      case 'playing':
        console.log('[MusicKit] Playback started');
        break;

      case 'scriptLoaded':
        console.log('[MusicKit] Script loaded in iframe');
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
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) return null;
    const data = await res.json();
    return data.token || null;
  } catch {
    return null;
  }
}

function createPlayerIframe(): Promise<HTMLIFrameElement> {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('Not in browser'));
      return;
    }

    const existing = document.getElementById('musickit-player-frame') as HTMLIFrameElement;
    if (existing) {
      resolve(existing);
      return;
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'musickit-player-frame';
    iframe.style.display = 'none';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = 'none';
    iframe.style.position = 'absolute';
    iframe.allow = 'autoplay; encrypted-media';

    const baseUrl = getApiUrl();
    iframe.src = new URL('/api/apple-music/player', baseUrl).toString();

    iframe.onload = () => {
      console.log('[MusicKit] Player iframe loaded');
      resolve(iframe);
    };

    iframe.onerror = () => {
      reject(new Error('Failed to load MusicKit player iframe'));
    };

    document.body.appendChild(iframe);

    setTimeout(() => {
      reject(new Error('Player iframe load timed out'));
    }, 15000);
  });
}

export async function initMusicKit(): Promise<any> {
  if (Platform.OS !== 'web') return null;
  if (isConfigured && playerIframe) return playerIframe;
  if (configPromise) return configPromise;

  setupMessageListener();

  configPromise = (async () => {
    try {
      const devToken = await fetchDeveloperToken();
      if (!devToken) {
        console.log('[MusicKit] No developer token available');
        return null;
      }

      playerIframe = await createPlayerIframe();

      await new Promise(resolve => setTimeout(resolve, 2000));

      const userToken = await AsyncStorage.getItem(APPLE_TOKEN_KEY);

      return new Promise((resolve) => {
        const onConfigured = (event: MessageEvent) => {
          const msg = event.data;
          if (msg?.source === 'musickit-player' && msg?.type === 'configured') {
            window.removeEventListener('message', onConfigured);
            if (msg.success) {
              isConfigured = true;
              console.log('[MusicKit] Successfully configured via iframe');
              resolve(playerIframe);
            } else {
              console.error('[MusicKit] Configuration failed');
              resolve(null);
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
            resolve(null);
          }
        }, 15000);
      });
    } catch (e: any) {
      console.error('[MusicKit] Init failed:', e?.message || e);
      isConfigured = false;
      configPromise = null;
      return null;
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
  const mk = await initMusicKit();
  if (!mk) {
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
    }, 15000);
  });
}

export async function playMusic(): Promise<void> {
  const mk = await initMusicKit();
  if (!mk) return;
  sendToPlayer('play');
}

export async function pauseMusic(): Promise<void> {
  const mk = await initMusicKit();
  if (!mk) return;
  sendToPlayer('pause');
}

export async function skipToNext(): Promise<void> {
  const mk = await initMusicKit();
  if (!mk) return;
  sendToPlayer('skipNext');
}

export async function skipToPrevious(): Promise<void> {
  const mk = await initMusicKit();
  if (!mk) return;
  sendToPlayer('skipPrevious');
}

export async function seekToTime(time: number): Promise<void> {
  const mk = await initMusicKit();
  if (!mk) return;
  sendToPlayer('seekTo', { time });
}

export async function stopMusic(): Promise<void> {
  const mk = await initMusicKit();
  if (!mk) return;
  sendToPlayer('stop');
}

export function isAvailable(): boolean {
  return Platform.OS === 'web' && isConfigured;
}

export function getPlaybackTime(): { currentTime: number; duration: number } {
  return { currentTime: 0, duration: 0 };
}
