var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server/index.ts
import express from "express";

// server/routes.ts
import { createServer } from "node:http";
import { hash, compare } from "bcrypt";
import jwt2 from "jsonwebtoken";

// shared/schema.ts
var schema_exports = {};
__export(schema_exports, {
  insertUserSchema: () => insertUserSchema,
  playlistSongs: () => playlistSongs,
  playlists: () => playlists,
  shuffleHistory: () => shuffleHistory,
  songs: () => songs,
  users: () => users
});
import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
var users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  password: text("password"),
  displayName: text("display_name").notNull(),
  avatarUrl: text("avatar_url"),
  provider: text("provider").notNull().default("email"),
  appleUserId: text("apple_user_id"),
  googleUserId: text("google_user_id"),
  createdAt: timestamp("created_at").defaultNow()
});
var playlists = pgTable("playlists", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  name: text("name").notNull(),
  description: text("description"),
  artworkUrl: text("artwork_url"),
  source: text("source").default("local"),
  externalId: text("external_id"),
  createdAt: timestamp("created_at").defaultNow(),
  lastShuffled: timestamp("last_shuffled")
});
var songs = pgTable("songs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  artist: text("artist").notNull(),
  album: text("album").notNull(),
  duration: integer("duration").notNull(),
  artworkUrl: text("artwork_url"),
  externalId: text("external_id"),
  source: text("source").default("local")
});
var playlistSongs = pgTable("playlist_songs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  playlistId: varchar("playlist_id").notNull().references(() => playlists.id, { onDelete: "cascade" }),
  songId: varchar("song_id").notNull().references(() => songs.id),
  addedAt: timestamp("added_at").defaultNow()
});
var shuffleHistory = pgTable("shuffle_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  playlistId: varchar("playlist_id"),
  playlistName: text("playlist_name").notNull(),
  songCount: integer("song_count").notNull(),
  isFavorite: integer("is_favorite").default(0),
  timestamp: timestamp("timestamp").defaultNow()
});
var insertUserSchema = createInsertSchema(users).pick({
  email: true,
  password: true,
  displayName: true,
  provider: true,
  appleUserId: true,
  googleUserId: true
});

// server/storage.ts
import { eq, and } from "drizzle-orm";

// server/db.ts
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
var pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL
});
var db = drizzle(pool, { schema: schema_exports });

// server/storage.ts
var DatabaseStorage = class {
  async getUser(id) {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }
  async getUserByEmail(email) {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }
  async getUserByAppleId(appleUserId) {
    const [user] = await db.select().from(users).where(eq(users.appleUserId, appleUserId));
    return user;
  }
  async getUserByGoogleId(googleUserId) {
    const [user] = await db.select().from(users).where(eq(users.googleUserId, googleUserId));
    return user;
  }
  async createUser(insertUser) {
    const [user] = await db.insert(users).values({
      email: insertUser.email,
      password: insertUser.password || null,
      displayName: insertUser.displayName,
      provider: insertUser.provider || "email",
      appleUserId: insertUser.appleUserId || null,
      googleUserId: insertUser.googleUserId || null
    }).returning();
    return user;
  }
  async updateUser(id, data) {
    const updateData = {};
    if (data.displayName !== void 0) updateData.displayName = data.displayName;
    if (data.avatarUrl !== void 0) updateData.avatarUrl = data.avatarUrl;
    if (Object.keys(updateData).length === 0) return this.getUser(id);
    const [user] = await db.update(users).set(updateData).where(eq(users.id, id)).returning();
    return user;
  }
  async getPlaylistsByUser(userId) {
    const userPlaylists = await db.select().from(playlists).where(eq(playlists.userId, userId));
    const result = [];
    for (const pl of userPlaylists) {
      const plSongs = await this.getSongsByPlaylist(pl.id);
      result.push({
        id: pl.id,
        name: pl.name,
        description: pl.description,
        artworkUrl: pl.artworkUrl,
        createdAt: pl.createdAt,
        lastShuffled: pl.lastShuffled,
        songs: plSongs
      });
    }
    return result;
  }
  async getPlaylistById(playlistId) {
    const [pl] = await db.select().from(playlists).where(eq(playlists.id, playlistId));
    if (!pl) return void 0;
    const plSongs = await this.getSongsByPlaylist(pl.id);
    return {
      id: pl.id,
      name: pl.name,
      description: pl.description,
      artworkUrl: pl.artworkUrl,
      createdAt: pl.createdAt,
      lastShuffled: pl.lastShuffled,
      songs: plSongs
    };
  }
  async createPlaylist(userId, name, description, artworkUrl, source, externalId) {
    const [pl] = await db.insert(playlists).values({
      userId,
      name,
      description: description || null,
      artworkUrl: artworkUrl || null,
      source: source || "local",
      externalId: externalId || null
    }).returning();
    return {
      id: pl.id,
      name: pl.name,
      description: pl.description,
      artworkUrl: pl.artworkUrl,
      source: pl.source,
      externalId: pl.externalId,
      createdAt: pl.createdAt,
      lastShuffled: pl.lastShuffled,
      songs: []
    };
  }
  async findPlaylistByExternalId(userId, externalId, source) {
    const [pl] = await db.select().from(playlists).where(
      and(eq(playlists.userId, userId), eq(playlists.externalId, externalId), eq(playlists.source, source))
    );
    return pl || null;
  }
  async deletePlaylist(playlistId, userId) {
    await db.delete(playlists).where(and(eq(playlists.id, playlistId), eq(playlists.userId, userId)));
  }
  async updatePlaylistLastShuffled(playlistId) {
    await db.update(playlists).set({ lastShuffled: /* @__PURE__ */ new Date() }).where(eq(playlists.id, playlistId));
  }
  async getSongsByPlaylist(playlistId) {
    const rows = await db.select({
      id: songs.id,
      title: songs.title,
      artist: songs.artist,
      album: songs.album,
      duration: songs.duration,
      artworkUrl: songs.artworkUrl,
      source: songs.source,
      sourceId: songs.externalId
    }).from(playlistSongs).innerJoin(songs, eq(playlistSongs.songId, songs.id)).where(eq(playlistSongs.playlistId, playlistId));
    return rows;
  }
  async getOrCreateSong(song) {
    if (song.externalId && song.source) {
      const [existing] = await db.select().from(songs).where(
        and(eq(songs.externalId, song.externalId), eq(songs.source, song.source))
      );
      if (existing) return existing;
    }
    const [created] = await db.insert(songs).values({
      title: song.title,
      artist: song.artist,
      album: song.album,
      duration: song.duration,
      artworkUrl: song.artworkUrl || null,
      externalId: song.externalId || null,
      source: song.source || "local"
    }).returning();
    return created;
  }
  async addSongToPlaylist(playlistId, songData) {
    const song = await this.getOrCreateSong(songData);
    const [existing] = await db.select().from(playlistSongs).where(
      and(eq(playlistSongs.playlistId, playlistId), eq(playlistSongs.songId, song.id))
    );
    if (existing) return song;
    await db.insert(playlistSongs).values({
      playlistId,
      songId: song.id
    });
    return song;
  }
  async removeSongFromPlaylist(playlistId, songId) {
    await db.delete(playlistSongs).where(
      and(eq(playlistSongs.playlistId, playlistId), eq(playlistSongs.songId, songId))
    );
  }
  async getShuffleHistory(userId, limit = 10) {
    const rows = await db.select().from(shuffleHistory).where(eq(shuffleHistory.userId, userId)).orderBy(shuffleHistory.timestamp).limit(limit);
    return rows.reverse();
  }
  async addShuffleHistory(userId, playlistId, playlistName, songCount) {
    const [row] = await db.insert(shuffleHistory).values({
      userId,
      playlistId,
      playlistName,
      songCount
    }).returning();
    return row;
  }
  async toggleShuffleFavorite(id, userId) {
    const [row] = await db.select().from(shuffleHistory).where(
      and(eq(shuffleHistory.id, id), eq(shuffleHistory.userId, userId))
    );
    if (!row) return null;
    const newVal = row.isFavorite ? 0 : 1;
    const [updated] = await db.update(shuffleHistory).set({ isFavorite: newVal }).where(and(eq(shuffleHistory.id, id), eq(shuffleHistory.userId, userId))).returning();
    return updated;
  }
  async getFavoriteShuffles(userId) {
    const rows = await db.select().from(shuffleHistory).where(and(eq(shuffleHistory.userId, userId), eq(shuffleHistory.isFavorite, 1))).orderBy(shuffleHistory.timestamp);
    return rows.reverse();
  }
};
var storage = new DatabaseStorage();

// server/apple-music.ts
import jwt from "jsonwebtoken";
function formatPrivateKey(raw) {
  let key = raw.replace(/\\n/g, "\n");
  if (key.includes("-----BEGIN PRIVATE KEY-----")) {
    return key;
  }
  key = key.replace(/-----BEGIN PRIVATE KEY-----/g, "").replace(/-----END PRIVATE KEY-----/g, "").replace(/\s+/g, "");
  const lines = [];
  for (let i = 0; i < key.length; i += 64) {
    lines.push(key.substring(i, i + 64));
  }
  return `-----BEGIN PRIVATE KEY-----
${lines.join("\n")}
-----END PRIVATE KEY-----`;
}
function getConfig() {
  const teamId = process.env.APPLE_MUSIC_TEAM_ID;
  const keyId = process.env.APPLE_MUSIC_KEY_ID;
  const rawKey = process.env.APPLE_MUSIC_PRIVATE_KEY;
  if (!teamId || !keyId || !rawKey) {
    return null;
  }
  return { teamId, keyId, privateKey: formatPrivateKey(rawKey) };
}
function isAppleMusicConfigured() {
  return getConfig() !== null;
}
function generateDeveloperToken() {
  const config = getConfig();
  if (!config) return null;
  const now = Math.floor(Date.now() / 1e3);
  const token = jwt.sign(
    {
      iss: config.teamId,
      iat: now,
      exp: now + 15777e3
    },
    config.privateKey,
    {
      algorithm: "ES256",
      header: {
        alg: "ES256",
        kid: config.keyId
      }
    }
  );
  return token;
}
function getArtworkUrl(artwork, size = 300) {
  if (!artwork?.url) return void 0;
  return artwork.url.replace("{w}", String(size)).replace("{h}", String(size));
}
var API_BASE = "https://api.music.apple.com";
async function fetchAllPages(initialUrl, headers, extractData) {
  const allItems = [];
  let url = initialUrl;
  while (url) {
    const fullUrl = url.startsWith("http") ? url : `${API_BASE}${url}`;
    const response = await fetch(fullUrl, { headers });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Apple Music API error: ${response.status} - ${errorText}`);
    }
    const json = await response.json();
    const items = extractData(json);
    allItems.push(...items);
    url = json.next || null;
  }
  return allItems;
}
async function fetchUserPlaylists(developerToken, musicUserToken) {
  const headers = {
    Authorization: `Bearer ${developerToken}`,
    "Music-User-Token": musicUserToken
  };
  const playlists2 = await fetchAllPages(
    `${API_BASE}/v1/me/library/playlists?limit=100`,
    headers,
    (json) => json.data || []
  );
  return playlists2.map((p) => ({
    id: `am_${p.id}`,
    name: p.attributes.name,
    description: p.attributes.description?.standard || "",
    artworkUrl: getArtworkUrl(p.attributes.artwork),
    songCount: 0,
    source: "apple_music",
    sourceId: p.id
  }));
}
async function fetchPlaylistTracks(developerToken, musicUserToken, playlistId) {
  const headers = {
    Authorization: `Bearer ${developerToken}`,
    "Music-User-Token": musicUserToken
  };
  const tracks = await fetchAllPages(
    `${API_BASE}/v1/me/library/playlists/${playlistId}/tracks?limit=100`,
    headers,
    (json) => json.data || []
  );
  return tracks.map((t) => ({
    id: `am_${t.id}`,
    title: t.attributes.name,
    artist: t.attributes.artistName,
    album: t.attributes.albumName,
    duration: Math.floor(t.attributes.durationInMillis / 1e3),
    artworkUrl: getArtworkUrl(t.attributes.artwork),
    source: "apple_music",
    sourceId: t.id
  }));
}
async function fetchUserLibrarySongs(developerToken, musicUserToken, limit = 100, offset = 0) {
  const headers = {
    Authorization: `Bearer ${developerToken}`,
    "Music-User-Token": musicUserToken
  };
  const tracks = await fetchAllPages(
    `${API_BASE}/v1/me/library/songs?limit=${Math.min(limit, 100)}&offset=${offset}`,
    headers,
    (json) => json.data || []
  );
  return tracks.map((t) => ({
    id: `am_${t.id}`,
    title: t.attributes.name,
    artist: t.attributes.artistName,
    album: t.attributes.albumName,
    duration: Math.floor(t.attributes.durationInMillis / 1e3),
    artworkUrl: getArtworkUrl(t.attributes.artwork),
    source: "apple_music",
    sourceId: t.id
  }));
}
async function searchCatalog(developerToken, term, storefront = "us", limit = 25) {
  const encoded = encodeURIComponent(term);
  const response = await fetch(
    `${API_BASE}/v1/catalog/${storefront}/search?term=${encoded}&types=songs&limit=${limit}`,
    {
      headers: {
        Authorization: `Bearer ${developerToken}`
      }
    }
  );
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Apple Music API error: ${response.status} - ${errorText}`);
  }
  const data = await response.json();
  const songs2 = data.results?.songs?.data || [];
  return songs2.map((t) => ({
    id: `am_catalog_${t.id}`,
    title: t.attributes.name,
    artist: t.attributes.artistName,
    album: t.attributes.albumName,
    duration: Math.floor(t.attributes.durationInMillis / 1e3),
    artworkUrl: getArtworkUrl(t.attributes.artwork),
    source: "apple_music_catalog",
    sourceId: t.id
  }));
}

// server/spotify.ts
function getConfig2() {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return null;
  }
  return { clientId, clientSecret };
}
function isSpotifyConfigured() {
  return getConfig2() !== null;
}
function getSpotifyClientId() {
  const config = getConfig2();
  return config?.clientId || null;
}
function getSpotifyAuthUrl(redirectUri, state) {
  const config = getConfig2();
  if (!config) return null;
  const scopes = [
    "user-read-private",
    "user-read-email",
    "playlist-read-private",
    "playlist-read-collaborative",
    "user-library-read"
  ].join(" ");
  const params = new URLSearchParams({
    response_type: "code",
    client_id: config.clientId,
    scope: scopes,
    redirect_uri: redirectUri,
    state
  });
  return `https://accounts.spotify.com/authorize?${params.toString()}`;
}
async function exchangeCodeForToken(code, redirectUri) {
  const config = getConfig2();
  if (!config) return null;
  const credentials = Buffer.from(
    `${config.clientId}:${config.clientSecret}`
  ).toString("base64");
  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri
    })
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Spotify token error: ${response.status} - ${errorText}`);
  }
  return response.json();
}
async function refreshAccessToken(refreshToken) {
  const config = getConfig2();
  if (!config) return null;
  const credentials = Buffer.from(
    `${config.clientId}:${config.clientSecret}`
  ).toString("base64");
  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken
    })
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Spotify refresh error: ${response.status} - ${errorText}`);
  }
  return response.json();
}
var cachedClientToken = null;
async function getClientCredentialsToken() {
  const config = getConfig2();
  if (!config) return null;
  if (cachedClientToken && Date.now() < cachedClientToken.expiresAt - 6e4) {
    return cachedClientToken.token;
  }
  const credentials = Buffer.from(
    `${config.clientId}:${config.clientSecret}`
  ).toString("base64");
  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({ grant_type: "client_credentials" })
  });
  if (!response.ok) return null;
  const data = await response.json();
  cachedClientToken = {
    token: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1e3
  };
  return data.access_token;
}
async function lookupArtwork(accessToken, songs2) {
  const results = {};
  const lookups = songs2.slice(0, 20).map(async (song) => {
    const key = `${song.title}|||${song.artist}`;
    try {
      const q = encodeURIComponent(`track:${song.title} artist:${song.artist}`);
      const res = await fetch(
        `https://api.spotify.com/v1/search?q=${q}&type=track&limit=1`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!res.ok) return;
      const data = await res.json();
      const track = data.tracks?.items?.[0];
      if (track?.album?.images?.length > 0) {
        const img = track.album.images.find((i) => i.width === 300) || track.album.images[0];
        results[key] = img.url;
      }
    } catch {
    }
  });
  await Promise.all(lookups);
  return results;
}
function getAlbumArt(images) {
  if (!images || images.length === 0) return void 0;
  const medium = images.find((img) => img.width === 300);
  return medium?.url || images[0]?.url;
}
async function fetchUserPlaylists2(accessToken, limit = 50, offset = 0) {
  const response = await fetch(
    `https://api.spotify.com/v1/me/playlists?limit=${limit}&offset=${offset}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` }
    }
  );
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Spotify API error: ${response.status} - ${errorText}`);
  }
  const data = await response.json();
  const items = data.items || [];
  return items.filter((p) => p && p.id && p.name).map((p) => ({
    id: `sp_${p.id}`,
    name: p.name,
    description: p.description || "",
    artworkUrl: p.images && p.images.length > 0 ? getAlbumArt(p.images) : void 0,
    songCount: p.tracks?.total || 0,
    source: "spotify",
    sourceId: p.id
  }));
}
function mapTrackItems(items) {
  return items.filter((item) => item.track && item.track.id && !item.is_local).map((item) => {
    const t = item.track;
    return {
      id: `sp_${t.id}`,
      title: t.name,
      artist: (t.artists || []).map((a) => a.name).join(", "),
      album: t.album?.name || "Unknown Album",
      duration: Math.floor((t.duration_ms || 0) / 1e3),
      artworkUrl: t.album?.images ? getAlbumArt(t.album.images) : void 0,
      source: "spotify",
      sourceId: t.id
    };
  });
}
async function fetchPlaylistTracks2(accessToken, playlistId, limit = 100, offset = 0) {
  const tracksRes = await fetch(
    `https://api.spotify.com/v1/playlists/${playlistId}/tracks?limit=${limit}&offset=${offset}&market=from_token`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (tracksRes.ok) {
    const data = await tracksRes.json();
    return mapTrackItems(data.items || []);
  }
  console.log(`Playlist tracks endpoint returned ${tracksRes.status}, trying full playlist endpoint...`);
  const fullRes = await fetch(
    `https://api.spotify.com/v1/playlists/${playlistId}?market=from_token`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (fullRes.ok) {
    const data = await fullRes.json();
    const items = data.tracks?.items || [];
    return mapTrackItems(items);
  }
  const errorText = await fullRes.text();
  throw new Error(`Spotify API error: ${fullRes.status} - ${errorText}`);
}
async function fetchUserSavedTracks(accessToken, limit = 50, offset = 0) {
  const response = await fetch(
    `https://api.spotify.com/v1/me/tracks?limit=${limit}&offset=${offset}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` }
    }
  );
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Spotify API error: ${response.status} - ${errorText}`);
  }
  const data = await response.json();
  const items = data.items || [];
  return items.map((item) => {
    const t = item.track;
    return {
      id: `sp_${t.id}`,
      title: t.name,
      artist: t.artists.map((a) => a.name).join(", "),
      album: t.album.name,
      duration: Math.floor(t.duration_ms / 1e3),
      artworkUrl: getAlbumArt(t.album.images),
      source: "spotify",
      sourceId: t.id
    };
  });
}
async function searchTracks(accessToken, query, limit = 25) {
  const encoded = encodeURIComponent(query);
  const response = await fetch(
    `https://api.spotify.com/v1/search?q=${encoded}&type=track&limit=${limit}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` }
    }
  );
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Spotify API error: ${response.status} - ${errorText}`);
  }
  const data = await response.json();
  const tracks = data.tracks?.items || [];
  return tracks.map((t) => ({
    id: `sp_search_${t.id}`,
    title: t.name,
    artist: t.artists.map((a) => a.name).join(", "),
    album: t.album.name,
    duration: Math.floor(t.duration_ms / 1e3),
    artworkUrl: getAlbumArt(t.album.images),
    source: "spotify_catalog",
    sourceId: t.id
  }));
}

// server/routes.ts
var JWT_SECRET = process.env.SESSION_SECRET || "flowstate-secret-key";
async function registerRoutes(app2) {
  app2.post("/api/auth/register", async (req, res) => {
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
        provider: "email"
      });
      const token = jwt2.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });
      res.json({
        user: {
          id: user.id,
          email: user.email,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
          provider: user.provider
        },
        token
      });
    } catch (error) {
      console.error("Registration error:", error);
      res.status(500).json({ message: "Registration failed" });
    }
  });
  app2.post("/api/auth/login", async (req, res) => {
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
      const token = jwt2.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });
      res.json({
        user: {
          id: user.id,
          email: user.email,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
          provider: user.provider
        },
        token
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ message: "Login failed" });
    }
  });
  app2.post("/api/auth/apple", async (req, res) => {
    try {
      const { identityToken, fullName } = req.body;
      if (!identityToken) {
        return res.status(400).json({ message: "Missing identity token" });
      }
      const decodedToken = jwt2.decode(identityToken);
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
          appleUserId
        });
      }
      const token = jwt2.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });
      res.json({
        user: {
          id: user.id,
          email: user.email,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
          provider: user.provider
        },
        token
      });
    } catch (error) {
      console.error("Apple login error:", error);
      res.status(500).json({ message: "Apple login failed" });
    }
  });
  app2.get("/api/auth/me", async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      const token = authHeader.substring(7);
      const decoded = jwt2.verify(token, JWT_SECRET);
      const user = await storage.getUser(decoded.userId);
      if (!user) {
        return res.status(401).json({ message: "User not found" });
      }
      res.json({
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        provider: user.provider
      });
    } catch (error) {
      res.status(401).json({ message: "Invalid token" });
    }
  });
  app2.put("/api/auth/profile", async (req, res) => {
    try {
      const userId = authenticateToken(req, res);
      if (!userId) return;
      const { displayName, avatarUrl } = req.body;
      if (!displayName && avatarUrl === void 0) {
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
        provider: user.provider
      });
    } catch (error) {
      console.error("Update profile error:", error);
      res.status(500).json({ message: "Failed to update profile" });
    }
  });
  app2.post("/api/auth/logout", (req, res) => {
    res.json({ message: "Logged out successfully" });
  });
  const authenticateToken = (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({ message: "Unauthorized" });
      return null;
    }
    try {
      const token = authHeader.substring(7);
      const decoded = jwt2.verify(token, JWT_SECRET);
      return decoded.userId;
    } catch {
      res.status(401).json({ message: "Invalid token" });
      return null;
    }
  };
  app2.get("/api/playlists", async (req, res) => {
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
  app2.get("/api/playlists/:id", async (req, res) => {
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
  app2.post("/api/playlists", async (req, res) => {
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
  app2.delete("/api/playlists/:id", async (req, res) => {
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
  app2.post("/api/playlists/:id/songs", async (req, res) => {
    try {
      const userId = authenticateToken(req, res);
      if (!userId) return;
      const { title, artist, album, duration, artworkUrl, externalId, source } = req.body;
      if (!title || !artist || !album || duration === void 0) {
        return res.status(400).json({ message: "Missing required song fields" });
      }
      const song = await storage.addSongToPlaylist(req.params.id, {
        title,
        artist,
        album,
        duration,
        artworkUrl,
        externalId,
        source
      });
      res.json({ song });
    } catch (error) {
      console.error("Add song error:", error);
      res.status(500).json({ message: "Failed to add song" });
    }
  });
  app2.delete("/api/playlists/:playlistId/songs/:songId", async (req, res) => {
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
  app2.get("/api/shuffle-history", async (req, res) => {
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
  app2.post("/api/shuffle-history", async (req, res) => {
    try {
      const userId = authenticateToken(req, res);
      if (!userId) return;
      const { playlistId, playlistName, songCount } = req.body;
      if (!playlistName || songCount === void 0) {
        return res.status(400).json({ message: "Missing required fields" });
      }
      const entry = await storage.addShuffleHistory(userId, playlistId || null, playlistName, songCount);
      res.json({ entry });
    } catch (error) {
      console.error("Add shuffle history error:", error);
      res.status(500).json({ message: "Failed to add shuffle history" });
    }
  });
  app2.post("/api/shuffle-history/:id/favorite", async (req, res) => {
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
  app2.get("/api/shuffle-favorites", async (req, res) => {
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
  app2.post("/api/playlists/:id/shuffle", async (req, res) => {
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
  app2.get("/api/apple-music/auth-page", (req, res) => {
    const token = generateDeveloperToken();
    if (!token) {
      return res.status(503).send("Apple Music is not configured.");
    }
    const html = getAppleMusicAuthPageHtml(token);
    res.setHeader("Content-Type", "text/html");
    res.send(html);
  });
  app2.get("/api/apple-music/player", (req, res) => {
    const html = getMusicKitPlayerHtml();
    res.setHeader("Content-Type", "text/html");
    res.send(html);
  });
  app2.get("/api/apple-music/status", (req, res) => {
    res.json({
      configured: isAppleMusicConfigured()
    });
  });
  app2.get("/api/apple-music/developer-token", (req, res) => {
    const token = generateDeveloperToken();
    if (!token) {
      return res.status(503).json({
        message: "Apple Music is not configured. Provide APPLE_MUSIC_TEAM_ID, APPLE_MUSIC_KEY_ID, and APPLE_MUSIC_PRIVATE_KEY."
      });
    }
    res.json({ token });
  });
  app2.post("/api/apple-music/playlists", async (req, res) => {
    try {
      const { musicUserToken } = req.body;
      if (!musicUserToken) {
        return res.status(400).json({ message: "Missing musicUserToken" });
      }
      const developerToken = generateDeveloperToken();
      if (!developerToken) {
        return res.status(503).json({ message: "Apple Music not configured" });
      }
      const playlists2 = await fetchUserPlaylists(developerToken, musicUserToken);
      res.json({ playlists: playlists2 });
    } catch (error) {
      console.error("Apple Music playlists error:", error);
      res.status(500).json({ message: error.message || "Failed to fetch playlists" });
    }
  });
  app2.post("/api/apple-music/playlist-tracks", async (req, res) => {
    try {
      const { musicUserToken, playlistId } = req.body;
      if (!musicUserToken || !playlistId) {
        return res.status(400).json({ message: "Missing musicUserToken or playlistId" });
      }
      const developerToken = generateDeveloperToken();
      if (!developerToken) {
        return res.status(503).json({ message: "Apple Music not configured" });
      }
      const tracks = await fetchPlaylistTracks(developerToken, musicUserToken, playlistId);
      res.json({ tracks });
    } catch (error) {
      console.error("Apple Music tracks error:", error);
      res.status(500).json({ message: error.message || "Failed to fetch tracks" });
    }
  });
  app2.post("/api/apple-music/library-songs", async (req, res) => {
    try {
      const { musicUserToken, limit, offset } = req.body;
      if (!musicUserToken) {
        return res.status(400).json({ message: "Missing musicUserToken" });
      }
      const developerToken = generateDeveloperToken();
      if (!developerToken) {
        return res.status(503).json({ message: "Apple Music not configured" });
      }
      const songs2 = await fetchUserLibrarySongs(
        developerToken,
        musicUserToken,
        limit || 100,
        offset || 0
      );
      res.json({ songs: songs2 });
    } catch (error) {
      console.error("Apple Music library error:", error);
      res.status(500).json({ message: error.message || "Failed to fetch library" });
    }
  });
  app2.post("/api/apple-music/sync", async (req, res) => {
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
      const applePlaylists = await fetchUserPlaylists(developerToken, musicUserToken);
      console.log(`Fetched ${applePlaylists.length} playlists from Apple Music`);
      let totalSongs = 0;
      const importedPlaylists = [];
      const BATCH_SIZE = 5;
      for (let i = 0; i < applePlaylists.length; i += BATCH_SIZE) {
        const batch = applePlaylists.slice(i, i + BATCH_SIZE);
        const batchResults = await Promise.allSettled(
          batch.map(async (ap) => {
            const existing = await storage.findPlaylistByExternalId(userId, ap.sourceId, "apple_music");
            let playlistId;
            if (existing) {
              playlistId = existing.id;
            } else {
              const playlist = await storage.createPlaylist(
                userId,
                ap.name,
                ap.description || void 0,
                ap.artworkUrl || void 0,
                "apple_music",
                ap.sourceId
              );
              playlistId = playlist.id;
            }
            let tracks = [];
            try {
              tracks = await fetchPlaylistTracks(developerToken, musicUserToken, ap.sourceId);
              console.log(`Fetched ${tracks.length} tracks for playlist "${ap.name}"`);
            } catch (trackErr) {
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
                source: "apple_music"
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
        playlists: importedPlaylists
      });
    } catch (error) {
      console.error("Apple Music sync error:", error);
      res.status(500).json({ message: error.message || "Sync failed" });
    }
  });
  app2.get("/api/apple-music/search", async (req, res) => {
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
        term,
        storefront || "us",
        Number(limit) || 25
      );
      res.json({ results });
    } catch (error) {
      console.error("Apple Music search error:", error);
      res.status(500).json({ message: error.message || "Search failed" });
    }
  });
  app2.post("/api/spotify/sync", async (req, res) => {
    try {
      const userId = authenticateToken(req, res);
      if (!userId) return;
      const { accessToken } = req.body;
      if (!accessToken) {
        return res.status(400).json({ message: "Missing accessToken" });
      }
      console.log("Starting Spotify sync for user:", userId);
      const spotifyPlaylists = await fetchUserPlaylists2(accessToken, 50, 0);
      console.log(`Fetched ${spotifyPlaylists.length} playlists from Spotify`);
      let totalSongs = 0;
      let skippedPlaylists = 0;
      const importedPlaylists = [];
      for (const sp of spotifyPlaylists) {
        try {
          const existing = await storage.findPlaylistByExternalId(userId, sp.sourceId, "spotify");
          let playlistId;
          if (existing) {
            playlistId = existing.id;
            skippedPlaylists++;
          } else {
            const playlist = await storage.createPlaylist(
              userId,
              sp.name,
              sp.description || void 0,
              sp.artworkUrl || void 0,
              "spotify",
              sp.sourceId
            );
            playlistId = playlist.id;
          }
          let tracks = [];
          try {
            tracks = await fetchPlaylistTracks2(accessToken, sp.sourceId, 100, 0);
            console.log(`Fetched ${tracks.length} tracks for playlist "${sp.name}"`);
          } catch (trackErr) {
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
              source: "spotify"
            });
            totalSongs++;
          }
          const fullPlaylist = await storage.getPlaylistById(playlistId);
          importedPlaylists.push(fullPlaylist);
        } catch (plErr) {
          console.warn(`Skipping playlist "${sp.name}": ${plErr.message}`);
        }
      }
      try {
        const savedExternalId = "spotify_liked_songs";
        const existingLiked = await storage.findPlaylistByExternalId(userId, savedExternalId, "spotify");
        let likedPlaylistId;
        if (existingLiked) {
          likedPlaylistId = existingLiked.id;
        } else {
          const likedPlaylist = await storage.createPlaylist(
            userId,
            "Liked Songs",
            "Your Spotify liked songs",
            void 0,
            "spotify",
            savedExternalId
          );
          likedPlaylistId = likedPlaylist.id;
        }
        let savedTracks = [];
        try {
          savedTracks = await fetchUserSavedTracks(accessToken, 50, 0);
          console.log(`Fetched ${savedTracks.length} saved/liked tracks from Spotify`);
        } catch (savedErr) {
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
            source: "spotify"
          });
          totalSongs++;
        }
        if (savedTracks.length > 0) {
          const fullLikedPlaylist = await storage.getPlaylistById(likedPlaylistId);
          importedPlaylists.push(fullLikedPlaylist);
        }
      } catch (likedErr) {
        console.warn(`Skipping liked songs: ${likedErr.message}`);
      }
      console.log(`Sync complete: ${importedPlaylists.length} playlists, ${totalSongs} songs`);
      res.json({
        message: "Sync complete",
        playlistCount: importedPlaylists.length,
        songCount: totalSongs,
        playlists: importedPlaylists
      });
    } catch (error) {
      console.error("Spotify sync error:", error);
      res.status(500).json({ message: error.message || "Sync failed" });
    }
  });
  app2.get("/api/spotify/callback", (req, res) => {
    const { code, error, state } = req.query;
    res.setHeader("Content-Type", "text/html");
    res.send(`<!DOCTYPE html>
<html><head><title>Spotify Authorization</title></head>
<body style="background:#0A0A0A;color:#fff;font-family:system-ui;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">
<div style="text-align:center">
${error ? `<p>Authorization failed: ${error}</p><script>setTimeout(()=>window.close(),2000)</script>` : `<p>Connecting to Spotify...</p>
<script>
if(window.opener){window.opener.postMessage({type:'spotify-callback',code:'${code}',state:'${state || ""}'},'*');setTimeout(()=>window.close(),1000)}
else{window.location.href='/?spotify_code=${code}';}
</script>`}
</div></body></html>`);
  });
  app2.get("/api/spotify/status", (req, res) => {
    res.json({
      configured: isSpotifyConfigured(),
      clientId: getSpotifyClientId()
    });
  });
  app2.get("/api/spotify/auth-url", (req, res) => {
    const { redirectUri, state } = req.query;
    if (!redirectUri) {
      return res.status(400).json({ message: "Missing redirectUri" });
    }
    const url = getSpotifyAuthUrl(redirectUri, state || "");
    if (!url) {
      return res.status(503).json({ message: "Spotify is not configured" });
    }
    res.json({ url });
  });
  app2.post("/api/spotify/token", async (req, res) => {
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
    } catch (error) {
      console.error("Spotify token exchange error:", error);
      res.status(500).json({ message: error.message || "Token exchange failed" });
    }
  });
  app2.post("/api/spotify/refresh", async (req, res) => {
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
    } catch (error) {
      console.error("Spotify refresh error:", error);
      res.status(500).json({ message: error.message || "Token refresh failed" });
    }
  });
  app2.post("/api/spotify/playlists", async (req, res) => {
    try {
      const { accessToken, limit, offset } = req.body;
      if (!accessToken) {
        return res.status(400).json({ message: "Missing accessToken" });
      }
      const playlists2 = await fetchUserPlaylists2(accessToken, limit || 50, offset || 0);
      res.json({ playlists: playlists2 });
    } catch (error) {
      console.error("Spotify playlists error:", error);
      res.status(500).json({ message: error.message || "Failed to fetch playlists" });
    }
  });
  app2.post("/api/spotify/playlist-tracks", async (req, res) => {
    try {
      const { accessToken, playlistId, limit, offset } = req.body;
      if (!accessToken || !playlistId) {
        return res.status(400).json({ message: "Missing accessToken or playlistId" });
      }
      const tracks = await fetchPlaylistTracks2(accessToken, playlistId, limit || 100, offset || 0);
      res.json({ tracks });
    } catch (error) {
      console.error("Spotify tracks error:", error);
      res.status(500).json({ message: error.message || "Failed to fetch tracks" });
    }
  });
  app2.post("/api/spotify/saved-tracks", async (req, res) => {
    try {
      const { accessToken, limit, offset } = req.body;
      if (!accessToken) {
        return res.status(400).json({ message: "Missing accessToken" });
      }
      const tracks = await fetchUserSavedTracks(accessToken, limit || 50, offset || 0);
      res.json({ tracks });
    } catch (error) {
      console.error("Spotify saved tracks error:", error);
      res.status(500).json({ message: error.message || "Failed to fetch saved tracks" });
    }
  });
  app2.get("/api/spotify/search", async (req, res) => {
    try {
      const { q, accessToken, limit } = req.query;
      if (!q || !accessToken) {
        return res.status(400).json({ message: "Missing search query or accessToken" });
      }
      const results = await searchTracks(
        accessToken,
        q,
        Number(limit) || 25
      );
      res.json({ results });
    } catch (error) {
      console.error("Spotify search error:", error);
      res.status(500).json({ message: error.message || "Search failed" });
    }
  });
  app2.post("/api/artwork/lookup", async (req, res) => {
    try {
      const { songs: songs2 } = req.body;
      if (!songs2 || !Array.isArray(songs2)) {
        return res.status(400).json({ message: "Missing songs array" });
      }
      const token = await getClientCredentialsToken();
      if (!token) {
        return res.status(503).json({ message: "Spotify not configured" });
      }
      const artwork = await lookupArtwork(token, songs2);
      res.json({ artwork });
    } catch (error) {
      console.error("Artwork lookup error:", error);
      res.status(500).json({ message: error.message || "Artwork lookup failed" });
    }
  });
  const httpServer = createServer(app2);
  return httpServer;
}
function getAppleMusicAuthPageHtml(developerToken) {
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
function getMusicKitPlayerHtml() {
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

// server/index.ts
import * as fs from "fs";
import * as path from "path";
var app = express();
var log = console.log;
function setupCors(app2) {
  app2.use((req, res, next) => {
    const origins = /* @__PURE__ */ new Set();
    if (process.env.REPLIT_DEV_DOMAIN) {
      origins.add(`https://${process.env.REPLIT_DEV_DOMAIN}`);
    }
    if (process.env.REPLIT_DOMAINS) {
      process.env.REPLIT_DOMAINS.split(",").forEach((d) => {
        origins.add(`https://${d.trim()}`);
      });
    }
    const origin = req.header("origin");
    const isLocalhost = origin?.startsWith("http://localhost:") || origin?.startsWith("http://127.0.0.1:");
    const devDomain = process.env.REPLIT_DEV_DOMAIN;
    const isReplitPort = devDomain && origin ? origin.startsWith(`https://${devDomain}`) : false;
    if (origin && (origins.has(origin) || isLocalhost || isReplitPort)) {
      res.header("Access-Control-Allow-Origin", origin);
      res.header(
        "Access-Control-Allow-Methods",
        "GET, POST, PUT, DELETE, OPTIONS"
      );
      res.header("Access-Control-Allow-Headers", "Content-Type");
      res.header("Access-Control-Allow-Credentials", "true");
    }
    if (req.method === "OPTIONS") {
      return res.sendStatus(200);
    }
    next();
  });
}
function setupBodyParsing(app2) {
  app2.use(
    express.json({
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      }
    })
  );
  app2.use(express.urlencoded({ extended: false }));
}
function setupRequestLogging(app2) {
  app2.use((req, res, next) => {
    const start = Date.now();
    const path2 = req.path;
    let capturedJsonResponse = void 0;
    const originalResJson = res.json;
    res.json = function(bodyJson, ...args) {
      capturedJsonResponse = bodyJson;
      return originalResJson.apply(res, [bodyJson, ...args]);
    };
    res.on("finish", () => {
      if (!path2.startsWith("/api")) return;
      const duration = Date.now() - start;
      let logLine = `${req.method} ${path2} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }
      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "\u2026";
      }
      log(logLine);
    });
    next();
  });
}
function getAppName() {
  try {
    const appJsonPath = path.resolve(process.cwd(), "app.json");
    const appJsonContent = fs.readFileSync(appJsonPath, "utf-8");
    const appJson = JSON.parse(appJsonContent);
    return appJson.expo?.name || "App Landing Page";
  } catch {
    return "App Landing Page";
  }
}
function serveExpoManifest(platform, res) {
  const manifestPath = path.resolve(
    process.cwd(),
    "static-build",
    platform,
    "manifest.json"
  );
  if (!fs.existsSync(manifestPath)) {
    return res.status(404).json({ error: `Manifest not found for platform: ${platform}` });
  }
  res.setHeader("expo-protocol-version", "1");
  res.setHeader("expo-sfv-version", "0");
  res.setHeader("content-type", "application/json");
  const manifest = fs.readFileSync(manifestPath, "utf-8");
  res.send(manifest);
}
function serveLandingPage({
  req,
  res,
  landingPageTemplate,
  appName
}) {
  const forwardedProto = req.header("x-forwarded-proto");
  const protocol = forwardedProto || req.protocol || "https";
  const forwardedHost = req.header("x-forwarded-host");
  const host = forwardedHost || req.get("host");
  const baseUrl = `${protocol}://${host}`;
  const expsUrl = `${host}`;
  log(`baseUrl`, baseUrl);
  log(`expsUrl`, expsUrl);
  const html = landingPageTemplate.replace(/BASE_URL_PLACEHOLDER/g, baseUrl).replace(/EXPS_URL_PLACEHOLDER/g, expsUrl).replace(/APP_NAME_PLACEHOLDER/g, appName);
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.status(200).send(html);
}
function configureExpoAndLanding(app2) {
  const templatePath = path.resolve(
    process.cwd(),
    "server",
    "templates",
    "landing-page.html"
  );
  const landingPageTemplate = fs.readFileSync(templatePath, "utf-8");
  const appName = getAppName();
  log("Serving static Expo files with dynamic manifest routing");
  app2.use((req, res, next) => {
    if (req.path.startsWith("/api")) {
      return next();
    }
    if (req.path !== "/" && req.path !== "/manifest") {
      return next();
    }
    const platform = req.header("expo-platform");
    if (platform && (platform === "ios" || platform === "android")) {
      return serveExpoManifest(platform, res);
    }
    if (req.path === "/") {
      return serveLandingPage({
        req,
        res,
        landingPageTemplate,
        appName
      });
    }
    next();
  });
  app2.use("/assets", express.static(path.resolve(process.cwd(), "assets")));
  app2.use(express.static(path.resolve(process.cwd(), "static-build")));
  log("Expo routing: Checking expo-platform header on / and /manifest");
}
function setupErrorHandler(app2) {
  app2.use((err, _req, res, next) => {
    const error = err;
    const status = error.status || error.statusCode || 500;
    const message = error.message || "Internal Server Error";
    console.error("Internal Server Error:", err);
    if (res.headersSent) {
      return next(err);
    }
    return res.status(status).json({ message });
  });
}
(async () => {
  setupCors(app);
  setupBodyParsing(app);
  setupRequestLogging(app);
  configureExpoAndLanding(app);
  const server = await registerRoutes(app);
  setupErrorHandler(app);
  const port = parseInt(process.env.PORT || "5000", 10);
  server.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true
    },
    () => {
      log(`express server serving on port ${port}`);
    }
  );
})();
