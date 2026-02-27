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
} from "@shared/schema";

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
    const { firstName, lastName, profileImageUrl } = req.body;
    const updated = await storage.updateUser(userId, { firstName, lastName, profileImageUrl });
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

  // ===== Messages =====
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
        body: `${sender?.firstName ?? "מישהו"}: ${input.text?.slice(0, 40) ?? "שלח תמונה"}`,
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

  // ===== Seed =====
  await seedDatabase();

  return httpServer;
}

async function seedDatabase() {
  const existingTasks = await storage.getTasks();
  if (existingTasks.length === 0) {
    await storage.createTask({ title: "לקצוץ ירקות לסלט", description: "עגבניות, מלפפונים, בצל וגמבה דק דק", status: "new", priority: "high", category: "prep", timeEstimate: 15 });
    await storage.createTask({ title: "להכין רוטב סודי", description: "מיונז, חרדל וקצת שום מרוסק", status: "in_progress", priority: "crazy", category: "cook", timeEstimate: 5, startedAt: new Date() });
    await storage.createTask({ title: "לשטוף את הסירים הגדולים", description: "לא לשכוח את הסיר של האורז ואת המחבת", status: "new", priority: "medium", category: "clean", timeEstimate: 20 });
    await storage.createTask({ title: "להכין בצק לפיצה", description: "לישה של 10 דקות לפחות", status: "done", priority: "high", category: "cook", timeEstimate: 30, startedAt: new Date(Date.now() - 3600000), completedAt: new Date() });
  }
}
