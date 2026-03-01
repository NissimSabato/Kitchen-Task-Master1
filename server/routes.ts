import type { Express } from "express";
import type { Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { createHash } from "crypto";
import { storage } from "./storage";
import { isAuthenticated } from "./replit_integrations/auth/replitAuth";
import { registerAuthRoutes } from "./replit_integrations/auth/routes";
import { z } from "zod";
import {
  insertTaskSchema, insertMessageSchema, insertTaskTemplateSchema,
  insertOrderSchema, insertOrderItemSchema,
  insertAnnouncementSchema, insertAccessCodeSchema,
  supplierOrders, supplierOrderItems,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc } from "drizzle-orm";

// Track connected WebSocket clients: userId → ws
const clients = new Map<string, WebSocket>();

function broadcast(data: object) {
  const payload = JSON.stringify(data);
  clients.forEach((ws) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(payload);
  });
}

function sendTo(userId: string, data: object) {
  const ws = clients.get(userId);
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}

function isAdmin(user: any) {
  return user?.role === "admin";
}

function hashPin(pin: string) {
  return createHash("sha256").update(pin).digest("hex");
}

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  // ===== WebSocket =====
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  wss.on("connection", (ws, req) => {
    const url = new URL(req.url!, `http://localhost`);
    const userId = url.searchParams.get("userId");
    if (userId) {
      clients.set(userId, ws);
      storage.setOnlineStatus(userId, true).then(() => {
        broadcast({ type: "user_online", userId });
      });
    }

    ws.on("message", async (data) => {
      try {
        const msg = JSON.parse(data.toString());
        if (msg.type === "ping") ws.send(JSON.stringify({ type: "pong" }));
      } catch (_) {}
    });

    ws.on("close", () => {
      if (userId) {
        clients.delete(userId);
        storage.setOnlineStatus(userId, false).then(() => {
          broadcast({ type: "user_offline", userId });
        });
      }
    });
  });

  // ===== Announcement Scheduler =====
  setInterval(async () => {
    try {
      const pending = await storage.getPendingAnnouncements();
      for (const ann of pending) {
        broadcast({ type: "announcement", title: ann.title, body: ann.body });
        const allUsers = await storage.getAllUsers();
        for (const u of allUsers) {
          const notif = await storage.createNotification({
            userId: u.id,
            type: "task",
            title: `📢 ${ann.title}`,
            body: ann.body,
            isRead: false,
            refId: null,
          });
          sendTo(u.id, { type: "notification", notification: notif });
        }
        await storage.markAnnouncementSent(ann.id);
      }
    } catch (_) {}
  }, 30 * 1000); // check every 30 seconds

  // ===== Auth Routes =====
  registerAuthRoutes(app);

  // ===== Users =====
  app.get("/api/users", isAuthenticated, async (_req, res) => {
    const allUsers = await storage.getAllUsers();
    res.json(allUsers);
  });

  app.put("/api/users/:id", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const updated = await storage.updateUser(req.params.id, req.body);
    if (req.body.role) {
      await storage.createLog({
        action: "change_role",
        userId: req.user.claims.sub,
        targetId: req.params.id,
        details: `שינוי תפקיד ל-${req.body.role}`,
      });
    }
    broadcast({ type: "user_updated", user: updated });
    res.json(updated);
  });

  app.delete("/api/users/:id", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const target = await storage.getUser(req.params.id);
    await storage.deleteUser(req.params.id);
    await storage.createLog({
      action: "delete_user",
      userId: req.user.claims.sub,
      targetId: req.params.id,
      details: `מחיקת משתמש: ${target?.email ?? req.params.id}`,
    });
    broadcast({ type: "user_deleted", userId: req.params.id });
    res.status(204).send();
  });

  // ===== Profile =====
  app.put("/api/profile", isAuthenticated, async (req: any, res) => {
    const userId = req.user.claims.sub;
    const { firstName, lastName, email, profileImageUrl } = req.body;
    const updated = await storage.updateUser(userId, { firstName, lastName, email, profileImageUrl });
    broadcast({ type: "user_updated", user: updated });
    res.json(updated);
  });

  // ===== Tasks =====
  app.get("/api/tasks", isAuthenticated, async (_req, res) => {
    const allTasks = await storage.getTasks();
    res.json(allTasks);
  });

  app.get("/api/tasks/:id", isAuthenticated, async (req, res) => {
    const task = await storage.getTask(Number(req.params.id));
    if (!task) return res.status(404).json({ message: "Not found" });
    res.json(task);
  });

  app.post("/api/tasks", isAuthenticated, async (req: any, res) => {
    try {
      const input = insertTaskSchema.parse({ ...req.body, createdBy: req.user.claims.sub });
      const task = await storage.createTask(input);
      await storage.createLog({
        action: "create_task",
        userId: req.user.claims.sub,
        targetId: String(task.id),
        details: `יצירת משימה: "${task.title}"`,
      });
      broadcast({ type: "task_created", task, priority: task.priority });
      const allUsers = await storage.getAllUsers();
      for (const u of allUsers) {
        if (u.id !== req.user.claims.sub) {
          const notif = await storage.createNotification({
            userId: u.id,
            type: "task",
            title: task.priority === "crazy" ? "⚠️ משימה דחופה מטורפת!" : "משימה חדשה",
            body: task.title,
            isRead: false,
            refId: String(task.id),
          });
          sendTo(u.id, { type: "notification", notification: notif });
        }
      }
      res.status(201).json(task);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      throw err;
    }
  });

  app.put("/api/tasks/:id", isAuthenticated, async (req: any, res) => {
    try {
      const updates: any = { ...req.body };
      if (updates.status === "in_progress" && !updates.startedAt) {
        updates.startedAt = new Date();
      }
      if (updates.status === "done" && !updates.completedAt) {
        updates.completedAt = new Date();
        updates.startedAt = updates.startedAt || new Date();
        updates.completedBy = req.user.claims.sub;
      }
      const task = await storage.updateTask(Number(req.params.id), updates);
      broadcast({ type: "task_updated", task });

      // Auto-mark order as "served" when all its kitchen tasks are done
      if (updates.status === "done" && task.orderId) {
        try {
          const allOrderTasks = await storage.getTasks();
          const orderTasks = allOrderTasks.filter((t) => t.orderId === task.orderId);
          if (orderTasks.length > 0 && orderTasks.every((t) => t.status === "done")) {
            const updatedOrder = await storage.updateOrder(task.orderId, { status: "served" });
            broadcast({ type: "order_updated", order: updatedOrder });
            broadcast({ type: "kitchen_ready", orderId: task.orderId, tableNumber: updatedOrder.tableNumber });
          }
        } catch (_) {}
      }

      res.json(task);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      throw err;
    }
  });

  app.delete("/api/tasks/:id", isAuthenticated, async (req: any, res) => {
    const id = Number(req.params.id);
    const task = await storage.getTask(id);
    await storage.deleteTask(id);
    await storage.createLog({
      action: "delete_task",
      userId: req.user.claims.sub,
      targetId: String(id),
      details: `מחיקת משימה: "${task?.title ?? id}"`,
    });
    broadcast({ type: "task_deleted", taskId: id });
    res.status(204).send();
  });

  // ===== Task Templates =====
  app.get("/api/templates", isAuthenticated, async (_req, res) => {
    const templates = await storage.getTemplates();
    res.json(templates);
  });

  app.post("/api/templates", isAuthenticated, async (req: any, res) => {
    try {
      const input = insertTaskTemplateSchema.parse({ ...req.body, createdBy: req.user.claims.sub });
      const template = await storage.createTemplate(input);
      res.status(201).json(template);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      throw err;
    }
  });

  app.delete("/api/templates/:id", isAuthenticated, async (req: any, res) => {
    await storage.deleteTemplate(Number(req.params.id));
    res.status(204).send();
  });

  // ===== Orders =====
  app.get("/api/orders", isAuthenticated, async (_req, res) => {
    const allOrders = await storage.getOrders();
    const withItems = await Promise.all(
      allOrders.map(async (order) => ({
        ...order,
        items: await storage.getOrderItems(order.id),
      }))
    );
    res.json(withItems);
  });

  app.post("/api/orders", isAuthenticated, async (req: any, res) => {
    try {
      const { items, ...orderData } = req.body;
      const input = insertOrderSchema.parse({ ...orderData, createdBy: req.user.claims.sub });
      const order = await storage.createOrder(input);
      const savedItems = [];
      if (Array.isArray(items)) {
        for (const item of items) {
          const saved = await storage.addOrderItem({
            orderId: order.id,
            dishName: item.dishName,
            quantity: item.quantity ?? 1,
            notes: item.notes ?? null,
          });
          savedItems.push(saved);
        }
      }
      await storage.createLog({
        action: "create_order",
        userId: req.user.claims.sub,
        targetId: String(order.id),
        details: `הזמנה חדשה לשולחן ${order.tableNumber}`,
      });
      broadcast({ type: "order_created", order: { ...order, items: savedItems } });
      res.status(201).json({ ...order, items: savedItems });
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      throw err;
    }
  });

  app.put("/api/orders/:id", isAuthenticated, async (req: any, res) => {
    try {
      const { items, ...updateData } = req.body;
      const order = await storage.updateOrder(Number(req.params.id), updateData);
      broadcast({ type: "order_updated", order });
      res.json(order);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      throw err;
    }
  });

  app.delete("/api/orders/:id", isAuthenticated, async (req: any, res) => {
    await storage.deleteOrder(Number(req.params.id));
    broadcast({ type: "order_deleted", orderId: Number(req.params.id) });
    res.status(204).send();
  });

  app.post("/api/orders/:id/send-to-kitchen", isAuthenticated, async (req: any, res) => {
    const orderId = Number(req.params.id);
    const order = await storage.getOrder(orderId);
    if (!order) return res.status(404).json({ message: "הזמנה לא נמצאה" });
    const items = await storage.getOrderItems(orderId);
    const createdTasks = [];
    for (const item of items) {
      const task = await storage.createTask({
        title: `${item.dishName}${item.quantity > 1 ? ` x${item.quantity}` : ""} — שולחן ${order.tableNumber}`,
        description: item.notes ?? undefined,
        status: "new",
        priority: "high",
        category: "cook",
        orderId,
        createdBy: req.user.claims.sub,
      });
      await storage.updateOrderItem(item.id, { taskId: task.id });
      broadcast({ type: "task_created", task, priority: task.priority });
      createdTasks.push(task);
    }
    await storage.updateOrder(orderId, { status: "cooking" });
    await storage.createLog({
      action: "send_to_kitchen",
      userId: req.user.claims.sub,
      targetId: String(orderId),
      details: `שולחן ${order.tableNumber} — ${items.length} פריטים נשלחו למטבח`,
    });
    res.json({ success: true, tasks: createdTasks });
  });

  // PATCH /api/order-items/:id — cancel item, change course, update price
  app.patch("/api/order-items/:id", isAuthenticated, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const allowed = ["isCancelled", "cancelReason", "course", "price", "notes", "quantity"];
      const updates: any = {};
      for (const key of allowed) {
        if (req.body[key] !== undefined) updates[key] = req.body[key];
      }
      const item = await storage.updateOrderItem(id, updates);
      broadcast({ type: "order_item_updated", item });
      res.json(item);
    } catch (err) {
      res.status(500).json({ message: "שגיאה בעדכון פריט" });
    }
  });

  // POST /api/orders/:id/add-items — add more items to existing order
  app.post("/api/orders/:id/add-items", isAuthenticated, async (req: any, res) => {
    try {
      const orderId = Number(req.params.id);
      const order = await storage.getOrder(orderId);
      if (!order) return res.status(404).json({ message: "הזמנה לא נמצאה" });
      const { items } = req.body;
      if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ message: "חסרים פריטים" });
      const savedItems = [];
      const createdTasks = [];
      for (const item of items) {
        const saved = await storage.addOrderItem({
          orderId,
          dishName: item.dishName,
          quantity: item.quantity ?? 1,
          notes: item.notes ?? null,
          course: item.course ?? 1,
          price: item.price ?? null,
        });
        savedItems.push(saved);
        // If order is already in kitchen, create task immediately
        if (order.status === "cooking") {
          const task = await storage.createTask({
            title: `${item.dishName}${item.quantity > 1 ? ` x${item.quantity}` : ""} — שולחן ${order.tableNumber}`,
            description: item.notes ?? undefined,
            status: "new",
            priority: "high",
            category: "cook",
            orderId,
            createdBy: req.user.claims.sub,
          });
          await storage.updateOrderItem(saved.id, { taskId: task.id });
          broadcast({ type: "task_created", task, priority: task.priority });
          createdTasks.push(task);
        }
      }
      broadcast({ type: "order_updated", order });
      res.status(201).json({ items: savedItems, tasks: createdTasks });
    } catch (err) {
      res.status(500).json({ message: "שגיאה בהוספת פריטים" });
    }
  });

  // POST /api/orders/:id/waiter-call — expediter calls waiter for a ready order
  app.post("/api/orders/:id/waiter-call", isAuthenticated, async (req: any, res) => {
    try {
      const orderId = Number(req.params.id);
      const order = await storage.getOrder(orderId);
      if (!order) return res.status(404).json({ message: "הזמנה לא נמצאה" });
      broadcast({ type: "waiter_called", orderId, tableNumber: order.tableNumber });
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ message: "שגיאה בשליחת הודעה למלצר" });
    }
  });

  // ===== Messages =====
  app.get("/api/messages/unread-all", isAuthenticated, async (req: any, res) => {
    try {
      const counts = await storage.getUnreadCounts(req.user.claims.sub);
      res.json(counts);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/messages/:userId", isAuthenticated, async (req: any, res) => {
    const me = req.user.claims.sub;
    const conv = await storage.getConversation(me, req.params.userId);
    res.json(conv);
  });

  app.post("/api/messages", isAuthenticated, async (req: any, res) => {
    try {
      const input = insertMessageSchema.parse({ ...req.body, senderId: req.user.claims.sub });
      const message = await storage.createMessage(input);
      sendTo(input.senderId, { type: "new_message", message });
      sendTo(input.receiverId, { type: "new_message", message });
      const sender = await storage.getUser(input.senderId);
      const notif = await storage.createNotification({
        userId: input.receiverId,
        type: "message",
        title: "הודעה חדשה",
        body: `${sender?.firstName ?? "מישהו"}: ${input.text?.slice(0, 40) ?? (input.imageUrl ? "שלח תמונה 📷" : input.audioUrl ? "שלח הקלטה 🎙️" : "הודעה")}`,
        isRead: false,
        refId: input.senderId,
      });
      sendTo(input.receiverId, { type: "notification", notification: notif });
      res.status(201).json(message);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      throw err;
    }
  });

  app.put("/api/messages/:userId/read", isAuthenticated, async (req: any, res) => {
    const me = req.user.claims.sub;
    await storage.markMessagesRead(req.params.userId, me);
    res.json({ success: true });
  });

  app.get("/api/messages/:userId/unread", isAuthenticated, async (req: any, res) => {
    const count = await storage.getUnreadCount(req.user.claims.sub);
    res.json({ count });
  });

  // ===== Notifications =====
  app.get("/api/notifications", isAuthenticated, async (req: any, res) => {
    const notifs = await storage.getNotifications(req.user.claims.sub);
    res.json(notifs);
  });

  app.put("/api/notifications/read", isAuthenticated, async (req: any, res) => {
    await storage.markAllNotificationsRead(req.user.claims.sub);
    res.json({ success: true });
  });

  // ===== Scheduled Announcements =====
  app.get("/api/announcements", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const list = await storage.getAnnouncements();
    res.json(list);
  });

  app.post("/api/announcements", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    try {
      const input = insertAnnouncementSchema.parse({ ...req.body, createdBy: req.user.claims.sub });
      const ann = await storage.createAnnouncement(input);
      await storage.createLog({ action: "create_announcement", userId: req.user.claims.sub, details: `הודעה מתוזמנת: "${ann.title}"` });
      res.status(201).json(ann);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      throw err;
    }
  });

  app.delete("/api/announcements/:id", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    await storage.deleteAnnouncement(Number(req.params.id));
    res.status(204).send();
  });

  // ===== Access Codes =====
  app.get("/api/access-codes", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const codes = await storage.getAccessCodes();
    res.json(codes);
  });

  app.post("/api/access-codes", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    try {
      const input = insertAccessCodeSchema.parse({ ...req.body, createdBy: req.user.claims.sub });
      const code = await storage.createAccessCode(input);
      res.status(201).json(code);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      throw err;
    }
  });

  app.delete("/api/access-codes/:id", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    await storage.deleteAccessCode(Number(req.params.id));
    res.status(204).send();
  });

  // Worker uses access code to get worker role
  app.post("/api/access-codes/use", isAuthenticated, async (req: any, res) => {
    const userId = req.user.claims.sub;
    const { code } = req.body;
    if (!code) return res.status(400).json({ message: "נדרש קוד" });
    const found = await storage.useAccessCode(code, userId);
    if (!found) return res.status(400).json({ message: "קוד לא תקין, פג תוקף, או כבר שומש" });
    await storage.updateUser(userId, { role: "worker" });
    const user = await storage.getUser(userId);
    broadcast({ type: "user_updated", user });
    res.json({ success: true, message: "גישה אושרה!" });
  });

  // ===== Admin PIN =====
  app.post("/api/admin/pin", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const { pin } = req.body;
    if (!pin || pin.length < 4) return res.status(400).json({ message: "קוד PIN חייב להיות לפחות 4 ספרות" });
    await storage.setSetting("admin_pin_hash", hashPin(pin));
    res.json({ success: true });
  });

  app.post("/api/admin/pin/verify", isAuthenticated, async (req: any, res) => {
    const { pin } = req.body;
    const stored = await storage.getSetting("admin_pin_hash");
    if (!stored) return res.json({ valid: true }); // no PIN set yet, always valid
    const valid = hashPin(pin ?? "") === stored;
    res.json({ valid });
  });

  app.get("/api/admin/pin/status", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const stored = await storage.getSetting("admin_pin_hash");
    res.json({ hasPin: !!stored });
  });

  // ===== Admin Routes =====
  app.get("/api/admin/logs", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const logs = await storage.getLogs(200);
    res.json(logs);
  });

  app.post("/api/admin/broadcast", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const { text } = req.body;
    if (!text) return res.status(400).json({ message: "text required" });

    const allUsers = await storage.getAllUsers();
    for (const u of allUsers) {
      if (u.id !== req.user.claims.sub) {
        const notif = await storage.createNotification({
          userId: u.id,
          type: "task",
          title: "הודעה מהמנהל",
          body: text,
          isRead: false,
          refId: null,
        });
        sendTo(u.id, { type: "notification", notification: notif });
        const message = await storage.createMessage({
          senderId: req.user.claims.sub,
          receiverId: u.id,
          text: `📢 [שידור] ${text}`,
          isRead: false,
        });
        sendTo(u.id, { type: "new_message", message });
      }
    }
    await storage.createLog({
      action: "broadcast",
      userId: req.user.claims.sub,
      details: `שידור: "${text.slice(0, 80)}"`,
    });
    broadcast({ type: "broadcast", text, from: req.user.claims.sub });
    res.json({ success: true, recipients: allUsers.length - 1 });
  });

  // ===== Approval System =====
  app.get("/api/admin/pending-users", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const allUsers = await storage.getAllUsers();
    res.json(allUsers.filter((u) => u.approvalStatus === "pending"));
  });

  app.put("/api/admin/users/:userId/approve", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const updated = await storage.updateUser(req.params.userId, { approvalStatus: "approved" });
    broadcast({ type: "user_approved", userId: req.params.userId });
    await storage.createNotification({
      userId: req.params.userId,
      type: "task",
      title: "הגישה שלך אושרה!",
      body: "כעת תוכל להיכנס למערכת",
      isRead: false,
      refId: null,
    });
    sendTo(req.params.userId, { type: "user_approved" });
    res.json(updated);
  });

  app.put("/api/admin/users/:userId/reject", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const updated = await storage.updateUser(req.params.userId, { approvalStatus: "rejected" });
    broadcast({ type: "user_rejected", userId: req.params.userId });
    res.json(updated);
  });

  // ===== Worker Permissions =====
  app.get("/api/permissions", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const perms = await storage.getAllWorkerPermissions();
    res.json(perms);
  });

  app.get("/api/permissions/me", isAuthenticated, async (req: any, res) => {
    const pages = await storage.getWorkerPermissions(req.user.claims.sub);
    res.json({ pages });
  });

  app.put("/api/permissions/:userId", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const { pages } = req.body;
    if (!Array.isArray(pages)) return res.status(400).json({ message: "pages must be array" });
    await storage.setWorkerPermissions(req.params.userId, pages);
    res.json({ success: true });
  });

  // ===== Menu Categories =====
  app.get("/api/menu/categories", isAuthenticated, async (_req, res) => {
    res.json(await storage.getMenuCategories());
  });

  app.post("/api/menu/categories", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const cat = await storage.createMenuCategory(req.body);
    broadcast({ type: "menu_updated" });
    res.json(cat);
  });

  app.put("/api/menu/categories/:id", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const cat = await storage.updateMenuCategory(Number(req.params.id), req.body);
    broadcast({ type: "menu_updated" });
    res.json(cat);
  });

  app.delete("/api/menu/categories/:id", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    await storage.deleteMenuCategory(Number(req.params.id));
    broadcast({ type: "menu_updated" });
    res.json({ success: true });
  });

  // ===== Menu Items =====
  app.get("/api/menu/items", isAuthenticated, async (req: any, res) => {
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : undefined;
    res.json(await storage.getMenuItems(categoryId));
  });

  // Public menu endpoint (no auth — for QR menu)
  app.get("/api/public/menu", async (_req, res) => {
    const [cats, items] = await Promise.all([storage.getMenuCategories(), storage.getMenuItems()]);
    res.json({ categories: cats, items: items.filter((i) => i.isAvailable) });
  });

  app.post("/api/menu/items", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const item = await storage.createMenuItem(req.body);
    broadcast({ type: "menu_updated" });
    res.json(item);
  });

  app.put("/api/menu/items/:id", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const item = await storage.updateMenuItem(Number(req.params.id), req.body);
    broadcast({ type: "menu_updated" });
    res.json(item);
  });

  app.delete("/api/menu/items/:id", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    await storage.deleteMenuItem(Number(req.params.id));
    broadcast({ type: "menu_updated" });
    res.json({ success: true });
  });

  // ===== Suppliers =====
  app.get("/api/suppliers", isAuthenticated, async (_req, res) => {
    res.json(await storage.getSuppliers());
  });

  app.post("/api/suppliers", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    res.json(await storage.createSupplier(req.body));
  });

  app.put("/api/suppliers/:id", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    res.json(await storage.updateSupplier(Number(req.params.id), req.body));
  });

  app.delete("/api/suppliers/:id", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    await storage.deleteSupplier(Number(req.params.id));
    res.json({ success: true });
  });

  // ===== Inventory =====
  app.get("/api/inventory", isAuthenticated, async (_req, res) => {
    res.json(await storage.getInventory());
  });

  app.post("/api/inventory", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const item = await storage.createInventoryItem(req.body);
    broadcast({ type: "inventory_updated" });
    res.json(item);
  });

  app.put("/api/inventory/:id", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const item = await storage.updateInventoryItem(Number(req.params.id), req.body);
    broadcast({ type: "inventory_updated" });
    res.json(item);
  });

  app.delete("/api/inventory/:id", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    await storage.deleteInventoryItem(Number(req.params.id));
    broadcast({ type: "inventory_updated" });
    res.json({ success: true });
  });

  app.get("/api/inventory/transactions", isAuthenticated, async (req: any, res) => {
    const inventoryId = req.query.inventoryId ? Number(req.query.inventoryId) : undefined;
    res.json(await storage.getInventoryTransactions(inventoryId));
  });

  app.post("/api/inventory/transactions", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const tx = await storage.createInventoryTransaction({ ...req.body, createdBy: req.user.claims.sub });
    broadcast({ type: "inventory_updated" });
    res.json(tx);
  });

  // ===== Shifts =====
  app.get("/api/shifts", isAuthenticated, async (_req, res) => {
    res.json(await storage.getShifts());
  });

  app.post("/api/shifts", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const shift = await storage.createShift({ ...req.body, createdBy: req.user.claims.sub });
    broadcast({ type: "shifts_updated" });
    res.json(shift);
  });

  app.put("/api/shifts/:id", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const shift = await storage.updateShift(Number(req.params.id), req.body);
    broadcast({ type: "shifts_updated" });
    res.json(shift);
  });

  app.delete("/api/shifts/:id", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    await storage.deleteShift(Number(req.params.id));
    broadcast({ type: "shifts_updated" });
    res.json({ success: true });
  });

  // ===== Attendance =====
  app.get("/api/attendance", isAuthenticated, async (req: any, res) => {
    const userId = (req.query.userId as string) || undefined;
    const date = (req.query.date as string) || undefined;
    res.json(await storage.getAttendance(userId, date));
  });

  app.post("/api/attendance/clock-in", isAuthenticated, async (req: any, res) => {
    const userId = req.user.claims.sub;
    const today = new Date().toISOString().slice(0, 10);
    const existing = await storage.getAttendance(userId, today);
    if (existing.length > 0 && !existing[existing.length - 1].clockOut) {
      return res.status(400).json({ message: "כבר נרשמת כניסה היום" });
    }
    const record = await storage.clockIn(userId, today);
    broadcast({ type: "attendance_updated" });
    res.json(record);
  });

  app.post("/api/attendance/clock-out", isAuthenticated, async (req: any, res) => {
    const userId = req.user.claims.sub;
    const today = new Date().toISOString().slice(0, 10);
    const records = await storage.getAttendance(userId, today);
    const open = records.find((r) => !r.clockOut);
    if (!open) return res.status(400).json({ message: "לא נמצאה כניסה פתוחה" });
    const record = await storage.clockOut(open.id);
    broadcast({ type: "attendance_updated" });
    res.json(record);
  });

  app.post("/api/attendance", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    res.json(await storage.createAttendance(req.body));
  });

  // ===== POS Orders (Cashier) =====
  app.get("/api/pos/orders", isAuthenticated, async (_req, res) => {
    res.json(await storage.getPosOrders());
  });

  app.post("/api/pos/orders", isAuthenticated, async (req: any, res) => {
    const order = await storage.createPosOrder({ ...req.body, createdBy: req.user.claims.sub });
    broadcast({ type: "pos_updated" });
    res.json(order);
  });

  app.put("/api/pos/orders/:id", isAuthenticated, async (req: any, res) => {
    const order = await storage.updatePosOrder(Number(req.params.id), req.body);
    broadcast({ type: "pos_updated" });
    res.json(order);
  });

  app.delete("/api/pos/orders/:id", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    await storage.deletePosOrder(Number(req.params.id));
    res.json({ success: true });
  });

  // ===== Maintenance Logs =====
  app.get("/api/maintenance", isAuthenticated, async (_req, res) => {
    res.json(await storage.getMaintenanceLogs());
  });

  app.post("/api/maintenance", isAuthenticated, async (req: any, res) => {
    const log = await storage.createMaintenanceLog({ ...req.body, createdBy: req.user.claims.sub });
    broadcast({ type: "maintenance_updated" });
    res.json(log);
  });

  app.put("/api/maintenance/:id", isAuthenticated, async (req: any, res) => {
    const log = await storage.updateMaintenanceLog(Number(req.params.id), req.body);
    broadcast({ type: "maintenance_updated" });
    res.json(log);
  });

  app.delete("/api/maintenance/:id", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    await storage.deleteMaintenanceLog(Number(req.params.id));
    res.json({ success: true });
  });

  // ===== Reports / BI =====
  app.get("/api/reports/summary", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const [allPosOrders, allTasks, allUsers, allInventory] = await Promise.all([
      storage.getPosOrders(),
      storage.getTasks(),
      storage.getAllUsers(),
      storage.getInventory(),
    ]);
    const paid = allPosOrders.filter((o) => o.status === "paid");
    const totalRevenue = paid.reduce((sum, o) => sum + o.total, 0);
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayRevenue = paid.filter((o) => o.createdAt?.toISOString().slice(0, 10) === todayStr).reduce((sum, o) => sum + o.total, 0);
    const lowStock = allInventory.filter((i) => i.quantity <= i.minQuantity);
    res.json({
      totalRevenue,
      todayRevenue,
      totalOrders: paid.length,
      todayOrders: paid.filter((o) => o.createdAt?.toISOString().slice(0, 10) === todayStr).length,
      tasksDone: allTasks.filter((t) => t.status === "done").length,
      activeWorkers: allUsers.filter((u) => u.isOnline).length,
      lowStockCount: lowStock.length,
      lowStockItems: lowStock.slice(0, 5),
    });
  });

  // ===== Camera Feeds =====
  app.get("/api/cameras", isAuthenticated, async (_req, res) => {
    const feeds = await storage.getCameraFeeds();
    res.json(feeds);
  });

  app.post("/api/cameras", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const feed = await storage.createCameraFeed(req.body);
    broadcast({ type: "cameras_updated" });
    res.json(feed);
  });

  app.put("/api/cameras/:id", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    const feed = await storage.updateCameraFeed(Number(req.params.id), req.body);
    broadcast({ type: "cameras_updated" });
    res.json(feed);
  });

  app.delete("/api/cameras/:id", isAuthenticated, async (req: any, res) => {
    const currentUser = await storage.getUser(req.user.claims.sub);
    if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
    await storage.deleteCameraFeed(Number(req.params.id));
    broadcast({ type: "cameras_updated" });
    res.json({ ok: true });
  });

  // ===== Camera Alerts =====
  app.get("/api/cameras/alerts", isAuthenticated, async (req: any, res) => {
    const limit = Number(req.query.limit) || 50;
    const alerts = await storage.getCameraAlerts(limit);
    res.json(alerts);
  });

  app.put("/api/cameras/alerts/:id", isAuthenticated, async (req: any, res) => {
    const alert = await storage.updateCameraAlert(Number(req.params.id), req.body);
    res.json(alert);
  });

  // ===== AI Camera Analysis =====
  app.post("/api/cameras/analyze", isAuthenticated, async (req: any, res) => {
    try {
      const { imageData, cameraId, cameraName } = req.body;
      if (!imageData) return res.status(400).json({ message: "imageData required" });

      const OpenAI = (await import("openai")).default;
      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      const prompt = `אתה מערכת ניטור חכמה למסעדה. נתח את תמונת המצלמה הבאה ודווח על כל בעיה, סיכון או חריגה שאתה רואה.

בדוק:
1. בטיחות - נפילות, מכשולים, שריפה, עשן, גז
2. ניקיון - לכלוך, שפיכות, חוסר היגיינה
3. ציוד - ציוד שבור, דלתות פתוחות, נורות שרופות
4. התנהגות עובדים - עובדים לא במקומם, חוסר פעילות חשוד
5. לקוחות - עומס, בעיות, מצבי חירום

ענה בדיוק בפורמט JSON הבא:
{
  "alerts": [
    {
      "alertType": "safety|cleanliness|maintenance|behavior|equipment|other",
      "severity": "low|medium|high|critical",
      "title": "כותרת קצרה בעברית",
      "description": "תיאור מפורט בעברית"
    }
  ],
  "overallStatus": "ok|warning|critical",
  "summary": "סיכום קצר של מה שנראה בתמונה"
}

אם הכל תקין, החזר alerts: [] ו-overallStatus: "ok".`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              {
                type: "image_url",
                image_url: {
                  url: imageData.startsWith("data:") ? imageData : `data:image/jpeg;base64,${imageData}`,
                  detail: "high",
                },
              },
            ],
          },
        ],
        max_completion_tokens: 1000,
        response_format: { type: "json_object" },
      });

      const content = response.choices[0]?.message?.content || "{}";
      let result: any;
      try {
        result = JSON.parse(content);
      } catch {
        return res.status(500).json({ message: "ניתוח AI נכשל — תגובה לא תקינה מהמודל" });
      }

      // Save alerts to DB
      const savedAlerts = [];
      if (result.alerts && Array.isArray(result.alerts)) {
        for (const alertData of result.alerts) {
          const saved = await storage.createCameraAlert({
            cameraId: cameraId || null,
            cameraName: cameraName || "מצלמה לא ידועה",
            alertType: alertData.alertType || "other",
            severity: alertData.severity || "medium",
            title: alertData.title || "התראה",
            description: alertData.description || "",
            imageData: imageData.length < 100000 ? imageData : null, // only store small thumbnails
            isRead: false,
            isResolved: false,
          });
          savedAlerts.push(saved);
        }
      }

      // Broadcast if there are high/critical alerts
      const hasUrgent = result.alerts?.some((a: any) => a.severity === "critical" || a.severity === "high");
      if (hasUrgent) {
        broadcast({ type: "camera_alert", alerts: savedAlerts });
      }

      res.json({
        ...result,
        savedAlerts,
      });
    } catch (err: any) {
      console.error("Camera AI analysis error:", err);
      res.status(500).json({ message: "שגיאה בניתוח תמונה", error: err.message });
    }
  });

  // ===== Supplier Orders =====
  app.get("/api/supplier-orders", isAuthenticated, async (req, res) => {
    try {
      const orders = await db.select().from(supplierOrders).orderBy(desc(supplierOrders.createdAt)).limit(100);
      const items = await db.select().from(supplierOrderItems);
      const result = orders.map((o) => ({ ...o, items: items.filter((i) => i.orderId === o.id) }));
      res.json(result);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/supplier-orders", isAuthenticated, async (req, res) => {
    try {
      const { items: orderItems, ...orderData } = req.body;
      const [order] = await db.insert(supplierOrders).values({
        ...orderData,
        createdBy: (req as any).user?.claims?.sub,
      }).returning();
      if (orderItems?.length) {
        await db.insert(supplierOrderItems).values(
          orderItems.map((i: any) => ({ ...i, orderId: order.id }))
        );
      }
      res.json(order);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.patch("/api/supplier-orders/:id", isAuthenticated, async (req, res) => {
    try {
      const id = parseInt(req.params.id as string);
      const updates: any = { ...req.body };
      if (updates.status === "received" && !updates.receivedAt) updates.receivedAt = new Date();
      const [updated] = await db.update(supplierOrders).set(updates).where(eq(supplierOrders.id, id)).returning();
      res.json(updated);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.delete("/api/supplier-orders/:id", isAuthenticated, async (req, res) => {
    try {
      const id = parseInt(req.params.id as string);
      await db.delete(supplierOrders).where(eq(supplierOrders.id, id));
      res.json({ ok: true });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  // ===== Restaurant Tables (Floor Plan) =====
  app.get("/api/restaurant-tables", isAuthenticated, async (_req, res) => {
    try {
      const tables = await storage.getRestaurantTables();
      res.json(tables);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.put("/api/restaurant-tables", isAuthenticated, async (req: any, res) => {
    try {
      const currentUser = await storage.getUser(req.user.claims.sub);
      if (!isAdmin(currentUser)) return res.status(403).json({ message: "Forbidden" });
      const tables = req.body;
      if (!Array.isArray(tables)) return res.status(400).json({ message: "Expected array" });
      const saved = await storage.saveRestaurantLayout(tables);
      res.json(saved);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  // ===== Seed =====
  await seedDatabase();

  return httpServer;
}

async function seedDatabase() {
  // Seed menu categories and items
  const existingCats = await storage.getMenuCategories();
  if (existingCats.length === 0) {
    const appetizers = await storage.createMenuCategory({ name: "מנות ראשונות", icon: "salad", sortOrder: 1 });
    const mains = await storage.createMenuCategory({ name: "מנות עיקריות", icon: "utensils", sortOrder: 2 });
    const drinks = await storage.createMenuCategory({ name: "משקאות", icon: "coffee", sortOrder: 3 });
    const desserts = await storage.createMenuCategory({ name: "קינוחים", icon: "cake", sortOrder: 4 });
    await storage.createMenuItem({ categoryId: appetizers.id, name: "סלט ירקות", description: "ירקות טריים עם שמן זית ולימון", price: 3900, cost: 1200, preparationTime: 5, isAvailable: true, sortOrder: 1 });
    await storage.createMenuItem({ categoryId: appetizers.id, name: "מרק ירקות", description: "מרק בית עם לחם", price: 4200, cost: 800, preparationTime: 8, isAvailable: true, sortOrder: 2 });
    await storage.createMenuItem({ categoryId: mains.id, name: "שניצל עוף", description: "שניצל פריך עם פירה וירקות", price: 7900, cost: 2500, preparationTime: 15, isAvailable: true, sortOrder: 1 });
    await storage.createMenuItem({ categoryId: mains.id, name: "דג ים נורבגי", description: "פילה סלמון עם לימון וצלפים", price: 9900, cost: 4000, preparationTime: 20, isAvailable: true, sortOrder: 2 });
    await storage.createMenuItem({ categoryId: mains.id, name: "פסטה ארבע גבינות", description: "פסטה אל דנטה עם רוטב גבינות", price: 6800, cost: 1800, preparationTime: 12, isAvailable: true, sortOrder: 3 });
    await storage.createMenuItem({ categoryId: drinks.id, name: "מיץ תפוזים טרי", description: "מיץ סחוט טרי", price: 1800, cost: 400, preparationTime: 3, isAvailable: true, sortOrder: 1 });
    await storage.createMenuItem({ categoryId: drinks.id, name: "קפה אמריקנו", description: "קפה שחור", price: 1200, cost: 200, preparationTime: 2, isAvailable: true, sortOrder: 2 });
    await storage.createMenuItem({ categoryId: desserts.id, name: "פנקוטה וניל", description: "קרם איטלקי עם רוטב פירות יער", price: 3200, cost: 900, preparationTime: 2, isAvailable: true, sortOrder: 1 });
  }

  // Seed inventory items
  const existingInv = await storage.getInventory();
  if (existingInv.length === 0) {
    await storage.createInventoryItem({ name: "עגבניות", unit: "ק\"ג", quantity: 12, minQuantity: 5, category: "ירקות", costPerUnit: 500 });
    await storage.createInventoryItem({ name: "שמן זית", unit: "ליטר", quantity: 8, minQuantity: 3, category: "שמנים", costPerUnit: 2500 });
    await storage.createInventoryItem({ name: "חזה עוף", unit: "ק\"ג", quantity: 6, minQuantity: 8, category: "בשר", costPerUnit: 4500 });
    await storage.createInventoryItem({ name: "קמח", unit: "ק\"ג", quantity: 20, minQuantity: 5, category: "יבשים", costPerUnit: 300 });
    await storage.createInventoryItem({ name: "חמאה", unit: "ק\"ג", quantity: 2, minQuantity: 3, category: "מוצרי חלב", costPerUnit: 3500 });
    await storage.createInventoryItem({ name: "ביצים", unit: "יח'", quantity: 48, minQuantity: 24, category: "ביצים", costPerUnit: 120 });
  }

  // Seed existing tasks
  const existingTasks = await storage.getTasks();
  if (existingTasks.length === 0) {
    await storage.createTask({ title: "לקצוץ ירקות לסלט", description: "עגבניות, מלפפונים, בצל וגמבה דק דק", status: "new", priority: "high", category: "prep", timeEstimate: 15 });
    const t2 = await storage.createTask({ title: "להכין רוטב סודי", description: "מיונז, חרדל וקצת שום מרוסק", status: "in_progress", priority: "crazy", category: "cook", timeEstimate: 5 });
    await storage.updateTask(t2.id, { startedAt: new Date() });
    await storage.createTask({ title: "לשטוף את הסירים הגדולים", description: "לא לשכוח את הסיר של האורז ואת המחבת", status: "new", priority: "medium", category: "clean", timeEstimate: 20 });
    const t4 = await storage.createTask({ title: "להכין בצק לפיצה", description: "לישה של 10 דקות לפחות", status: "done", priority: "high", category: "cook", timeEstimate: 30 });
    await storage.updateTask(t4.id, { startedAt: new Date(Date.now() - 3600000), completedAt: new Date() });
  }

  // Seed restaurant tables (default layout 4×5 grid)
  const existingTables = await storage.getRestaurantTables();
  if (existingTables.length === 0) {
    const defaultTables = [];
    const cols = 4;
    for (let i = 1; i <= 20; i++) {
      const col = (i - 1) % cols;
      const row = Math.floor((i - 1) / cols);
      defaultTables.push({
        number: i,
        seats: 4,
        x: 5 + col * 23,
        y: 5 + row * 18,
        width: 18,
        height: 14,
        shape: "rect" as const,
        label: null,
      });
    }
    await storage.saveRestaurantLayout(defaultTables);
  }
}
