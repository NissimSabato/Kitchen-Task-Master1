import { db } from "./db";
import {
  tasks, users, messages, notifications, activityLogs, taskTemplates, orders, orderItems,
  scheduledAnnouncements, accessCodes, adminSettings, workerPermissions,
  menuCategories, menuItems, suppliers, inventory, inventoryTransactions,
  shifts, attendance, posOrders, maintenanceLogs,
  cameraFeeds, cameraAlerts, restaurantTables,
  type Task, type InsertTask, type User, type UpsertUser,
  type Message, type InsertMessage, type Notification, type InsertNotification,
  type ActivityLog, type InsertActivityLog,
  type TaskTemplate, type InsertTaskTemplate,
  type Order, type InsertOrder, type OrderItem, type InsertOrderItem,
  type ScheduledAnnouncement, type InsertAnnouncement,
  type AccessCode, type InsertAccessCode,
  type AdminSetting, type WorkerPermission,
  type MenuCategory, type InsertMenuCategory,
  type MenuItem, type InsertMenuItem,
  type Supplier, type InsertSupplier,
  type InventoryItem, type InsertInventoryItem,
  type InventoryTransaction, type InsertInventoryTransaction,
  type Shift, type InsertShift,
  type Attendance, type InsertAttendance,
  type PosOrder, type InsertPosOrder,
  type MaintenanceLog, type InsertMaintenanceLog,
  type CameraFeed, type InsertCameraFeed,
  type CameraAlert, type InsertCameraAlert,
  type RestaurantTable, type InsertRestaurantTable,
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
  updateTask(id: number, updates: Partial<Task>): Promise<Task>;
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
  getUnreadCounts(userId: string): Promise<Record<string, number>>;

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

  // Menu Categories
  getMenuCategories(): Promise<MenuCategory[]>;
  createMenuCategory(cat: InsertMenuCategory): Promise<MenuCategory>;
  updateMenuCategory(id: number, updates: Partial<InsertMenuCategory>): Promise<MenuCategory>;
  deleteMenuCategory(id: number): Promise<void>;

  // Menu Items
  getMenuItems(categoryId?: number): Promise<MenuItem[]>;
  getMenuItem(id: number): Promise<MenuItem | undefined>;
  createMenuItem(item: InsertMenuItem): Promise<MenuItem>;
  updateMenuItem(id: number, updates: Partial<MenuItem>): Promise<MenuItem>;
  deleteMenuItem(id: number): Promise<void>;

  // Suppliers
  getSuppliers(): Promise<Supplier[]>;
  createSupplier(s: InsertSupplier): Promise<Supplier>;
  updateSupplier(id: number, updates: Partial<InsertSupplier>): Promise<Supplier>;
  deleteSupplier(id: number): Promise<void>;

  // Inventory
  getInventory(): Promise<InventoryItem[]>;
  getInventoryItem(id: number): Promise<InventoryItem | undefined>;
  createInventoryItem(item: InsertInventoryItem): Promise<InventoryItem>;
  updateInventoryItem(id: number, updates: Partial<InventoryItem>): Promise<InventoryItem>;
  deleteInventoryItem(id: number): Promise<void>;
  getInventoryTransactions(inventoryId?: number): Promise<InventoryTransaction[]>;
  createInventoryTransaction(tx: InsertInventoryTransaction): Promise<InventoryTransaction>;

  // Shifts
  getShifts(startDate?: string, endDate?: string): Promise<Shift[]>;
  createShift(shift: InsertShift): Promise<Shift>;
  updateShift(id: number, updates: Partial<InsertShift>): Promise<Shift>;
  deleteShift(id: number): Promise<void>;

  // Attendance
  getAttendance(userId?: string, date?: string): Promise<Attendance[]>;
  clockIn(userId: string, date: string): Promise<Attendance>;
  clockOut(id: number): Promise<Attendance>;
  createAttendance(a: InsertAttendance): Promise<Attendance>;

  // POS Orders
  getPosOrders(): Promise<PosOrder[]>;
  getPosOrder(id: number): Promise<PosOrder | undefined>;
  createPosOrder(order: InsertPosOrder): Promise<PosOrder>;
  updatePosOrder(id: number, updates: Partial<PosOrder>): Promise<PosOrder>;
  deletePosOrder(id: number): Promise<void>;

  // Maintenance Logs
  getMaintenanceLogs(): Promise<MaintenanceLog[]>;
  createMaintenanceLog(log: InsertMaintenanceLog): Promise<MaintenanceLog>;
  updateMaintenanceLog(id: number, updates: Partial<MaintenanceLog>): Promise<MaintenanceLog>;
  deleteMaintenanceLog(id: number): Promise<void>;

  // Camera Feeds
  getCameraFeeds(): Promise<CameraFeed[]>;
  getCameraFeed(id: number): Promise<CameraFeed | undefined>;
  createCameraFeed(feed: InsertCameraFeed): Promise<CameraFeed>;
  updateCameraFeed(id: number, updates: Partial<CameraFeed>): Promise<CameraFeed>;
  deleteCameraFeed(id: number): Promise<void>;

  // Camera Alerts
  getCameraAlerts(limit?: number): Promise<CameraAlert[]>;
  createCameraAlert(alert: InsertCameraAlert): Promise<CameraAlert>;
  updateCameraAlert(id: number, updates: Partial<CameraAlert>): Promise<CameraAlert>;
  deleteOldAlerts(olderThanDays: number): Promise<void>;

  // Restaurant Tables (Floor Plan)
  getRestaurantTables(): Promise<RestaurantTable[]>;
  saveRestaurantLayout(tables: InsertRestaurantTable[]): Promise<RestaurantTable[]>;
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

  async updateTask(id: number, updates: Partial<Task>): Promise<Task> {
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

  async getUnreadCounts(userId: string): Promise<Record<string, number>> {
    const rows = await db.select().from(messages).where(
      and(eq(messages.receiverId, userId), eq(messages.isRead, false))
    );
    const counts: Record<string, number> = {};
    for (const row of rows) {
      counts[row.senderId] = (counts[row.senderId] ?? 0) + 1;
    }
    return counts;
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
      and(isNull(scheduledAnnouncements.sentAt), lte(scheduledAnnouncements.scheduledAt, now))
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
    if (found.usedAt) return null;
    if (found.expiresAt && new Date() > found.expiresAt) return null;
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

  // ===== Menu Categories =====
  async getMenuCategories(): Promise<MenuCategory[]> {
    return await db.select().from(menuCategories).orderBy(menuCategories.sortOrder);
  }

  async createMenuCategory(cat: InsertMenuCategory): Promise<MenuCategory> {
    const [c] = await db.insert(menuCategories).values(cat).returning();
    return c;
  }

  async updateMenuCategory(id: number, updates: Partial<InsertMenuCategory>): Promise<MenuCategory> {
    const [c] = await db.update(menuCategories).set(updates).where(eq(menuCategories.id, id)).returning();
    return c;
  }

  async deleteMenuCategory(id: number): Promise<void> {
    await db.delete(menuCategories).where(eq(menuCategories.id, id));
  }

  // ===== Menu Items =====
  async getMenuItems(categoryId?: number): Promise<MenuItem[]> {
    if (categoryId !== undefined) {
      return await db.select().from(menuItems).where(eq(menuItems.categoryId, categoryId)).orderBy(menuItems.sortOrder);
    }
    return await db.select().from(menuItems).orderBy(menuItems.categoryId, menuItems.sortOrder);
  }

  async getMenuItem(id: number): Promise<MenuItem | undefined> {
    const [item] = await db.select().from(menuItems).where(eq(menuItems.id, id));
    return item;
  }

  async createMenuItem(item: InsertMenuItem): Promise<MenuItem> {
    const [mi] = await db.insert(menuItems).values(item).returning();
    return mi;
  }

  async updateMenuItem(id: number, updates: Partial<MenuItem>): Promise<MenuItem> {
    const [mi] = await db.update(menuItems).set({ ...updates, updatedAt: new Date() }).where(eq(menuItems.id, id)).returning();
    return mi;
  }

  async deleteMenuItem(id: number): Promise<void> {
    await db.delete(menuItems).where(eq(menuItems.id, id));
  }

  // ===== Suppliers =====
  async getSuppliers(): Promise<Supplier[]> {
    return await db.select().from(suppliers).orderBy(suppliers.name);
  }

  async createSupplier(s: InsertSupplier): Promise<Supplier> {
    const [sup] = await db.insert(suppliers).values(s).returning();
    return sup;
  }

  async updateSupplier(id: number, updates: Partial<InsertSupplier>): Promise<Supplier> {
    const [sup] = await db.update(suppliers).set(updates).where(eq(suppliers.id, id)).returning();
    return sup;
  }

  async deleteSupplier(id: number): Promise<void> {
    await db.delete(suppliers).where(eq(suppliers.id, id));
  }

  // ===== Inventory =====
  async getInventory(): Promise<InventoryItem[]> {
    return await db.select().from(inventory).orderBy(inventory.name);
  }

  async getInventoryItem(id: number): Promise<InventoryItem | undefined> {
    const [item] = await db.select().from(inventory).where(eq(inventory.id, id));
    return item;
  }

  async createInventoryItem(item: InsertInventoryItem): Promise<InventoryItem> {
    const [inv] = await db.insert(inventory).values(item).returning();
    return inv;
  }

  async updateInventoryItem(id: number, updates: Partial<InventoryItem>): Promise<InventoryItem> {
    const [inv] = await db.update(inventory).set({ ...updates, updatedAt: new Date() }).where(eq(inventory.id, id)).returning();
    return inv;
  }

  async deleteInventoryItem(id: number): Promise<void> {
    await db.delete(inventory).where(eq(inventory.id, id));
  }

  async getInventoryTransactions(inventoryId?: number): Promise<InventoryTransaction[]> {
    if (inventoryId !== undefined) {
      return await db.select().from(inventoryTransactions)
        .where(eq(inventoryTransactions.inventoryId, inventoryId))
        .orderBy(desc(inventoryTransactions.createdAt))
        .limit(100);
    }
    return await db.select().from(inventoryTransactions).orderBy(desc(inventoryTransactions.createdAt)).limit(200);
  }

  async createInventoryTransaction(tx: InsertInventoryTransaction): Promise<InventoryTransaction> {
    const [t] = await db.insert(inventoryTransactions).values(tx).returning();
    // Update inventory quantity
    const item = await this.getInventoryItem(tx.inventoryId);
    if (item) {
      const delta = tx.type === "in" ? tx.quantity : tx.type === "out" ? -tx.quantity : tx.quantity - item.quantity;
      const newQty = tx.type === "adjustment" ? tx.quantity : item.quantity + delta;
      await this.updateInventoryItem(tx.inventoryId, { quantity: Math.max(0, newQty) });
    }
    return t;
  }

  // ===== Shifts =====
  async getShifts(startDate?: string, endDate?: string): Promise<Shift[]> {
    return await db.select().from(shifts).orderBy(shifts.date, shifts.startTime);
  }

  async createShift(shift: InsertShift): Promise<Shift> {
    const [s] = await db.insert(shifts).values(shift).returning();
    return s;
  }

  async updateShift(id: number, updates: Partial<InsertShift>): Promise<Shift> {
    const [s] = await db.update(shifts).set(updates).where(eq(shifts.id, id)).returning();
    return s;
  }

  async deleteShift(id: number): Promise<void> {
    await db.delete(shifts).where(eq(shifts.id, id));
  }

  // ===== Attendance =====
  async getAttendance(userId?: string, date?: string): Promise<Attendance[]> {
    if (userId && date) {
      return await db.select().from(attendance).where(and(eq(attendance.userId, userId), eq(attendance.date, date)));
    }
    if (userId) {
      return await db.select().from(attendance).where(eq(attendance.userId, userId)).orderBy(desc(attendance.date));
    }
    return await db.select().from(attendance).orderBy(desc(attendance.date)).limit(200);
  }

  async clockIn(userId: string, date: string): Promise<Attendance> {
    const [a] = await db.insert(attendance).values({ userId, date, clockIn: new Date() }).returning();
    return a;
  }

  async clockOut(id: number): Promise<Attendance> {
    const [a] = await db.update(attendance).set({ clockOut: new Date() }).where(eq(attendance.id, id)).returning();
    return a;
  }

  async createAttendance(a: InsertAttendance): Promise<Attendance> {
    const [att] = await db.insert(attendance).values(a).returning();
    return att;
  }

  // ===== POS Orders =====
  async getPosOrders(): Promise<PosOrder[]> {
    return await db.select().from(posOrders).orderBy(desc(posOrders.createdAt));
  }

  async getPosOrder(id: number): Promise<PosOrder | undefined> {
    const [o] = await db.select().from(posOrders).where(eq(posOrders.id, id));
    return o;
  }

  async createPosOrder(order: any): Promise<PosOrder> {
    const { paidAt, ...rest } = order;
    const [o] = await db.insert(posOrders).values({
      ...rest,
      paidAt: paidAt ? new Date(paidAt) : undefined,
    }).returning();
    return o;
  }

  async updatePosOrder(id: number, updates: Partial<PosOrder>): Promise<PosOrder> {
    const [o] = await db.update(posOrders).set(updates).where(eq(posOrders.id, id)).returning();
    return o;
  }

  async deletePosOrder(id: number): Promise<void> {
    await db.delete(posOrders).where(eq(posOrders.id, id));
  }

  // ===== Maintenance Logs =====
  async getMaintenanceLogs(): Promise<MaintenanceLog[]> {
    return await db.select().from(maintenanceLogs).orderBy(desc(maintenanceLogs.createdAt));
  }

  async createMaintenanceLog(log: InsertMaintenanceLog): Promise<MaintenanceLog> {
    const [l] = await db.insert(maintenanceLogs).values(log).returning();
    return l;
  }

  async updateMaintenanceLog(id: number, updates: Partial<MaintenanceLog>): Promise<MaintenanceLog> {
    const [l] = await db.update(maintenanceLogs).set(updates).where(eq(maintenanceLogs.id, id)).returning();
    return l;
  }

  async deleteMaintenanceLog(id: number): Promise<void> {
    await db.delete(maintenanceLogs).where(eq(maintenanceLogs.id, id));
  }

  // ===== Camera Feeds =====
  async getCameraFeeds(): Promise<CameraFeed[]> {
    return await db.select().from(cameraFeeds).orderBy(cameraFeeds.sortOrder, cameraFeeds.id);
  }

  async getCameraFeed(id: number): Promise<CameraFeed | undefined> {
    const [feed] = await db.select().from(cameraFeeds).where(eq(cameraFeeds.id, id));
    return feed;
  }

  async createCameraFeed(feed: InsertCameraFeed): Promise<CameraFeed> {
    const [f] = await db.insert(cameraFeeds).values(feed).returning();
    return f;
  }

  async updateCameraFeed(id: number, updates: Partial<CameraFeed>): Promise<CameraFeed> {
    const [f] = await db.update(cameraFeeds).set(updates).where(eq(cameraFeeds.id, id)).returning();
    return f;
  }

  async deleteCameraFeed(id: number): Promise<void> {
    await db.delete(cameraFeeds).where(eq(cameraFeeds.id, id));
  }

  // ===== Camera Alerts =====
  async getCameraAlerts(limit = 50): Promise<CameraAlert[]> {
    return await db.select().from(cameraAlerts)
      .orderBy(desc(cameraAlerts.createdAt))
      .limit(limit);
  }

  async createCameraAlert(alert: InsertCameraAlert): Promise<CameraAlert> {
    const [a] = await db.insert(cameraAlerts).values(alert).returning();
    return a;
  }

  async updateCameraAlert(id: number, updates: Partial<CameraAlert>): Promise<CameraAlert> {
    const [a] = await db.update(cameraAlerts).set(updates).where(eq(cameraAlerts.id, id)).returning();
    return a;
  }

  async deleteOldAlerts(olderThanDays: number): Promise<void> {
    const cutoff = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000);
    await db.delete(cameraAlerts).where(lte(cameraAlerts.createdAt, cutoff));
  }

  // ===== Restaurant Tables =====
  async getRestaurantTables(): Promise<RestaurantTable[]> {
    return await db.select().from(restaurantTables).orderBy(restaurantTables.number);
  }

  async saveRestaurantLayout(tables: InsertRestaurantTable[]): Promise<RestaurantTable[]> {
    await db.delete(restaurantTables);
    if (tables.length === 0) return [];
    return await db.insert(restaurantTables).values(tables).returning();
  }
}

export const storage = new DatabaseStorage();
