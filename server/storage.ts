import { db } from "./db";
import {
  tasks, users, messages, notifications, activityLogs, taskTemplates, orders, orderItems,
  scheduledAnnouncements, accessCodes, adminSettings, workerPermissions,
  type Task, type InsertTask, type User, type UpsertUser,
  type Message, type InsertMessage, type Notification, type InsertNotification,
  type ActivityLog, type InsertActivityLog,
  type TaskTemplate, type InsertTaskTemplate,
  type Order, type InsertOrder, type OrderItem, type InsertOrderItem,
  type ScheduledAnnouncement, type InsertAnnouncement,
  type AccessCode, type InsertAccessCode,
  type AdminSetting, type WorkerPermission,
} from "@shared/schema";
import { eq, and, or, desc, lte, isNull } from "drizzle-orm";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  getAllUsers(): Promise<User[]>;
  updateUser(id: string, updates: Partial<User>): Promise<User>;
  deleteUser(id: string): Promise<void>;
  setOnlineStatus(id: string, isOnline: boolean): Promise<void>;

  // Tasks
  getTasks(): Promise<Task[]>;
  getTask(id: number): Promise<Task | undefined>;
  createTask(task: InsertTask): Promise<Task>;
  updateTask(id: number, updates: Partial<InsertTask>): Promise<Task>;
  deleteTask(id: number): Promise<void>;

  // Task Templates
  getTemplates(): Promise<TaskTemplate[]>;
  createTemplate(template: InsertTaskTemplate): Promise<TaskTemplate>;
  deleteTemplate(id: number): Promise<void>;

  // Orders
  getOrders(): Promise<Order[]>;
  getOrder(id: number): Promise<Order | undefined>;
  createOrder(order: InsertOrder): Promise<Order>;
  updateOrder(id: number, updates: Partial<InsertOrder>): Promise<Order>;
  deleteOrder(id: number): Promise<void>;
  getOrderItems(orderId: number): Promise<OrderItem[]>;
  addOrderItem(item: InsertOrderItem): Promise<OrderItem>;
  updateOrderItem(id: number, updates: Partial<InsertOrderItem>): Promise<OrderItem>;
  deleteOrderItem(id: number): Promise<void>;

  // Messages
  getConversation(userId1: string, userId2: string): Promise<Message[]>;
  getAllMessages(): Promise<Message[]>;
  createMessage(message: InsertMessage): Promise<Message>;
  markMessagesRead(senderId: string, receiverId: string): Promise<void>;
  getUnreadCount(userId: string): Promise<number>;

  // Notifications
  getNotifications(userId: string): Promise<Notification[]>;
  createNotification(notification: InsertNotification): Promise<Notification>;
  markAllNotificationsRead(userId: string): Promise<void>;

  // Activity Log
  createLog(log: InsertActivityLog): Promise<ActivityLog>;
  getLogs(limit?: number): Promise<ActivityLog[]>;

  // Scheduled Announcements
  getAnnouncements(): Promise<ScheduledAnnouncement[]>;
  createAnnouncement(a: InsertAnnouncement): Promise<ScheduledAnnouncement>;
  deleteAnnouncement(id: number): Promise<void>;
  getPendingAnnouncements(): Promise<ScheduledAnnouncement[]>;
  markAnnouncementSent(id: number): Promise<void>;

  // Access Codes
  getAccessCodes(): Promise<AccessCode[]>;
  createAccessCode(c: InsertAccessCode): Promise<AccessCode>;
  deleteAccessCode(id: number): Promise<void>;
  useAccessCode(code: string, userId: string): Promise<AccessCode | null>;

  // Admin Settings
  getSetting(key: string): Promise<string | null>;
  setSetting(key: string, value: string): Promise<void>;

  // Worker Permissions
  getWorkerPermissions(userId: string): Promise<string[]>;
  setWorkerPermissions(userId: string, pages: string[]): Promise<void>;
  getAllWorkerPermissions(): Promise<WorkerPermission[]>;
}

export class DatabaseStorage implements IStorage {
  // ===== Users =====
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
        set: { ...userData, updatedAt: new Date() },
      })
      .returning();
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users).orderBy(desc(users.createdAt));
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User> {
    const [updated] = await db.update(users).set({ ...updates, updatedAt: new Date() }).where(eq(users.id, id)).returning();
    return updated;
  }

  async deleteUser(id: string): Promise<void> {
    await db.delete(users).where(eq(users.id, id));
  }

  async setOnlineStatus(id: string, isOnline: boolean): Promise<void> {
    await db.update(users).set({ isOnline, updatedAt: new Date() }).where(eq(users.id, id));
  }

  // ===== Tasks =====
  async getTasks(): Promise<Task[]> {
    return await db.select().from(tasks).orderBy(desc(tasks.createdAt));
  }

  async getTask(id: number): Promise<Task | undefined> {
    const [task] = await db.select().from(tasks).where(eq(tasks.id, id));
    return task;
  }

  async createTask(task: InsertTask): Promise<Task> {
    const [newTask] = await db.insert(tasks).values(task).returning();
    return newTask;
  }

  async updateTask(id: number, updates: Partial<InsertTask>): Promise<Task> {
    const [updated] = await db.update(tasks).set(updates).where(eq(tasks.id, id)).returning();
    return updated;
  }

  async deleteTask(id: number): Promise<void> {
    await db.delete(tasks).where(eq(tasks.id, id));
  }

  // ===== Task Templates =====
  async getTemplates(): Promise<TaskTemplate[]> {
    return await db.select().from(taskTemplates).orderBy(desc(taskTemplates.createdAt));
  }

  async createTemplate(template: InsertTaskTemplate): Promise<TaskTemplate> {
    const [t] = await db.insert(taskTemplates).values(template).returning();
    return t;
  }

  async deleteTemplate(id: number): Promise<void> {
    await db.delete(taskTemplates).where(eq(taskTemplates.id, id));
  }

  // ===== Orders =====
  async getOrders(): Promise<Order[]> {
    return await db.select().from(orders).orderBy(desc(orders.createdAt));
  }

  async getOrder(id: number): Promise<Order | undefined> {
    const [order] = await db.select().from(orders).where(eq(orders.id, id));
    return order;
  }

  async createOrder(order: InsertOrder): Promise<Order> {
    const [newOrder] = await db.insert(orders).values(order).returning();
    return newOrder;
  }

  async updateOrder(id: number, updates: Partial<InsertOrder>): Promise<Order> {
    const [updated] = await db.update(orders).set({ ...updates, updatedAt: new Date() }).where(eq(orders.id, id)).returning();
    return updated;
  }

  async deleteOrder(id: number): Promise<void> {
    await db.delete(orders).where(eq(orders.id, id));
  }

  async getOrderItems(orderId: number): Promise<OrderItem[]> {
    return await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  }

  async addOrderItem(item: InsertOrderItem): Promise<OrderItem> {
    const [newItem] = await db.insert(orderItems).values(item).returning();
    return newItem;
  }

  async updateOrderItem(id: number, updates: Partial<InsertOrderItem>): Promise<OrderItem> {
    const [updated] = await db.update(orderItems).set(updates).where(eq(orderItems.id, id)).returning();
    return updated;
  }

  async deleteOrderItem(id: number): Promise<void> {
    await db.delete(orderItems).where(eq(orderItems.id, id));
  }

  // ===== Messages =====
  async getConversation(userId1: string, userId2: string): Promise<Message[]> {
    return await db.select().from(messages).where(
      or(
        and(eq(messages.senderId, userId1), eq(messages.receiverId, userId2)),
        and(eq(messages.senderId, userId2), eq(messages.receiverId, userId1)),
      )
    ).orderBy(messages.createdAt);
  }

  async getAllMessages(): Promise<Message[]> {
    return await db.select().from(messages).orderBy(desc(messages.createdAt)).limit(500);
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    const [newMessage] = await db.insert(messages).values(message).returning();
    return newMessage;
  }

  async markMessagesRead(senderId: string, receiverId: string): Promise<void> {
    await db.update(messages)
      .set({ isRead: true })
      .where(and(eq(messages.senderId, senderId), eq(messages.receiverId, receiverId)));
  }

  async getUnreadCount(userId: string): Promise<number> {
    const result = await db.select().from(messages).where(
      and(eq(messages.receiverId, userId), eq(messages.isRead, false))
    );
    return result.length;
  }

  // ===== Notifications =====
  async getNotifications(userId: string): Promise<Notification[]> {
    return await db.select().from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(50);
  }

  async createNotification(notification: InsertNotification): Promise<Notification> {
    const [n] = await db.insert(notifications).values(notification).returning();
    return n;
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.userId, userId));
  }

  // ===== Activity Logs =====
  async createLog(log: InsertActivityLog): Promise<ActivityLog> {
    const [entry] = await db.insert(activityLogs).values(log).returning();
    return entry;
  }

  async getLogs(limit = 100): Promise<ActivityLog[]> {
    return await db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(limit);
  }

  // ===== Scheduled Announcements =====
  async getAnnouncements(): Promise<ScheduledAnnouncement[]> {
    return await db.select().from(scheduledAnnouncements).orderBy(desc(scheduledAnnouncements.createdAt));
  }

  async createAnnouncement(a: InsertAnnouncement): Promise<ScheduledAnnouncement> {
    const [ann] = await db.insert(scheduledAnnouncements).values(a).returning();
    return ann;
  }

  async deleteAnnouncement(id: number): Promise<void> {
    await db.delete(scheduledAnnouncements).where(eq(scheduledAnnouncements.id, id));
  }

  async getPendingAnnouncements(): Promise<ScheduledAnnouncement[]> {
    const now = new Date();
    return await db.select().from(scheduledAnnouncements).where(
      and(
        isNull(scheduledAnnouncements.sentAt),
        lte(scheduledAnnouncements.scheduledAt, now)
      )
    );
  }

  async markAnnouncementSent(id: number): Promise<void> {
    await db.update(scheduledAnnouncements).set({ sentAt: new Date() }).where(eq(scheduledAnnouncements.id, id));
  }

  // ===== Access Codes =====
  async getAccessCodes(): Promise<AccessCode[]> {
    return await db.select().from(accessCodes).orderBy(desc(accessCodes.createdAt));
  }

  async createAccessCode(c: InsertAccessCode): Promise<AccessCode> {
    const [code] = await db.insert(accessCodes).values(c).returning();
    return code;
  }

  async deleteAccessCode(id: number): Promise<void> {
    await db.delete(accessCodes).where(eq(accessCodes.id, id));
  }

  async useAccessCode(code: string, userId: string): Promise<AccessCode | null> {
    const [found] = await db.select().from(accessCodes).where(eq(accessCodes.code, code));
    if (!found) return null;
    if (found.usedAt) return null; // already used
    if (found.expiresAt && new Date() > found.expiresAt) return null; // expired
    await db.update(accessCodes).set({ usedAt: new Date(), usedBy: userId }).where(eq(accessCodes.id, found.id));
    return found;
  }

  // ===== Admin Settings =====
  async getSetting(key: string): Promise<string | null> {
    const [s] = await db.select().from(adminSettings).where(eq(adminSettings.key, key));
    return s?.value ?? null;
  }

  async setSetting(key: string, value: string): Promise<void> {
    await db.insert(adminSettings).values({ key, value }).onConflictDoUpdate({
      target: adminSettings.key,
      set: { value, updatedAt: new Date() },
    });
  }

  // ===== Worker Permissions =====
  async getWorkerPermissions(userId: string): Promise<string[]> {
    const [perm] = await db.select().from(workerPermissions).where(eq(workerPermissions.userId, userId));
    return perm?.pages ?? ["dashboard", "orders", "chat"];
  }

  async setWorkerPermissions(userId: string, pages: string[]): Promise<void> {
    await db.insert(workerPermissions).values({ userId, pages }).onConflictDoUpdate({
      target: workerPermissions.userId,
      set: { pages, updatedAt: new Date() },
    });
  }

  async getAllWorkerPermissions(): Promise<WorkerPermission[]> {
    return db.select().from(workerPermissions);
  }
}

export const storage = new DatabaseStorage();
