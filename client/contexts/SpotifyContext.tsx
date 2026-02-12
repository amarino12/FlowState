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

interface SpotifyState {
  isConfigured: boolean;
  isConnected: boolean;
  isLoading: boolean;
  accessToken: string | null;
  refreshToken: string | null;
  expiresAt: number | null;
  error: string | null;
}

interface SpotifySyncResult {
  playlistCount: number;
  songCount: number;
}

interface SpotifyContextType {
  state: SpotifyState;
  checkStatus: () => Promise<void>;
  getAuthUrl: (redirectUri: string) => Promise<string | null>;
  handleAuthCallback: (code: string, redirectUri: string) => Promise<void>;
  disconnect: () => Promise<void>;
  syncLibrary: () => Promise<SpotifySyncResult>;
  fetchPlaylists: () => Promise<Playlist[]>;
  fetchPlaylistTracks: (playlistSourceId: string) => Promise<Song[]>;
  fetchSavedTracks: (limit?: number, offset?: number) => Promise<Song[]>;
  searchSongs: (query: string) => Promise<Song[]>;
}

const SpotifyContext = createContext<SpotifyContextType | undefined>(undefined);

const ACCESS_TOKEN_KEY = '@flowstate_spotify_access';
const REFRESH_TOKEN_KEY = '@flowstate_spotify_refresh';
const EXPIRES_KEY = '@flowstate_spotify_expires';

export function SpotifyProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SpotifyState>({
    isConfigured: false,
    isConnected: false,
    isLoading: false,
    accessToken: null,
    refreshToken: null,
    expiresAt: null,
    error: null,
  });

  const getValidToken = useCallback(async (): Promise<string | null> => {
    let { accessToken, refreshToken, expiresAt } = state;

    if (!accessToken || !refreshToken) {
      accessToken = await AsyncStorage.getItem(ACCESS_TOKEN_KEY);
      refreshToken = await AsyncStorage.getItem(REFRESH_TOKEN_KEY);
      const expiresStr = await AsyncStorage.getItem(EXPIRES_KEY);
      expiresAt = expiresStr ? parseInt(expiresStr, 10) : null;
    }

    if (!accessToken) return null;

    if (expiresAt && Date.now() > expiresAt - 60000 && refreshToken) {
      try {
        const res = await apiRequest('POST', '/api/spotify/refresh', {
          refreshToken,
        });
        const data = await res.json();

        const newExpiresAt = Date.now() + data.expires_in * 1000;
        await AsyncStorage.setItem(ACCESS_TOKEN_KEY, data.access_token);
        await AsyncStorage.setItem(EXPIRES_KEY, String(newExpiresAt));
        if (data.refresh_token) {
          await AsyncStorage.setItem(REFRESH_TOKEN_KEY, data.refresh_token);
        }

        setState(prev => ({
          ...prev,
          accessToken: data.access_token,
          refreshToken: data.refresh_token || prev.refreshToken,
          expiresAt: newExpiresAt,
        }));

        return data.access_token;
      } catch {
        return accessToken;
      }
    }

    return accessToken;
  }, [state.accessToken, state.refreshToken, state.expiresAt]);

  const checkStatus = useCallback(async () => {
    try {
      const baseUrl = getApiUrl();
      const url = new URL('/api/spotify/status', baseUrl);
      const res = await fetch(url, { credentials: 'include' });
      const data = await res.json();

      const savedToken = await AsyncStorage.getItem(ACCESS_TOKEN_KEY);
      const savedRefresh = await AsyncStorage.getItem(REFRESH_TOKEN_KEY);
      const savedExpires = await AsyncStorage.getItem(EXPIRES_KEY);

      setState(prev => ({
        ...prev,
        isConfigured: data.configured,
        isConnected: !!savedToken && data.configured,
        accessToken: savedToken,
        refreshToken: savedRefresh,
        expiresAt: savedExpires ? parseInt(savedExpires, 10) : null,
      }));
    } catch (error) {
      console.error('Failed to check Spotify status:', error);
    }
  }, []);

  const getAuthUrl = useCallback(async (redirectUri: string): Promise<string | null> => {
    try {
      const baseUrl = getApiUrl();
      const url = new URL('/api/spotify/auth-url', baseUrl);
      url.searchParams.set('redirectUri', redirectUri);
      url.searchParams.set('state', Math.random().toString(36).substring(7));
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) return null;
      const data = await res.json();
      return data.url;
    } catch {
      return null;
    }
  }, []);

  const handleAuthCallback = useCallback(async (code: string, redirectUri: string) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));
    try {
      const res = await apiRequest('POST', '/api/spotify/token', {
        code,
        redirectUri,
      });
      const data = await res.json();

      const expiresAt = Date.now() + data.expires_in * 1000;

      await AsyncStorage.setItem(ACCESS_TOKEN_KEY, data.access_token);
      await AsyncStorage.setItem(EXPIRES_KEY, String(expiresAt));
      if (data.refresh_token) {
        await AsyncStorage.setItem(REFRESH_TOKEN_KEY, data.refresh_token);
      }

      setState(prev => ({
        ...prev,
        isConnected: true,
        isLoading: false,
        accessToken: data.access_token,
        refreshToken: data.refresh_token || null,
        expiresAt,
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
    await AsyncStorage.multiRemove([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, EXPIRES_KEY]);
    setState(prev => ({
      ...prev,
      isConnected: false,
      accessToken: null,
      refreshToken: null,
      expiresAt: null,
    }));
  }, []);

  const syncLibrary = useCallback(async (): Promise<SpotifySyncResult> => {
    const token = await getValidToken();
    if (!token) throw new Error('Not connected to Spotify');

    setState(prev => ({ ...prev, isLoading: true, error: null }));
    try {
      const res = await authApiRequest('POST', '/api/spotify/sync', {
        accessToken: token,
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
  }, [getValidToken]);

  const fetchPlaylists = useCallback(async (): Promise<Playlist[]> => {
    const token = await getValidToken();
    if (!token) return [];

    try {
      const res = await apiRequest('POST', '/api/spotify/playlists', {
        accessToken: token,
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
      console.error('Failed to fetch Spotify playlists:', error);
      return [];
    }
  }, [getValidToken]);

  const fetchPlaylistTracks = useCallback(async (playlistSourceId: string): Promise<Song[]> => {
    const token = await getValidToken();
    if (!token) return [];

    try {
      const res = await apiRequest('POST', '/api/spotify/playlist-tracks', {
        accessToken: token,
        playlistId: playlistSourceId,
      });
      const data = await res.json();
      return data.tracks || [];
    } catch (error) {
      console.error('Failed to fetch Spotify playlist tracks:', error);
      return [];
    }
  }, [getValidToken]);

  const fetchSavedTracks = useCallback(async (limit = 50, offset = 0): Promise<Song[]> => {
    const token = await getValidToken();
    if (!token) return [];

    try {
      const res = await apiRequest('POST', '/api/spotify/saved-tracks', {
        accessToken: token,
        limit,
        offset,
      });
      const data = await res.json();
      return data.tracks || [];
    } catch (error) {
      console.error('Failed to fetch saved tracks:', error);
      return [];
    }
  }, [getValidToken]);

  const searchSongs = useCallback(async (query: string): Promise<Song[]> => {
    const token = await getValidToken();
    if (!token) return [];

    try {
      const baseUrl = getApiUrl();
      const url = new URL('/api/spotify/search', baseUrl);
      url.searchParams.set('q', query);
      url.searchParams.set('accessToken', token);
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) return [];
      const data = await res.json();
      return data.results || [];
    } catch (error) {
      console.error('Failed to search Spotify:', error);
      return [];
    }
  }, [getValidToken]);

  return (
    <SpotifyContext.Provider
      value={{
        state,
        checkStatus,
        getAuthUrl,
        handleAuthCallback,
        disconnect,
        syncLibrary,
        fetchPlaylists,
        fetchPlaylistTracks,
        fetchSavedTracks,
        searchSongs,
      }}
    >
      {children}
    </SpotifyContext.Provider>
  );
}

export function useSpotify() {
  const context = useContext(SpotifyContext);
  if (context === undefined) {
    throw new Error('useSpotify must be used within a SpotifyProvider');
  }
  return context;
}
