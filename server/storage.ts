import { type User, type InsertUser } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByAppleId(appleUserId: string): Promise<User | undefined>;
  getUserByGoogleId(googleUserId: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;

  constructor() {
    this.users = new Map();
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.email === email,
    );
  }

  async getUserByAppleId(appleUserId: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.appleUserId === appleUserId,
    );
  }

  async getUserByGoogleId(googleUserId: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.googleUserId === googleUserId,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = {
      ...insertUser,
      id,
      password: insertUser.password || null,
      avatarUrl: null,
      appleUserId: insertUser.appleUserId || null,
      googleUserId: insertUser.googleUserId || null,
      createdAt: new Date(),
    };
    this.users.set(id, user);
    return user;
  }
}

export const storage = new MemStorage();
