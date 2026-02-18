import type { Express } from "express";
import { createServer, type Server } from "node:http";
import { readFileSync } from "node:fs";
import { join } from "node:path";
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
  getClientCredentialsToken,
  lookupArtwork,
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

  app.put("/api/auth/profile", async (req, res) => {
    try {
      const userId = authenticateToken(req, res);
      if (!userId) return;

      const { displayName, avatarUrl } = req.body;
      if (!displayName && avatarUrl === undefined) {
        return res.status(400).json({ message: "No fields to update" });
      }

      const user = await storage.updateUser(userId, { displayName, avatarUrl });
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      res.json({
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        provider: user.provider,
      });
    } catch (error) {
      console.error("Update profile error:", error);
      res.status(500).json({ message: "Failed to update profile" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    res.json({ message: "Logged out successfully" });
  });

  // Helper to extract userId from JWT
  const authenticateToken = (req: any, res: any): string | null => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({ message: "Unauthorized" });
      return null;
    }
    try {
      const token = authHeader.substring(7);
      const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
      return decoded.userId;
    } catch {
      res.status(401).json({ message: "Invalid token" });
      return null;
    }
  };

  // Playlist routes
  app.get("/api/playlists", async (req, res) => {
    try {
      const userId = authenticateToken(req, res);
      if (!userId) return;
      const userPlaylists = await storage.getPlaylistsByUser(userId);
      res.json({ playlists: userPlaylists });
    } catch (error) {
      console.error("Fetch playlists error:", error);
      res.status(500).json({ message: "Failed to fetch playlists" });
    }
  });

  app.get("/api/playlists/:id", async (req, res) => {
    try {
      const userId = authenticateToken(req, res);
      if (!userId) return;
      const playlist = await storage.getPlaylistById(req.params.id);
      if (!playlist) {
        return res.status(404).json({ message: "Playlist not found" });
      }
      res.json({ playlist });
    } catch (error) {
      console.error("Fetch playlist error:", error);
      res.status(500).json({ message: "Failed to fetch playlist" });
    }
  });

  app.post("/api/playlists", async (req, res) => {
    try {
      const userId = authenticateToken(req, res);
      if (!userId) return;
      const { name, description } = req.body;
      if (!name) {
        return res.status(400).json({ message: "Missing playlist name" });
      }
      const playlist = await storage.createPlaylist(userId, name, description);
      res.json({ playlist });
    } catch (error) {
      console.error("Create playlist error:", error);
      res.status(500).json({ message: "Failed to create playlist" });
    }
  });

  app.delete("/api/playlists/:id", async (req, res) => {
    try {
      const userId = authenticateToken(req, res);
      if (!userId) return;
      await storage.deletePlaylist(req.params.id, userId);
      res.json({ message: "Playlist deleted" });
    } catch (error) {
      console.error("Delete playlist error:", error);
      res.status(500).json({ message: "Failed to delete playlist" });
    }
  });

  // Song routes
  app.post("/api/playlists/:id/songs", async (req, res) => {
    try {
      const userId = authenticateToken(req, res);
      if (!userId) return;
      const { title, artist, album, duration, artworkUrl, externalId, source } = req.body;
      if (!title || !artist || !album || duration === undefined) {
        return res.status(400).json({ message: "Missing required song fields" });
      }
      const song = await storage.addSongToPlaylist(req.params.id, {
        title, artist, album, duration, artworkUrl, externalId, source,
      });
      res.json({ song });
    } catch (error) {
      console.error("Add song error:", error);
      res.status(500).json({ message: "Failed to add song" });
    }
  });

  app.delete("/api/playlists/:playlistId/songs/:songId", async (req, res) => {
    try {
      const userId = authenticateToken(req, res);
      if (!userId) return;
      await storage.removeSongFromPlaylist(req.params.playlistId, req.params.songId);
      res.json({ message: "Song removed" });
    } catch (error) {
      console.error("Remove song error:", error);
      res.status(500).json({ message: "Failed to remove song" });
    }
  });

  // Shuffle history routes
  app.get("/api/shuffle-history", async (req, res) => {
    try {
      const userId = authenticateToken(req, res);
      if (!userId) return;
      const history = await storage.getShuffleHistory(userId);
      res.json({ history });
    } catch (error) {
      console.error("Fetch shuffle history error:", error);
      res.status(500).json({ message: "Failed to fetch shuffle history" });
    }
  });

  app.post("/api/shuffle-history", async (req, res) => {
    try {
      const userId = authenticateToken(req, res);
      if (!userId) return;
      const { playlistId, playlistName, songCount } = req.body;
      if (!playlistName || songCount === undefined) {
        return res.status(400).json({ message: "Missing required fields" });
      }
      const entry = await storage.addShuffleHistory(userId, playlistId || null, playlistName, songCount);
      res.json({ entry });
    } catch (error) {
      console.error("Add shuffle history error:", error);
      res.status(500).json({ message: "Failed to add shuffle history" });
    }
  });

  app.post("/api/shuffle-history/:id/favorite", async (req, res) => {
    try {
      const userId = authenticateToken(req, res);
      if (!userId) return;
      const entry = await storage.toggleShuffleFavorite(req.params.id, userId);
      if (!entry) {
        return res.status(404).json({ message: "Shuffle history entry not found" });
      }
      res.json({ entry });
    } catch (error) {
      console.error("Toggle shuffle favorite error:", error);
      res.status(500).json({ message: "Failed to toggle favorite" });
    }
  });

  app.get("/api/shuffle-favorites", async (req, res) => {
    try {
      const userId = authenticateToken(req, res);
      if (!userId) return;
      const favorites = await storage.getFavoriteShuffles(userId);
      res.json({ favorites });
    } catch (error) {
      console.error("Fetch shuffle favorites error:", error);
      res.status(500).json({ message: "Failed to fetch favorites" });
    }
  });

  app.post("/api/playlists/:id/shuffle", async (req, res) => {
    try {
      const userId = authenticateToken(req, res);
      if (!userId) return;
      await storage.updatePlaylistLastShuffled(req.params.id);
      res.json({ message: "Shuffle recorded" });
    } catch (error) {
      console.error("Record shuffle error:", error);
      res.status(500).json({ message: "Failed to record shuffle" });
    }
  });

  app.get("/api/apple-music/auth-page", (req, res) => {
    const token = generateDeveloperToken();
    if (!token) {
      return res.status(503).send("Apple Music is not configured.");
    }

    try {
      const templatePath = join(__dirname, "templates", "apple-music-auth.html");
      let html = readFileSync(templatePath, "utf-8");
      html = html.replace("{{DEVELOPER_TOKEN}}", token);
      res.setHeader("Content-Type", "text/html");
      res.send(html);
    } catch (error: any) {
      console.error("Failed to serve Apple Music auth page:", error);
      res.status(500).send("Failed to load auth page");
    }
  });

  app.get("/api/apple-music/player", (req, res) => {
    try {
      const playerPath = join(__dirname, "templates", "musickit-player.html");
      const html = readFileSync(playerPath, "utf-8");
      res.setHeader("Content-Type", "text/html");
      res.send(html);
    } catch (error: any) {
      console.error("Failed to serve MusicKit player page:", error);
      res.status(500).send("Failed to load player page");
    }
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

  app.post("/api/apple-music/sync", async (req, res) => {
    try {
      const userId = authenticateToken(req, res);
      if (!userId) return;

      const { musicUserToken } = req.body;
      if (!musicUserToken) {
        return res.status(400).json({ message: "Missing musicUserToken" });
      }

      const developerToken = generateDeveloperToken();
      if (!developerToken) {
        return res.status(503).json({ message: "Apple Music not configured" });
      }

      console.log("Starting Apple Music sync for user:", userId);
      const applePlaylists = await fetchApplePlaylists(developerToken, musicUserToken);
      console.log(`Fetched ${applePlaylists.length} playlists from Apple Music`);
      let totalSongs = 0;
      const importedPlaylists = [];

      const BATCH_SIZE = 5;
      for (let i = 0; i < applePlaylists.length; i += BATCH_SIZE) {
        const batch = applePlaylists.slice(i, i + BATCH_SIZE);
        const batchResults = await Promise.allSettled(
          batch.map(async (ap: any) => {
            const existing = await storage.findPlaylistByExternalId(userId, ap.sourceId, "apple_music");
            let playlistId: string;

            if (existing) {
              playlistId = existing.id;
            } else {
              const playlist = await storage.createPlaylist(
                userId,
                ap.name,
                ap.description || undefined,
                ap.artworkUrl || undefined,
                "apple_music",
                ap.sourceId
              );
              playlistId = playlist.id;
            }

            let tracks: any[] = [];
            try {
              tracks = await fetchAppleTracks(developerToken, musicUserToken, ap.sourceId);
              console.log(`Fetched ${tracks.length} tracks for playlist "${ap.name}"`);
            } catch (trackErr: any) {
              console.warn(`Skipping tracks for playlist "${ap.name}": ${trackErr.message}`);
            }

            for (const track of tracks) {
              await storage.addSongToPlaylist(playlistId, {
                title: track.title,
                artist: track.artist,
                album: track.album,
                duration: track.duration,
                artworkUrl: track.artworkUrl,
                externalId: track.sourceId || track.id,
                source: "apple_music",
              });
            }

            const fullPlaylist = await storage.getPlaylistById(playlistId);
            return { playlist: fullPlaylist, songCount: tracks.length };
          })
        );

        for (const result of batchResults) {
          if (result.status === "fulfilled") {
            importedPlaylists.push(result.value.playlist);
            totalSongs += result.value.songCount;
          } else {
            console.warn(`Skipping playlist in batch: ${result.reason?.message || result.reason}`);
          }
        }
      }

      console.log(`Apple Music sync complete: ${importedPlaylists.length} playlists, ${totalSongs} songs`);
      res.json({
        message: "Sync complete",
        playlistCount: importedPlaylists.length,
        songCount: totalSongs,
        playlists: importedPlaylists,
      });
    } catch (error: any) {
      console.error("Apple Music sync error:", error);
      res.status(500).json({ message: error.message || "Sync failed" });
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

  // Spotify Sync - imports all playlists and tracks from Spotify into the user's account
  app.post("/api/spotify/sync", async (req, res) => {
    try {
      const userId = authenticateToken(req, res);
      if (!userId) return;

      const { accessToken } = req.body;
      if (!accessToken) {
        return res.status(400).json({ message: "Missing accessToken" });
      }

      console.log("Starting Spotify sync for user:", userId);
      const spotifyPlaylists = await fetchSpotifyPlaylists(accessToken, 50, 0);
      console.log(`Fetched ${spotifyPlaylists.length} playlists from Spotify`);
      let totalSongs = 0;
      let skippedPlaylists = 0;
      const importedPlaylists = [];

      for (const sp of spotifyPlaylists) {
        try {
          const existing = await storage.findPlaylistByExternalId(userId, sp.sourceId, "spotify");
          let playlistId: string;

          if (existing) {
            playlistId = existing.id;
            skippedPlaylists++;
          } else {
            const playlist = await storage.createPlaylist(
              userId,
              sp.name,
              sp.description || undefined,
              sp.artworkUrl || undefined,
              "spotify",
              sp.sourceId
            );
            playlistId = playlist.id;
          }

          let tracks: any[] = [];
          try {
            tracks = await fetchSpotifyTracks(accessToken, sp.sourceId, 100, 0);
            console.log(`Fetched ${tracks.length} tracks for playlist "${sp.name}"`);
          } catch (trackErr: any) {
            console.warn(`Skipping tracks for playlist "${sp.name}": ${trackErr.message}`);
          }

          for (const track of tracks) {
            await storage.addSongToPlaylist(playlistId, {
              title: track.title,
              artist: track.artist,
              album: track.album,
              duration: track.duration,
              artworkUrl: track.artworkUrl,
              externalId: track.sourceId || track.id,
              source: "spotify",
            });
            totalSongs++;
          }

          const fullPlaylist = await storage.getPlaylistById(playlistId);
          importedPlaylists.push(fullPlaylist);
        } catch (plErr: any) {
          console.warn(`Skipping playlist "${sp.name}": ${plErr.message}`);
        }
      }

      try {
        const savedExternalId = "spotify_liked_songs";
        const existingLiked = await storage.findPlaylistByExternalId(userId, savedExternalId, "spotify");
        let likedPlaylistId: string;

        if (existingLiked) {
          likedPlaylistId = existingLiked.id;
        } else {
          const likedPlaylist = await storage.createPlaylist(
            userId,
            "Liked Songs",
            "Your Spotify liked songs",
            undefined,
            "spotify",
            savedExternalId
          );
          likedPlaylistId = likedPlaylist.id;
        }

        let savedTracks: any[] = [];
        try {
          savedTracks = await fetchUserSavedTracks(accessToken, 50, 0);
          console.log(`Fetched ${savedTracks.length} saved/liked tracks from Spotify`);
        } catch (savedErr: any) {
          console.warn(`Could not fetch saved tracks: ${savedErr.message}`);
        }

        for (const track of savedTracks) {
          await storage.addSongToPlaylist(likedPlaylistId, {
            title: track.title,
            artist: track.artist,
            album: track.album,
            duration: track.duration,
            artworkUrl: track.artworkUrl,
            externalId: track.sourceId || track.id,
            source: "spotify",
          });
          totalSongs++;
        }

        if (savedTracks.length > 0) {
          const fullLikedPlaylist = await storage.getPlaylistById(likedPlaylistId);
          importedPlaylists.push(fullLikedPlaylist);
        }
      } catch (likedErr: any) {
        console.warn(`Skipping liked songs: ${likedErr.message}`);
      }

      console.log(`Sync complete: ${importedPlaylists.length} playlists, ${totalSongs} songs`);
      res.json({
        message: "Sync complete",
        playlistCount: importedPlaylists.length,
        songCount: totalSongs,
        playlists: importedPlaylists,
      });
    } catch (error: any) {
      console.error("Spotify sync error:", error);
      res.status(500).json({ message: error.message || "Sync failed" });
    }
  });

  // Spotify OAuth callback - serves HTML that sends the auth code back to the opener window
  app.get("/api/spotify/callback", (req, res) => {
    const { code, error, state } = req.query;
    res.setHeader("Content-Type", "text/html");
    res.send(`<!DOCTYPE html>
<html><head><title>Spotify Authorization</title></head>
<body style="background:#0A0A0A;color:#fff;font-family:system-ui;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">
<div style="text-align:center">
${error 
  ? `<p>Authorization failed: ${error}</p><script>setTimeout(()=>window.close(),2000)</script>` 
  : `<p>Connecting to Spotify...</p>
<script>
if(window.opener){window.opener.postMessage({type:'spotify-callback',code:'${code}',state:'${state || ''}'},'*');setTimeout(()=>window.close(),1000)}
else{window.location.href='/?spotify_code=${code}';}
</script>`}
</div></body></html>`);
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

  app.post("/api/artwork/lookup", async (req, res) => {
    try {
      const { songs } = req.body;
      if (!songs || !Array.isArray(songs)) {
        return res.status(400).json({ message: "Missing songs array" });
      }

      const token = await getClientCredentialsToken();
      if (!token) {
        return res.status(503).json({ message: "Spotify not configured" });
      }

      const artwork = await lookupArtwork(token, songs);
      res.json({ artwork });
    } catch (error: any) {
      console.error("Artwork lookup error:", error);
      res.status(500).json({ message: error.message || "Artwork lookup failed" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
