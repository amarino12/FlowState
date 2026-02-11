import type { Express } from "express";
import { createServer, type Server } from "node:http";
import { hash, compare } from "bcrypt";
import jwt from "jsonwebtoken";
import { storage } from "./storage";
import {
  isAppleMusicConfigured,
  generateDeveloperToken,
  fetchUserPlaylists as fetchApplePlaylists,
  fetchPlaylistTracks as fetchAppleTracks,
  fetchUserLibrarySongs,
  searchCatalog,
} from "./apple-music";
import {
  isSpotifyConfigured,
  getSpotifyClientId,
  getSpotifyAuthUrl,
  exchangeCodeForToken,
  refreshAccessToken,
  fetchUserPlaylists as fetchSpotifyPlaylists,
  fetchPlaylistTracks as fetchSpotifyTracks,
  fetchUserSavedTracks,
  searchTracks as searchSpotifyTracks,
} from "./spotify";

const JWT_SECRET = process.env.SESSION_SECRET || "flowstate-secret-key";

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth routes
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { email, password, displayName } = req.body;

      if (!email || !password || !displayName) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        return res.status(400).json({ message: "Email already registered" });
      }

      const hashedPassword = await hash(password, 10);
      const user = await storage.createUser({
        email,
        password: hashedPassword,
        displayName,
        provider: "email",
      });

      const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });

      res.json({
        user: {
          id: user.id,
          email: user.email,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
          provider: user.provider,
        },
        token,
      });
    } catch (error) {
      console.error("Registration error:", error);
      res.status(500).json({ message: "Registration failed" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ message: "Missing email or password" });
      }

      const user = await storage.getUserByEmail(email);
      if (!user || !user.password) {
        return res.status(401).json({ message: "Invalid email or password" });
      }

      const isValidPassword = await compare(password, user.password);
      if (!isValidPassword) {
        return res.status(401).json({ message: "Invalid email or password" });
      }

      const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });

      res.json({
        user: {
          id: user.id,
          email: user.email,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
          provider: user.provider,
        },
        token,
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ message: "Login failed" });
    }
  });

  app.post("/api/auth/apple", async (req, res) => {
    try {
      const { identityToken, fullName } = req.body;

      if (!identityToken) {
        return res.status(400).json({ message: "Missing identity token" });
      }

      // Decode Apple JWT to get user info (in production, verify with Apple's public keys)
      const decodedToken = jwt.decode(identityToken) as { sub: string; email?: string } | null;
      if (!decodedToken || !decodedToken.sub) {
        return res.status(400).json({ message: "Invalid identity token" });
      }

      const appleUserId = decodedToken.sub;
      const email = decodedToken.email || `${appleUserId}@apple.flowstate.local`;

      let user = await storage.getUserByAppleId(appleUserId);

      if (!user) {
        user = await storage.createUser({
          email,
          displayName: fullName || "Apple User",
          provider: "apple",
          appleUserId,
        });
      }

      const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });

      res.json({
        user: {
          id: user.id,
          email: user.email,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
          provider: user.provider,
        },
        token,
      });
    } catch (error) {
      console.error("Apple login error:", error);
      res.status(500).json({ message: "Apple login failed" });
    }
  });

  app.get("/api/auth/me", async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const token = authHeader.substring(7);
      const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };

      const user = await storage.getUser(decoded.userId);
      if (!user) {
        return res.status(401).json({ message: "User not found" });
      }

      res.json({
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        provider: user.provider,
      });
    } catch (error) {
      res.status(401).json({ message: "Invalid token" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    res.json({ message: "Logged out successfully" });
  });

  app.get("/api/apple-music/status", (req, res) => {
    res.json({
      configured: isAppleMusicConfigured(),
    });
  });

  app.get("/api/apple-music/developer-token", (req, res) => {
    const token = generateDeveloperToken();
    if (!token) {
      return res.status(503).json({
        message: "Apple Music is not configured. Provide APPLE_MUSIC_TEAM_ID, APPLE_MUSIC_KEY_ID, and APPLE_MUSIC_PRIVATE_KEY.",
      });
    }
    res.json({ token });
  });

  app.post("/api/apple-music/playlists", async (req, res) => {
    try {
      const { musicUserToken } = req.body;
      if (!musicUserToken) {
        return res.status(400).json({ message: "Missing musicUserToken" });
      }

      const developerToken = generateDeveloperToken();
      if (!developerToken) {
        return res.status(503).json({ message: "Apple Music not configured" });
      }

      const playlists = await fetchApplePlaylists(developerToken, musicUserToken);
      res.json({ playlists });
    } catch (error: any) {
      console.error("Apple Music playlists error:", error);
      res.status(500).json({ message: error.message || "Failed to fetch playlists" });
    }
  });

  app.post("/api/apple-music/playlist-tracks", async (req, res) => {
    try {
      const { musicUserToken, playlistId } = req.body;
      if (!musicUserToken || !playlistId) {
        return res.status(400).json({ message: "Missing musicUserToken or playlistId" });
      }

      const developerToken = generateDeveloperToken();
      if (!developerToken) {
        return res.status(503).json({ message: "Apple Music not configured" });
      }

      const tracks = await fetchAppleTracks(developerToken, musicUserToken, playlistId);
      res.json({ tracks });
    } catch (error: any) {
      console.error("Apple Music tracks error:", error);
      res.status(500).json({ message: error.message || "Failed to fetch tracks" });
    }
  });

  app.post("/api/apple-music/library-songs", async (req, res) => {
    try {
      const { musicUserToken, limit, offset } = req.body;
      if (!musicUserToken) {
        return res.status(400).json({ message: "Missing musicUserToken" });
      }

      const developerToken = generateDeveloperToken();
      if (!developerToken) {
        return res.status(503).json({ message: "Apple Music not configured" });
      }

      const songs = await fetchUserLibrarySongs(
        developerToken,
        musicUserToken,
        limit || 100,
        offset || 0
      );
      res.json({ songs });
    } catch (error: any) {
      console.error("Apple Music library error:", error);
      res.status(500).json({ message: error.message || "Failed to fetch library" });
    }
  });

  app.get("/api/apple-music/search", async (req, res) => {
    try {
      const { term, storefront, limit } = req.query;
      if (!term) {
        return res.status(400).json({ message: "Missing search term" });
      }

      const developerToken = generateDeveloperToken();
      if (!developerToken) {
        return res.status(503).json({ message: "Apple Music not configured" });
      }

      const results = await searchCatalog(
        developerToken,
        term as string,
        (storefront as string) || "us",
        Number(limit) || 25
      );
      res.json({ results });
    } catch (error: any) {
      console.error("Apple Music search error:", error);
      res.status(500).json({ message: error.message || "Search failed" });
    }
  });

  // Spotify routes
  app.get("/api/spotify/status", (req, res) => {
    res.json({
      configured: isSpotifyConfigured(),
      clientId: getSpotifyClientId(),
    });
  });

  app.get("/api/spotify/auth-url", (req, res) => {
    const { redirectUri, state } = req.query;
    if (!redirectUri) {
      return res.status(400).json({ message: "Missing redirectUri" });
    }

    const url = getSpotifyAuthUrl(redirectUri as string, (state as string) || "");
    if (!url) {
      return res.status(503).json({ message: "Spotify is not configured" });
    }

    res.json({ url });
  });

  app.post("/api/spotify/token", async (req, res) => {
    try {
      const { code, redirectUri } = req.body;
      if (!code || !redirectUri) {
        return res.status(400).json({ message: "Missing code or redirectUri" });
      }

      const tokenData = await exchangeCodeForToken(code, redirectUri);
      if (!tokenData) {
        return res.status(503).json({ message: "Spotify not configured" });
      }

      res.json(tokenData);
    } catch (error: any) {
      console.error("Spotify token exchange error:", error);
      res.status(500).json({ message: error.message || "Token exchange failed" });
    }
  });

  app.post("/api/spotify/refresh", async (req, res) => {
    try {
      const { refreshToken } = req.body;
      if (!refreshToken) {
        return res.status(400).json({ message: "Missing refreshToken" });
      }

      const tokenData = await refreshAccessToken(refreshToken);
      if (!tokenData) {
        return res.status(503).json({ message: "Spotify not configured" });
      }

      res.json(tokenData);
    } catch (error: any) {
      console.error("Spotify refresh error:", error);
      res.status(500).json({ message: error.message || "Token refresh failed" });
    }
  });

  app.post("/api/spotify/playlists", async (req, res) => {
    try {
      const { accessToken, limit, offset } = req.body;
      if (!accessToken) {
        return res.status(400).json({ message: "Missing accessToken" });
      }

      const playlists = await fetchSpotifyPlaylists(accessToken, limit || 50, offset || 0);
      res.json({ playlists });
    } catch (error: any) {
      console.error("Spotify playlists error:", error);
      res.status(500).json({ message: error.message || "Failed to fetch playlists" });
    }
  });

  app.post("/api/spotify/playlist-tracks", async (req, res) => {
    try {
      const { accessToken, playlistId, limit, offset } = req.body;
      if (!accessToken || !playlistId) {
        return res.status(400).json({ message: "Missing accessToken or playlistId" });
      }

      const tracks = await fetchSpotifyTracks(accessToken, playlistId, limit || 100, offset || 0);
      res.json({ tracks });
    } catch (error: any) {
      console.error("Spotify tracks error:", error);
      res.status(500).json({ message: error.message || "Failed to fetch tracks" });
    }
  });

  app.post("/api/spotify/saved-tracks", async (req, res) => {
    try {
      const { accessToken, limit, offset } = req.body;
      if (!accessToken) {
        return res.status(400).json({ message: "Missing accessToken" });
      }

      const tracks = await fetchUserSavedTracks(accessToken, limit || 50, offset || 0);
      res.json({ tracks });
    } catch (error: any) {
      console.error("Spotify saved tracks error:", error);
      res.status(500).json({ message: error.message || "Failed to fetch saved tracks" });
    }
  });

  app.get("/api/spotify/search", async (req, res) => {
    try {
      const { q, accessToken, limit } = req.query;
      if (!q || !accessToken) {
        return res.status(400).json({ message: "Missing search query or accessToken" });
      }

      const results = await searchSpotifyTracks(
        accessToken as string,
        q as string,
        Number(limit) || 25
      );
      res.json({ results });
    } catch (error: any) {
      console.error("Spotify search error:", error);
      res.status(500).json({ message: error.message || "Search failed" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
