import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Song, Playlist } from '@/types/music';
import { apiRequest, getApiUrl } from '@/lib/query-client';

const AUTH_TOKEN_KEY = 'flowstate_auth_token';

async function authApiRequest(method: string, path: string, data?: unknown) {
  const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
  const baseUrl = getApiUrl();
  const url = new URL(path, baseUrl);
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (data) headers['Content-Type'] = 'application/json';
  const res = await fetch(url, {
    method,
    headers,
    body: data ? JSON.stringify(data) : undefined,
    credentials: 'include',
  });
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
  return res;
}

interface AppleMusicSyncResult {
  playlistCount: number;
  songCount: number;
}

interface AppleMusicState {
  isConfigured: boolean;
  isConnected: boolean;
  isLoading: boolean;
  developerToken: string | null;
  musicUserToken: string | null;
  error: string | null;
}

interface AppleMusicContextType {
  state: AppleMusicState;
  checkStatus: () => Promise<void>;
  connect: (musicUserToken: string) => Promise<void>;
  disconnect: () => Promise<void>;
  fetchPlaylists: () => Promise<Playlist[]>;
  fetchPlaylistTracks: (playlistSourceId: string) => Promise<Song[]>;
  fetchLibrarySongs: (limit?: number, offset?: number) => Promise<Song[]>;
  searchSongs: (term: string) => Promise<Song[]>;
  getDeveloperToken: () => Promise<string | null>;
  syncLibrary: () => Promise<AppleMusicSyncResult>;
}

const AppleMusicContext = createContext<AppleMusicContextType | undefined>(undefined);

const STORAGE_KEY = '@flowstate_apple_music_token';

export function AppleMusicProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppleMusicState>({
    isConfigured: false,
    isConnected: false,
    isLoading: false,
    developerToken: null,
    musicUserToken: null,
    error: null,
  });

  const checkStatus = useCallback(async () => {
    try {
      const baseUrl = getApiUrl();
      const url = new URL('/api/apple-music/status', baseUrl);
      const res = await fetch(url, { credentials: 'include' });
      const data = await res.json();

      const savedToken = await AsyncStorage.getItem(STORAGE_KEY);

      setState(prev => ({
        ...prev,
        isConfigured: data.configured,
        isConnected: !!savedToken && data.configured,
        musicUserToken: savedToken,
      }));
    } catch (error) {
      console.error('Failed to check Apple Music status:', error);
    }
  }, []);

  const getDeveloperToken = useCallback(async (): Promise<string | null> => {
    try {
      const baseUrl = getApiUrl();
      const url = new URL('/api/apple-music/developer-token', baseUrl);
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) return null;
      const data = await res.json();
      setState(prev => ({ ...prev, developerToken: data.token }));
      return data.token;
    } catch {
      return null;
    }
  }, []);

  const connect = useCallback(async (musicUserToken: string) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));
    try {
      await AsyncStorage.setItem(STORAGE_KEY, musicUserToken);
      setState(prev => ({
        ...prev,
        isConnected: true,
        isLoading: false,
        musicUserToken,
      }));
    } catch (error: any) {
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: error.message || 'Failed to connect',
      }));
    }
  }, []);

  const disconnect = useCallback(async () => {
    await AsyncStorage.removeItem(STORAGE_KEY);
    setState(prev => ({
      ...prev,
      isConnected: false,
      musicUserToken: null,
    }));
  }, []);

  const syncLibrary = useCallback(async (): Promise<AppleMusicSyncResult> => {
    if (!state.musicUserToken) throw new Error('Not connected to Apple Music');

    setState(prev => ({ ...prev, isLoading: true, error: null }));
    try {
      const res = await authApiRequest('POST', '/api/apple-music/sync', {
        musicUserToken: state.musicUserToken,
      });
      const data = await res.json();
      setState(prev => ({ ...prev, isLoading: false }));
      return {
        playlistCount: data.playlistCount || 0,
        songCount: data.songCount || 0,
      };
    } catch (error: any) {
      setState(prev => ({ ...prev, isLoading: false, error: error.message }));
      throw error;
    }
  }, [state.musicUserToken]);

  const fetchPlaylists = useCallback(async (): Promise<Playlist[]> => {
    if (!state.musicUserToken) return [];

    try {
      const res = await apiRequest('POST', '/api/apple-music/playlists', {
        musicUserToken: state.musicUserToken,
      });
      const data = await res.json();

      return (data.playlists || []).map((p: any) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        artworkUrl: p.artworkUrl,
        songs: [],
        createdAt: new Date(),
      }));
    } catch (error) {
      console.error('Failed to fetch Apple Music playlists:', error);
      return [];
    }
  }, [state.musicUserToken]);

  const fetchPlaylistTracks = useCallback(async (playlistSourceId: string): Promise<Song[]> => {
    if (!state.musicUserToken) return [];

    try {
      const res = await apiRequest('POST', '/api/apple-music/playlist-tracks', {
        musicUserToken: state.musicUserToken,
        playlistId: playlistSourceId,
      });
      const data = await res.json();
      return data.tracks || [];
    } catch (error) {
      console.error('Failed to fetch playlist tracks:', error);
      return [];
    }
  }, [state.musicUserToken]);

  const fetchLibrarySongs = useCallback(async (limit = 100, offset = 0): Promise<Song[]> => {
    if (!state.musicUserToken) return [];

    try {
      const res = await apiRequest('POST', '/api/apple-music/library-songs', {
        musicUserToken: state.musicUserToken,
        limit,
        offset,
      });
      const data = await res.json();
      return data.songs || [];
    } catch (error) {
      console.error('Failed to fetch library songs:', error);
      return [];
    }
  }, [state.musicUserToken]);

  const searchSongs = useCallback(async (term: string): Promise<Song[]> => {
    try {
      const baseUrl = getApiUrl();
      const url = new URL('/api/apple-music/search', baseUrl);
      url.searchParams.set('term', term);
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) return [];
      const data = await res.json();
      return data.results || [];
    } catch (error) {
      console.error('Failed to search Apple Music:', error);
      return [];
    }
  }, []);

  return (
    <AppleMusicContext.Provider
      value={{
        state,
        checkStatus,
        connect,
        disconnect,
        fetchPlaylists,
        fetchPlaylistTracks,
        fetchLibrarySongs,
        searchSongs,
        getDeveloperToken,
        syncLibrary,
      }}
    >
      {children}
    </AppleMusicContext.Provider>
  );
}

export function useAppleMusic() {
  const context = useContext(AppleMusicContext);
  if (context === undefined) {
    throw new Error('useAppleMusic must be used within an AppleMusicProvider');
  }
  return context;
}
