import { sql, relations } from "drizzle-orm";
import { pgTable, text, serial, integer, boolean, timestamp, varchar, index, jsonb, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// ========= AUTH TABLES (required for Replit Auth) =========

export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)]
);

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: text("profile_image_url"),
  role: varchar("role").notNull().default("worker"), // 'admin' | 'worker'
  approvalStatus: varchar("approval_status").notNull().default("pending"), // 'pending' | 'approved' | 'rejected'
  isOnline: boolean("is_online").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

// ========= TASKS (KDS) =========

export const tasks = pgTable("tasks", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  status: text("status").notNull().default("new"), // 'new' | 'in_progress' | 'done'
  priority: text("priority").notNull().default("medium"), // 'low' | 'medium' | 'high' | 'crazy'
  category: text("category").notNull().default("prep"), // 'prep' | 'cook' | 'clean' | 'other'
  timeEstimate: integer("time_estimate"), // in minutes
  assignedTo: varchar("assigned_to").references(() => users.id),
  completedBy: varchar("completed_by").references(() => users.id),
  createdBy: varchar("created_by").references(() => users.id),
  orderId: integer("order_id"), // link to order if created from an order
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertTaskSchema = createInsertSchema(tasks).omit({ id: true, createdAt: true, startedAt: true, completedAt: true });
export type Task = typeof tasks.$inferSelect;
export type InsertTask = z.infer<typeof insertTaskSchema>;
export type CreateTaskRequest = InsertTask;
export type UpdateTaskRequest = Partial<InsertTask>;
export type TaskResponse = Task;

// ========= TASK TEMPLATES =========

export const taskTemplates = pgTable("task_templates", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  priority: text("priority").notNull().default("medium"),
  category: text("category").notNull().default("prep"),
  timeEstimate: integer("time_estimate"),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertTaskTemplateSchema = createInsertSchema(taskTemplates).omit({ id: true, createdAt: true });
export type TaskTemplate = typeof taskTemplates.$inferSelect;
export type InsertTaskTemplate = z.infer<typeof insertTaskTemplateSchema>;

// ========= ORDERS (Table Management) =========

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  tableNumber: integer("table_number").notNull(),
  customerName: text("customer_name"),
  status: text("status").notNull().default("open"), // 'open' | 'cooking' | 'served' | 'closed'
  notes: text("notes"),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertOrderSchema = createInsertSchema(orders).omit({ id: true, createdAt: true, updatedAt: true });
export type Order = typeof orders.$inferSelect;
export type InsertOrder = z.infer<typeof insertOrderSchema>;

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  dishName: text("dish_name").notNull(),
  quantity: integer("quantity").notNull().default(1),
  notes: text("notes"),
  taskId: integer("task_id"), // FK to tasks when kitchen task created
  course: integer("course").notNull().default(1), // 1=ראשונות 2=עיקריות 3=קינוחים
  price: integer("price"), // price in agorot at time of order
  isCancelled: boolean("is_cancelled").notNull().default(false),
  cancelReason: text("cancel_reason"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertOrderItemSchema = createInsertSchema(orderItems).omit({ id: true, createdAt: true });
export type OrderItem = typeof orderItems.$inferSelect;
export type InsertOrderItem = z.infer<typeof insertOrderItemSchema>;

// ========= MESSAGES (Chat) =========

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  senderId: varchar("sender_id").notNull().references(() => users.id),
  receiverId: varchar("receiver_id").notNull().references(() => users.id),
  text: text("text"),
  imageUrl: text("image_url"),
  audioUrl: text("audio_url"),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertMessageSchema = createInsertSchema(messages).omit({ id: true, createdAt: true });
export type Message = typeof messages.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;

// ========= NOTIFICATIONS =========

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id),
  type: text("type").notNull(), // 'message' | 'task'
  title: text("title").notNull(),
  body: text("body"),
  isRead: boolean("is_read").notNull().default(false),
  refId: text("ref_id"), // task id or message id
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertNotificationSchema = createInsertSchema(notifications).omit({ id: true, createdAt: true });
export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;

// ========= ACTIVITY LOG =========

export const activityLogs = pgTable("activity_logs", {
  id: serial("id").primaryKey(),
  action: text("action").notNull(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "set null" }),
  targetId: text("target_id"),
  details: text("details"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertActivityLogSchema = createInsertSchema(activityLogs).omit({ id: true, createdAt: true });
export type ActivityLog = typeof activityLogs.$inferSelect;
export type InsertActivityLog = z.infer<typeof insertActivityLogSchema>;

// ========= SCHEDULED ANNOUNCEMENTS =========

export const scheduledAnnouncements = pgTable("scheduled_announcements", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  scheduledAt: timestamp("scheduled_at").notNull(),
  sentAt: timestamp("sent_at"),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAnnouncementSchema = createInsertSchema(scheduledAnnouncements).omit({ id: true, createdAt: true, sentAt: true });
export type ScheduledAnnouncement = typeof scheduledAnnouncements.$inferSelect;
export type InsertAnnouncement = z.infer<typeof insertAnnouncementSchema>;

// ========= ACCESS CODES =========

export const accessCodes = pgTable("access_codes", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 20 }).notNull().unique(),
  label: text("label"), // optional label for the code
  expiresAt: timestamp("expires_at"),
  usedAt: timestamp("used_at"),
  usedBy: varchar("used_by").references(() => users.id),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAccessCodeSchema = createInsertSchema(accessCodes).omit({ id: true, createdAt: true, usedAt: true, usedBy: true });
export type AccessCode = typeof accessCodes.$inferSelect;
export type InsertAccessCode = z.infer<typeof insertAccessCodeSchema>;

// ========= ADMIN SETTINGS =========

export const adminSettings = pgTable("admin_settings", {
  key: varchar("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type AdminSetting = typeof adminSettings.$inferSelect;

// ========= WORKER PERMISSIONS =========

export const workerPermissions = pgTable("worker_permissions", {
  userId: varchar("user_id").primaryKey().references(() => users.id),
  pages: text("pages").array().notNull().default(sql`ARRAY['dashboard','orders','chat']::text[]`),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type WorkerPermission = typeof workerPermissions.$inferSelect;

// ========= MENU CATEGORIES =========

export const menuCategories = pgTable("menu_categories", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  icon: varchar("icon", { length: 50 }).default("utensils"),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertMenuCategorySchema = createInsertSchema(menuCategories).omit({ id: true, createdAt: true });
export type MenuCategory = typeof menuCategories.$inferSelect;
export type InsertMenuCategory = z.infer<typeof insertMenuCategorySchema>;

// ========= MENU ITEMS =========

export const menuItems = pgTable("menu_items", {
  id: serial("id").primaryKey(),
  categoryId: integer("category_id").references(() => menuCategories.id),
  name: varchar("name", { length: 200 }).notNull(),
  description: text("description"),
  price: integer("price").notNull().default(0), // in agorot (₪ × 100)
  cost: integer("cost").default(0), // production cost in agorot
  isAvailable: boolean("is_available").notNull().default(true),
  imageUrl: text("image_url"),
  preparationTime: integer("preparation_time").default(15), // minutes
  allergens: text("allergens"), // comma-separated
  sortOrder: integer("sort_order").default(0),
  station: varchar("station", { length: 20 }).notNull().default("hot"), // 'hot'|'cold'|'tabun'|'salad_in'|'salad_out'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertMenuItemSchema = createInsertSchema(menuItems).omit({ id: true, createdAt: true, updatedAt: true });
export type MenuItem = typeof menuItems.$inferSelect;
export type InsertMenuItem = z.infer<typeof insertMenuItemSchema>;

// ========= SUPPLIERS =========

export const suppliers = pgTable("suppliers", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 200 }).notNull(),
  contactName: varchar("contact_name", { length: 200 }),
  phone: varchar("phone", { length: 50 }),
  email: varchar("email", { length: 200 }),
  category: varchar("category", { length: 100 }), // produce, meat, dairy, beverage, etc.
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSupplierSchema = createInsertSchema(suppliers).omit({ id: true, createdAt: true });
export type Supplier = typeof suppliers.$inferSelect;
export type InsertSupplier = z.infer<typeof insertSupplierSchema>;

// ========= INVENTORY =========

export const inventory = pgTable("inventory", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 200 }).notNull(),
  unit: varchar("unit", { length: 50 }).notNull().default("יח'"), // kg, ליטר, יח', etc.
  quantity: real("quantity").notNull().default(0),
  minQuantity: real("min_quantity").notNull().default(0),
  costPerUnit: integer("cost_per_unit").default(0), // in agorot
  supplierId: integer("supplier_id").references(() => suppliers.id),
  category: varchar("category", { length: 100 }),
  updatedAt: timestamp("updated_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertInventorySchema = createInsertSchema(inventory).omit({ id: true, createdAt: true, updatedAt: true });
export type InventoryItem = typeof inventory.$inferSelect;
export type InsertInventoryItem = z.infer<typeof insertInventorySchema>;

// ========= INVENTORY TRANSACTIONS =========

export const inventoryTransactions = pgTable("inventory_transactions", {
  id: serial("id").primaryKey(),
  inventoryId: integer("inventory_id").notNull().references(() => inventory.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 20 }).notNull(), // 'in' | 'out' | 'adjustment'
  quantity: real("quantity").notNull(),
  reason: text("reason"),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertInventoryTransactionSchema = createInsertSchema(inventoryTransactions).omit({ id: true, createdAt: true });
export type InventoryTransaction = typeof inventoryTransactions.$inferSelect;
export type InsertInventoryTransaction = z.infer<typeof insertInventoryTransactionSchema>;

// ========= SHIFTS =========

export const shifts = pgTable("shifts", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id),
  date: varchar("date", { length: 10 }).notNull(), // YYYY-MM-DD
  startTime: varchar("start_time", { length: 5 }).notNull(), // HH:MM
  endTime: varchar("end_time", { length: 5 }).notNull(), // HH:MM
  role: varchar("role", { length: 100 }),
  notes: text("notes"),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertShiftSchema = createInsertSchema(shifts).omit({ id: true, createdAt: true });
export type Shift = typeof shifts.$inferSelect;
export type InsertShift = z.infer<typeof insertShiftSchema>;

// ========= ATTENDANCE =========

export const attendance = pgTable("attendance", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id),
  date: varchar("date", { length: 10 }).notNull(), // YYYY-MM-DD
  clockIn: timestamp("clock_in"),
  clockOut: timestamp("clock_out"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAttendanceSchema = createInsertSchema(attendance).omit({ id: true, createdAt: true });
export type Attendance = typeof attendance.$inferSelect;
export type InsertAttendance = z.infer<typeof insertAttendanceSchema>;

// ========= POS ORDERS (Cashier) =========

export const posOrders = pgTable("pos_orders", {
  id: serial("id").primaryKey(),
  tableNumber: varchar("table_number", { length: 20 }),
  customerName: varchar("customer_name", { length: 200 }),
  items: text("items").notNull().default("[]"), // JSON array of {id, name, price, quantity}
  subtotal: integer("subtotal").notNull().default(0), // agorot
  discountAmount: integer("discount_amount").notNull().default(0), // agorot
  serviceChargeAmount: integer("service_charge_amount").notNull().default(0), // agorot
  taxAmount: integer("tax_amount").notNull().default(0), // agorot
  tipAmount: integer("tip_amount").notNull().default(0), // agorot
  total: integer("total").notNull().default(0), // agorot
  paymentMethod: varchar("payment_method", { length: 50 }).default("cash"), // cash | card | transfer
  status: varchar("status", { length: 20 }).notNull().default("open"), // open | paid | cancelled
  notes: text("notes"),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  paidAt: timestamp("paid_at"),
});

export const insertPosOrderSchema = createInsertSchema(posOrders).omit({ id: true, createdAt: true });
export type PosOrder = typeof posOrders.$inferSelect;
export type InsertPosOrder = z.infer<typeof insertPosOrderSchema>;

// ========= MAINTENANCE LOGS =========

export const maintenanceLogs = pgTable("maintenance_logs", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 200 }).notNull(),
  description: text("description"),
  equipment: varchar("equipment", { length: 200 }),
  priority: varchar("priority", { length: 20 }).notNull().default("medium"), // low | medium | high | urgent
  status: varchar("status", { length: 20 }).notNull().default("open"), // open | in_progress | resolved
  assignedTo: varchar("assigned_to").references(() => users.id),
  resolvedAt: timestamp("resolved_at"),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertMaintenanceLogSchema = createInsertSchema(maintenanceLogs).omit({ id: true, createdAt: true, resolvedAt: true });
export type MaintenanceLog = typeof maintenanceLogs.$inferSelect;
export type InsertMaintenanceLog = z.infer<typeof insertMaintenanceLogSchema>;

// ========= CAMERA FEEDS =========

export const cameraFeeds = pgTable("camera_feeds", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  location: varchar("location", { length: 200 }),
  streamUrl: text("stream_url"), // MJPEG URL or future WebRTC URL
  streamType: varchar("stream_type", { length: 20 }).default("demo"), // demo | mjpeg | webrtc | rtsp_proxy
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCameraFeedSchema = createInsertSchema(cameraFeeds).omit({ id: true, createdAt: true });
export type CameraFeed = typeof cameraFeeds.$inferSelect;
export type InsertCameraFeed = z.infer<typeof insertCameraFeedSchema>;

// ========= CAMERA AI ALERTS =========

export const cameraAlerts = pgTable("camera_alerts", {
  id: serial("id").primaryKey(),
  cameraId: integer("camera_id").references(() => cameraFeeds.id, { onDelete: "cascade" }),
  cameraName: varchar("camera_name", { length: 100 }).notNull(),
  alertType: varchar("alert_type", { length: 50 }).notNull(), // safety | cleanliness | maintenance | behavior | equipment | other
  severity: varchar("severity", { length: 20 }).notNull().default("medium"), // low | medium | high | critical
  title: varchar("title", { length: 200 }).notNull(),
  description: text("description").notNull(),
  imageData: text("image_data"), // base64 thumbnail stored for reference
  isRead: boolean("is_read").notNull().default(false),
  isResolved: boolean("is_resolved").notNull().default(false),
  resolvedAt: timestamp("resolved_at"),
  resolvedBy: varchar("resolved_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCameraAlertSchema = createInsertSchema(cameraAlerts).omit({ id: true, createdAt: true, resolvedAt: true });
export type CameraAlert = typeof cameraAlerts.$inferSelect;
export type InsertCameraAlert = z.infer<typeof insertCameraAlertSchema>;

// ========= RESTAURANT TABLES (Floor Plan) =========

export const restaurantTables = pgTable("restaurant_tables", {
  id: serial("id").primaryKey(),
  number: integer("number").notNull(),
  seats: integer("seats").notNull().default(4),
  x: real("x").notNull().default(10),      // % from left
  y: real("y").notNull().default(10),      // % from top
  width: real("width").notNull().default(12),  // % of canvas
  height: real("height").notNull().default(12), // % of canvas
  shape: varchar("shape", { length: 10 }).notNull().default("rect"), // 'rect' | 'round'
  label: varchar("label", { length: 50 }),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertRestaurantTableSchema = createInsertSchema(restaurantTables).omit({ id: true, updatedAt: true });
export type RestaurantTable = typeof restaurantTables.$inferSelect;
export type InsertRestaurantTable = z.infer<typeof insertRestaurantTableSchema>;

// ========= SUPPLIER ORDERS =========

export const supplierOrders = pgTable("supplier_orders", {
  id: serial("id").primaryKey(),
  supplierId: integer("supplier_id").references(() => suppliers.id, { onDelete: "set null" }),
  supplierName: varchar("supplier_name", { length: 200 }),
  status: varchar("status", { length: 50 }).notNull().default("pending"),
  totalCost: integer("total_cost").default(0),
  notes: text("notes"),
  createdBy: varchar("created_by").references(() => users.id),
  orderedAt: timestamp("ordered_at").defaultNow(),
  receivedAt: timestamp("received_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const supplierOrderItems = pgTable("supplier_order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => supplierOrders.id, { onDelete: "cascade" }),
  inventoryId: integer("inventory_id").references(() => inventory.id, { onDelete: "set null" }),
  itemName: varchar("item_name", { length: 200 }).notNull(),
  quantity: real("quantity").notNull(),
  unit: varchar("unit", { length: 50 }).default("יח'"),
  costPerUnit: integer("cost_per_unit").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSupplierOrderSchema = createInsertSchema(supplierOrders).omit({ id: true, createdAt: true, receivedAt: true });
export type SupplierOrder = typeof supplierOrders.$inferSelect;
export type InsertSupplierOrder = z.infer<typeof insertSupplierOrderSchema>;

export const insertSupplierOrderItemSchema = createInsertSchema(supplierOrderItems).omit({ id: true, createdAt: true });
export type SupplierOrderItem = typeof supplierOrderItems.$inferSelect;
export type InsertSupplierOrderItem = z.infer<typeof insertSupplierOrderItemSchema>;
