import { type User, type InsertUser, users } from "@shared/schema";
import { eq } from "drizzle-orm";
import { db } from "./db";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByAppleId(appleUserId: string): Promise<User | undefined>;
  getUserByGoogleId(googleUserId: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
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
}

export const storage = new DatabaseStorage();
