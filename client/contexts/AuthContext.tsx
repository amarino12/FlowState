import React, { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApiUrl } from '@/lib/query-client';

interface User {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  provider: 'email' | 'google' | 'apple';
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isGuest: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  loginWithApple: (identityToken: string, fullName?: string) => Promise<void>;
  continueAsGuest: () => void;
  logout: () => Promise<void>;
  updateProfile: (displayName: string, avatarUrl?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_TOKEN_KEY = 'flowstate_auth_token';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGuest, setIsGuest] = useState(false);

  useEffect(() => {
    checkAuthStatus();
  }, []);

  const checkAuthStatus = async () => {
    try {
      const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
      if (token) {
        const response = await fetch(new URL('/api/auth/me', getApiUrl()).toString(), {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) {
          const userData = await response.json();
          setUser(userData);
        } else {
          await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
        }
      }
    } catch (error) {
      console.error('Auth check failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const login = useCallback(async (email: string, password: string) => {
    const response = await fetch(new URL('/api/auth/login', getApiUrl()).toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Login failed');
    }
    
    const { user: userData, token } = await response.json();
    await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
    setUser(userData);
  }, []);

  const register = useCallback(async (email: string, password: string, displayName: string) => {
    const response = await fetch(new URL('/api/auth/register', getApiUrl()).toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, displayName }),
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Registration failed');
    }
    
    const { user: userData, token } = await response.json();
    await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
    setUser(userData);
  }, []);

  const loginWithGoogle = useCallback(async () => {
    throw new Error('Google login not implemented yet');
  }, []);

  const loginWithApple = useCallback(async (identityToken: string, fullName?: string) => {
    const response = await fetch(new URL('/api/auth/apple', getApiUrl()).toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identityToken, fullName }),
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Apple login failed');
    }
    
    const { user: userData, token } = await response.json();
    await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
    setUser(userData);
  }, []);

  const continueAsGuest = useCallback(() => {
    const guestUser: User = {
      id: 'guest',
      email: 'guest@flowstate.app',
      displayName: 'Guest',
      provider: 'email',
    };
    setUser(guestUser);
    setIsGuest(true);
  }, []);

  const logout = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
      if (token) {
        await fetch(new URL('/api/auth/logout', getApiUrl()).toString(), {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      }
    } catch (error) {
      console.error('Logout request failed:', error);
    } finally {
      await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
      setUser(null);
      setIsGuest(false);
    }
  }, []);

  const updateProfile = useCallback(async (displayName: string, avatarUrl?: string) => {
    if (!user) return;
    if (isGuest) {
      setUser({ ...user, displayName, ...(avatarUrl !== undefined ? { avatarUrl } : {}) });
      return;
    }
    const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) return;
    const body: Record<string, string> = {};
    if (displayName) body.displayName = displayName;
    if (avatarUrl !== undefined) body.avatarUrl = avatarUrl;
    const response = await fetch(new URL('/api/auth/profile', getApiUrl()).toString(), {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Failed to update profile');
    }
    const updatedUser = await response.json();
    setUser(updatedUser);
  }, [user, isGuest]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        isGuest,
        login,
        register,
        loginWithGoogle,
        loginWithApple,
        continueAsGuest,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
