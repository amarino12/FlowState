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

  app.delete("/api/shuffle-history", async (req, res) => {
    try {
      const userId = authenticateToken(req, res);
      if (!userId) return;
      await storage.clearShuffleHistory(userId);
      res.json({ message: "Shuffle history cleared" });
    } catch (error) {
      console.error("Clear shuffle history error:", error);
      res.status(500).json({ message: "Failed to clear shuffle history" });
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

    const html = getAppleMusicAuthPageHtml(token);
    res.setHeader("Content-Type", "text/html");
    res.send(html);
  });

  app.get("/api/apple-music/player", (req, res) => {
    const html = getMusicKitPlayerHtml();
    res.setHeader("Content-Type", "text/html");
    res.send(html);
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

function getAppleMusicAuthPageHtml(developerToken: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>FlowState - Connect Apple Music</title>
  <script src="https://js-cdn.music.apple.com/musickit/v3/musickit.js" crossorigin></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      background: #0A0A0A; color: #FFFFFF;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      display: flex; align-items: center; justify-content: center;
      min-height: 100vh; padding: 20px;
    }
    .container { text-align: center; max-width: 400px; width: 100%; }
    .logo {
      width: 80px; height: 80px;
      background: linear-gradient(135deg, #9333EA, #A855F7, #C084FC);
      border-radius: 20px; margin: 0 auto 24px;
      display: flex; align-items: center; justify-content: center; font-size: 36px;
    }
    h1 { font-size: 24px; font-weight: 700; margin-bottom: 8px; }
    .subtitle { color: #9CA3AF; font-size: 15px; margin-bottom: 32px; line-height: 1.5; }
    .status { color: #A855F7; font-size: 14px; margin-bottom: 24px; min-height: 20px; }
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      padding: 14px 32px; border-radius: 12px; border: none;
      font-size: 16px; font-weight: 600; cursor: pointer; transition: all 0.2s; width: 100%;
    }
    .btn-primary { background: linear-gradient(135deg, #9333EA, #A855F7); color: white; }
    .btn-primary:hover { opacity: 0.9; transform: scale(1.02); }
    .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
    .spinner {
      width: 20px; height: 20px;
      border: 2px solid rgba(255,255,255,0.3); border-top-color: white;
      border-radius: 50%; animation: spin 0.8s linear infinite; display: none;
    }
    .loading .spinner { display: inline-block; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .success-icon {
      width: 64px; height: 64px; background: #22C55E; border-radius: 50%;
      margin: 0 auto 16px; display: flex; align-items: center; justify-content: center; font-size: 32px;
    }
    .error-box {
      background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3);
      border-radius: 12px; padding: 16px; margin-top: 16px;
      color: #FCA5A5; font-size: 14px; line-height: 1.5; display: none;
    }
    .hidden { display: none; }
  </style>
</head>
<body>
  <div class="container">
    <div id="connect-view">
      <div class="logo">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M9 18V5l12-2v13"/>
          <circle cx="6" cy="18" r="3"/>
          <circle cx="18" cy="16" r="3"/>
        </svg>
      </div>
      <h1>Connect Apple Music</h1>
      <p class="subtitle">Sign in with your Apple ID to import your playlists and songs into FlowState.</p>
      <p class="status" id="status-text">Initializing...</p>
      <button class="btn btn-primary" id="auth-btn" disabled onclick="handleAuth()">
        <span class="spinner" id="spinner"></span>
        <span id="btn-text">Connect Apple Music</span>
      </button>
      <div class="error-box" id="error-box"></div>
    </div>
    <div id="success-view" class="hidden">
      <div class="success-icon">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="20 6 9 17 4 12"/>
        </svg>
      </div>
      <h1>Connected!</h1>
      <p class="subtitle">Your Apple Music account has been linked to FlowState. You can close this window now.</p>
    </div>
  </div>
  <script>
    const DEVELOPER_TOKEN = '${developerToken}';
    let musicInstance = null;
    async function init() {
      const statusEl = document.getElementById('status-text');
      const authBtn = document.getElementById('auth-btn');
      const errorBox = document.getElementById('error-box');
      try {
        statusEl.textContent = 'Loading Apple Music...';
        await waitForMusicKit();
        statusEl.textContent = 'Configuring...';
        await MusicKit.configure({ developerToken: DEVELOPER_TOKEN, app: { name: 'FlowState', build: '1.0.0' } });
        musicInstance = MusicKit.getInstance();
        statusEl.textContent = 'Ready to connect';
        authBtn.disabled = false;
      } catch (err) {
        statusEl.textContent = 'Setup failed';
        errorBox.textContent = err.message || 'Failed to initialize MusicKit.';
        errorBox.style.display = 'block';
      }
    }
    function waitForMusicKit() {
      return new Promise((resolve, reject) => {
        if (typeof MusicKit !== 'undefined' && typeof MusicKit.configure === 'function') { resolve(); return; }
        const onLoaded = () => { document.removeEventListener('musickitloaded', onLoaded); clearTimeout(timeout); resolve(); };
        document.addEventListener('musickitloaded', onLoaded);
        const timeout = setTimeout(() => {
          document.removeEventListener('musickitloaded', onLoaded);
          if (typeof MusicKit !== 'undefined' && typeof MusicKit.configure === 'function') { resolve(); }
          else { reject(new Error('MusicKit JS failed to load.')); }
        }, 20000);
      });
    }
    async function handleAuth() {
      const statusEl = document.getElementById('status-text');
      const authBtn = document.getElementById('auth-btn');
      const spinner = document.getElementById('spinner');
      const btnText = document.getElementById('btn-text');
      const errorBox = document.getElementById('error-box');
      authBtn.disabled = true;
      authBtn.classList.add('loading');
      spinner.style.display = 'inline-block';
      btnText.textContent = 'Authorizing...';
      statusEl.textContent = 'Waiting for Apple sign-in...';
      errorBox.style.display = 'none';
      try {
        const userToken = await musicInstance.authorize();
        if (window.opener) {
          window.opener.postMessage({ type: 'apple-music-callback', userToken: userToken }, '*');
        }
        document.getElementById('connect-view').classList.add('hidden');
        document.getElementById('success-view').classList.remove('hidden');
        setTimeout(() => window.close(), 2000);
      } catch (err) {
        statusEl.textContent = 'Authorization failed';
        btnText.textContent = 'Try Again';
        spinner.style.display = 'none';
        authBtn.classList.remove('loading');
        authBtn.disabled = false;
        errorBox.textContent = err.message || 'Authorization was cancelled or failed.';
        errorBox.style.display = 'block';
      }
    }
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); }
    else { init(); }
  </script>
</body>
</html>`;
}

function getMusicKitPlayerHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>FlowState Player</title>
  <script src="https://js-cdn.music.apple.com/musickit/v3/musickit.js" crossorigin></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      background: #0A0A0A; color: #FFFFFF;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      display: flex; align-items: center; justify-content: center;
      min-height: 100vh; padding: 20px;
    }
    .container { text-align: center; max-width: 400px; width: 100%; }
    .logo {
      width: 60px; height: 60px;
      background: linear-gradient(135deg, #9333EA, #A855F7);
      border-radius: 16px; margin: 0 auto 16px;
      display: flex; align-items: center; justify-content: center;
    }
    h1 { font-size: 20px; font-weight: 700; margin-bottom: 8px; }
    .status { color: #A855F7; font-size: 14px; min-height: 20px; margin-bottom: 8px; }
    .info { color: #6B7280; font-size: 12px; }
    .now-playing { margin-top: 24px; padding: 16px; background: #1A1A1A; border-radius: 12px; display: none; }
    .now-playing.active { display: block; }
    .song-title { font-size: 16px; font-weight: 600; margin-bottom: 4px; }
    .song-artist { font-size: 14px; color: #9CA3AF; }
  </style>
</head>
<body>
  <div class="container">
    <div class="logo">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M9 18V5l12-2v13"/>
        <circle cx="6" cy="18" r="3"/>
        <circle cx="18" cy="16" r="3"/>
      </svg>
    </div>
    <h1>FlowState Player</h1>
    <p class="status" id="status">Initializing...</p>
    <p class="info">Keep this window open for music playback</p>
    <div class="now-playing" id="now-playing">
      <p class="song-title" id="song-title"></p>
      <p class="song-artist" id="song-artist"></p>
    </div>
  </div>
  <script>
    var music = null;
    var progressInterval = null;
    var opener = window.opener;
    function send(type, data) {
      if (!opener) return;
      try { opener.postMessage(Object.assign({ source: 'musickit-player', type: type }, data || {}), '*'); } catch(e) {}
    }
    function startProgress() {
      stopProgress();
      progressInterval = setInterval(function() {
        if (!music) return;
        try {
          var isPlaying = music.playbackState === MusicKit.PlaybackStates.playing;
          send('playbackState', {
            isPlaying: isPlaying,
            currentTime: music.currentPlaybackTime || 0,
            duration: music.currentPlaybackDuration || 0,
            currentTrackIndex: music.queue ? music.queue.position : 0
          });
        } catch(e) {}
      }, 500);
    }
    function stopProgress() { if (progressInterval) { clearInterval(progressInterval); progressInterval = null; } }
    function updateNowPlaying() {
      if (!music || !music.nowPlayingItem) return;
      var item = music.nowPlayingItem;
      document.getElementById('song-title').textContent = item.title || 'Unknown';
      document.getElementById('song-artist').textContent = item.artistName || item.attributes?.artistName || '';
      document.getElementById('now-playing').classList.add('active');
    }
    function waitForMusicKit() {
      return new Promise(function(resolve, reject) {
        if (typeof MusicKit !== 'undefined' && typeof MusicKit.configure === 'function') { resolve(); return; }
        var onLoaded = function() { document.removeEventListener('musickitloaded', onLoaded); clearTimeout(timeout); resolve(); };
        document.addEventListener('musickitloaded', onLoaded);
        var timeout = setTimeout(function() {
          document.removeEventListener('musickitloaded', onLoaded);
          if (typeof MusicKit !== 'undefined' && typeof MusicKit.configure === 'function') { resolve(); }
          else { reject(new Error('MusicKit JS failed to load')); }
        }, 20000);
      });
    }
    async function doConfigure(devToken, userToken) {
      var statusEl = document.getElementById('status');
      try {
        statusEl.textContent = 'Loading MusicKit...';
        await waitForMusicKit();
        statusEl.textContent = 'Configuring...';
        await MusicKit.configure({ developerToken: devToken, app: { name: 'FlowState', build: '1.0.0' } });
        music = MusicKit.getInstance();
        if (userToken) { music.musicUserToken = userToken; }
        music.addEventListener('playbackStateDidChange', function() {
          var isPlaying = music.playbackState === MusicKit.PlaybackStates.playing;
          send('playbackState', {
            isPlaying: isPlaying, currentTime: music.currentPlaybackTime || 0,
            duration: music.currentPlaybackDuration || 0,
            currentTrackIndex: music.queue ? music.queue.position : 0
          });
          if (isPlaying) { startProgress(); } else { stopProgress(); }
          updateNowPlaying();
        });
        music.addEventListener('nowPlayingItemDidChange', function() {
          var idx = music.queue ? music.queue.position : 0;
          send('trackChange', { currentTrackIndex: idx });
          updateNowPlaying();
        });
        music.addEventListener('queueItemsDidChange', function() {
          send('log', { message: 'Queue changed, items: ' + (music.queue ? music.queue.length : 0) });
        });
        statusEl.textContent = 'Ready - Waiting for songs';
        send('configured', { success: true });
      } catch(e) {
        statusEl.textContent = 'Setup failed: ' + e.message;
        send('configured', { success: false, error: e.message });
      }
    }
    window.addEventListener('message', async function(event) {
      var msg = event.data;
      if (!msg || msg.source !== 'musickit-host') return;
      var statusEl = document.getElementById('status');
      try {
        switch(msg.action) {
          case 'configure': await doConfigure(msg.developerToken, msg.musicUserToken); break;
          case 'setUserToken': if (music) { music.musicUserToken = msg.musicUserToken; send('userTokenSet', { success: true }); } break;
          case 'setQueueAndPlay':
            if (!music) { send('error', { message: 'Not configured' }); break; }
            statusEl.textContent = 'Loading songs...';
            try {
              var queueOpts = {};
              if (msg.songIds.length === 1) { queueOpts.song = msg.songIds[0]; }
              else { queueOpts.songs = msg.songIds; if (typeof msg.startIndex === 'number') { queueOpts.startWith = msg.startIndex; } }
              await music.setQueue(queueOpts);
              await music.play();
              startProgress();
              statusEl.textContent = 'Playing';
              send('playing', { success: true });
            } catch(e) {
              send('log', { message: 'Queue error: ' + e.message });
              try {
                var singleId = msg.songIds[msg.startIndex || 0] || msg.songIds[0];
                await music.setQueue({ song: singleId });
                await music.play();
                startProgress();
                statusEl.textContent = 'Playing';
                send('playing', { success: true });
              } catch(e2) {
                statusEl.textContent = 'Playback failed';
                send('error', { message: 'Play failed: ' + e2.message });
              }
            }
            break;
          case 'play': if (music) { await music.play(); statusEl.textContent = 'Playing'; } break;
          case 'pause': if (music) { await music.pause(); statusEl.textContent = 'Paused'; } break;
          case 'stop': if (music) { await music.stop(); stopProgress(); statusEl.textContent = 'Stopped'; } break;
          case 'skipNext': if (music) { await music.skipToNextItem(); } break;
          case 'skipPrevious': if (music) { await music.skipToPreviousItem(); } break;
          case 'seekTo': if (music) { await music.seekToTime(msg.time); } break;
          case 'ping': send('pong', {}); break;
        }
      } catch(e) { send('error', { message: e.message || String(e) }); }
    });
    send('ready', {});
    document.getElementById('status').textContent = 'Waiting for configuration...';
  </script>
</body>
</html>`;
}
