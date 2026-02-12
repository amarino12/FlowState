import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, primaryKey } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  password: text("password"),
  displayName: text("display_name").notNull(),
  avatarUrl: text("avatar_url"),
  provider: text("provider").notNull().default("email"),
  appleUserId: text("apple_user_id"),
  googleUserId: text("google_user_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const playlists = pgTable("playlists", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  name: text("name").notNull(),
  description: text("description"),
  artworkUrl: text("artwork_url"),
  source: text("source").default("local"),
  externalId: text("external_id"),
  createdAt: timestamp("created_at").defaultNow(),
  lastShuffled: timestamp("last_shuffled"),
});

export const songs = pgTable("songs", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  artist: text("artist").notNull(),
  album: text("album").notNull(),
  duration: integer("duration").notNull(),
  artworkUrl: text("artwork_url"),
  externalId: text("external_id"),
  source: text("source").default("local"),
});

export const playlistSongs = pgTable("playlist_songs", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  playlistId: varchar("playlist_id").notNull().references(() => playlists.id, { onDelete: "cascade" }),
  songId: varchar("song_id").notNull().references(() => songs.id),
  addedAt: timestamp("added_at").defaultNow(),
});

export const shuffleHistory = pgTable("shuffle_history", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  playlistId: varchar("playlist_id"),
  playlistName: text("playlist_name").notNull(),
  songCount: integer("song_count").notNull(),
  isFavorite: integer("is_favorite").default(0),
  timestamp: timestamp("timestamp").defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  email: true,
  password: true,
  displayName: true,
  provider: true,
  appleUserId: true,
  googleUserId: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type DbPlaylist = typeof playlists.$inferSelect;
export type DbSong = typeof songs.$inferSelect;
export type DbPlaylistSong = typeof playlistSongs.$inferSelect;
export type DbShuffleHistory = typeof shuffleHistory.$inferSelect;
