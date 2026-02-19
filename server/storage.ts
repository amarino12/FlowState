import { type User, type InsertUser, users, playlists, songs, playlistSongs, shuffleHistory } from "@shared/schema";
import { eq, and, inArray } from "drizzle-orm";
import { db } from "./db";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByAppleId(appleUserId: string): Promise<User | undefined>;
  getUserByGoogleId(googleUserId: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, data: { displayName?: string; avatarUrl?: string }): Promise<User | undefined>;

  getPlaylistsByUser(userId: string): Promise<any[]>;
  getPlaylistById(playlistId: string): Promise<any | undefined>;
  createPlaylist(userId: string, name: string, description?: string): Promise<any>;
  deletePlaylist(playlistId: string, userId: string): Promise<void>;
  updatePlaylistLastShuffled(playlistId: string): Promise<void>;

  getSongsByPlaylist(playlistId: string): Promise<any[]>;
  addSongToPlaylist(playlistId: string, song: { title: string; artist: string; album: string; duration: number; artworkUrl?: string; externalId?: string; source?: string }): Promise<any>;
  removeSongFromPlaylist(playlistId: string, songId: string): Promise<void>;
  getOrCreateSong(song: { title: string; artist: string; album: string; duration: number; artworkUrl?: string; externalId?: string; source?: string }): Promise<any>;

  getShuffleHistory(userId: string, limit?: number): Promise<any[]>;
  addShuffleHistory(userId: string, playlistId: string | null, playlistName: string, songCount: number): Promise<any>;
  toggleShuffleFavorite(id: string, userId: string): Promise<any>;
  getFavoriteShuffles(userId: string): Promise<any[]>;
  clearShuffleHistory(userId: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async getUserByAppleId(appleUserId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.appleUserId, appleUserId));
    return user;
  }

  async getUserByGoogleId(googleUserId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.googleUserId, googleUserId));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values({
      email: insertUser.email,
      password: insertUser.password || null,
      displayName: insertUser.displayName,
      provider: insertUser.provider || "email",
      appleUserId: insertUser.appleUserId || null,
      googleUserId: insertUser.googleUserId || null,
    }).returning();
    return user;
  }

  async updateUser(id: string, data: { displayName?: string; avatarUrl?: string }): Promise<User | undefined> {
    const updateData: Record<string, any> = {};
    if (data.displayName !== undefined) updateData.displayName = data.displayName;
    if (data.avatarUrl !== undefined) updateData.avatarUrl = data.avatarUrl;
    if (Object.keys(updateData).length === 0) return this.getUser(id);
    const [user] = await db.update(users).set(updateData).where(eq(users.id, id)).returning();
    return user;
  }

  async getPlaylistsByUser(userId: string) {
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
        songs: plSongs,
      });
    }
    return result;
  }

  async getPlaylistById(playlistId: string) {
    const [pl] = await db.select().from(playlists).where(eq(playlists.id, playlistId));
    if (!pl) return undefined;
    const plSongs = await this.getSongsByPlaylist(pl.id);
    return {
      id: pl.id,
      name: pl.name,
      description: pl.description,
      artworkUrl: pl.artworkUrl,
      createdAt: pl.createdAt,
      lastShuffled: pl.lastShuffled,
      songs: plSongs,
    };
  }

  async createPlaylist(userId: string, name: string, description?: string, artworkUrl?: string, source?: string, externalId?: string) {
    const [pl] = await db.insert(playlists).values({
      userId,
      name,
      description: description || null,
      artworkUrl: artworkUrl || null,
      source: source || "local",
      externalId: externalId || null,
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
      songs: [],
    };
  }

  async findPlaylistByExternalId(userId: string, externalId: string, source: string) {
    const [pl] = await db.select().from(playlists).where(
      and(eq(playlists.userId, userId), eq(playlists.externalId, externalId), eq(playlists.source, source))
    );
    return pl || null;
  }

  async deletePlaylist(playlistId: string, userId: string) {
    await db.delete(playlists).where(and(eq(playlists.id, playlistId), eq(playlists.userId, userId)));
  }

  async updatePlaylistLastShuffled(playlistId: string) {
    await db.update(playlists).set({ lastShuffled: new Date() }).where(eq(playlists.id, playlistId));
  }

  async getSongsByPlaylist(playlistId: string) {
    const rows = await db
      .select({
        id: songs.id,
        title: songs.title,
        artist: songs.artist,
        album: songs.album,
        duration: songs.duration,
        artworkUrl: songs.artworkUrl,
        source: songs.source,
        sourceId: songs.externalId,
      })
      .from(playlistSongs)
      .innerJoin(songs, eq(playlistSongs.songId, songs.id))
      .where(eq(playlistSongs.playlistId, playlistId));
    return rows;
  }

  async getOrCreateSong(song: { title: string; artist: string; album: string; duration: number; artworkUrl?: string; externalId?: string; source?: string }) {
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
      source: song.source || "local",
    }).returning();
    return created;
  }

  async addSongToPlaylist(playlistId: string, songData: { title: string; artist: string; album: string; duration: number; artworkUrl?: string; externalId?: string; source?: string }) {
    const song = await this.getOrCreateSong(songData);

    const [existing] = await db.select().from(playlistSongs).where(
      and(eq(playlistSongs.playlistId, playlistId), eq(playlistSongs.songId, song.id))
    );
    if (existing) return song;

    await db.insert(playlistSongs).values({
      playlistId,
      songId: song.id,
    });
    return song;
  }

  async removeSongFromPlaylist(playlistId: string, songId: string) {
    await db.delete(playlistSongs).where(
      and(eq(playlistSongs.playlistId, playlistId), eq(playlistSongs.songId, songId))
    );
  }

  async getShuffleHistory(userId: string, limit?: number) {
    let query = db
      .select()
      .from(shuffleHistory)
      .where(eq(shuffleHistory.userId, userId))
      .orderBy(shuffleHistory.timestamp);
    if (limit) {
      query = query.limit(limit) as typeof query;
    }
    const rows = await query;
    return rows.reverse();
  }

  async addShuffleHistory(userId: string, playlistId: string | null, playlistName: string, songCount: number) {
    const [row] = await db.insert(shuffleHistory).values({
      userId,
      playlistId,
      playlistName,
      songCount,
    }).returning();
    return row;
  }

  async toggleShuffleFavorite(id: string, userId: string) {
    const [row] = await db.select().from(shuffleHistory).where(
      and(eq(shuffleHistory.id, id), eq(shuffleHistory.userId, userId))
    );
    if (!row) return null;
    const newVal = row.isFavorite ? 0 : 1;
    const [updated] = await db.update(shuffleHistory)
      .set({ isFavorite: newVal })
      .where(and(eq(shuffleHistory.id, id), eq(shuffleHistory.userId, userId)))
      .returning();
    return updated;
  }

  async getFavoriteShuffles(userId: string) {
    const rows = await db
      .select()
      .from(shuffleHistory)
      .where(and(eq(shuffleHistory.userId, userId), eq(shuffleHistory.isFavorite, 1)))
      .orderBy(shuffleHistory.timestamp);
    return rows.reverse();
  }

  async clearShuffleHistory(userId: string) {
    await db.delete(shuffleHistory).where(eq(shuffleHistory.userId, userId));
  }
}

export const storage = new DatabaseStorage();
