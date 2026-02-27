import { users, type User, type UpsertUser } from "@shared/schema";
import { db } from "../../db";
import { eq, sql } from "drizzle-orm";

export interface IAuthStorage {
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
}

class AuthStorage implements IAuthStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          firstName: sql`COALESCE(EXCLUDED.first_name, users.first_name)`,
          lastName: sql`COALESCE(EXCLUDED.last_name, users.last_name)`,
          profileImageUrl: sql`COALESCE(EXCLUDED.profile_image_url, users.profile_image_url)`,
          approvalStatus: sql`COALESCE(EXCLUDED.approval_status, users.approval_status)`,
          role: sql`COALESCE(EXCLUDED.role, users.role)`,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }
}

export const authStorage = new AuthStorage();
