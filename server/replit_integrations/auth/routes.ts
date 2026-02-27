import type { Express } from "express";
import { authStorage } from "./storage";
import { isAuthenticated } from "./replitAuth";
import { storage } from "../../storage";

// Register auth-specific routes
export function registerAuthRoutes(app: Express): void {
  // Get current authenticated user
  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await authStorage.getUser(userId);
      if (!user) return res.status(404).json({ message: "User not found" });

      // On first login of a new pending user, notify all admins via DB notifications
      if (req.user.isNewUser && user.approvalStatus === "pending") {
        req.user.isNewUser = false;
        const allUsers = await storage.getAllUsers();
        const admins = allUsers.filter((u) => u.role === "admin");
        const displayName = user.firstName || user.email || "משתמש חדש";
        for (const admin of admins) {
          await storage.createNotification({
            userId: admin.id,
            type: "task",
            title: "משתמש חדש ממתין לאישור",
            body: `${displayName} ביקש גישה למערכת`,
            isRead: false,
            refId: userId,
          });
        }
      }

      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });
}
