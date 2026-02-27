import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useNotifications, useMarkAllRead } from "@/hooks/use-notifications";
import { useUsers } from "@/hooks/use-users";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  SidebarHeader, SidebarFooter,
} from "@/components/ui/sidebar";
import {
  ChefHat, LayoutDashboard, MessageCircle, ShieldCheck,
  Bell, LogOut, Circle, Flame, ClipboardList,
} from "lucide-react";
import type { User } from "@shared/schema";

function getInitials(u: User) {
  return `${u.firstName?.[0] ?? ""}${u.lastName?.[0] ?? ""}`.toUpperCase() || "?";
}

function getDisplayName(u: User) {
  if (u.firstName || u.lastName) return `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim();
  return u.email ?? "משתמש";
}

const navItems = [
  { href: "/", label: "לוח מטבח", icon: LayoutDashboard },
  { href: "/orders", label: "הזמנות", icon: ClipboardList },
  { href: "/chat", label: "צ'אט", icon: MessageCircle },
];

const adminItems = [
  { href: "/admin", label: "פאנל מנהל", icon: ShieldCheck },
];

export function AppSidebar() {
  const { user, logout } = useAuth();
  const [location] = useLocation();
  const { data: notifications } = useNotifications();
  const markAllRead = useMarkAllRead();
  const { data: users } = useUsers();

  const unread = notifications?.filter((n) => !n.isRead).length ?? 0;
  const onlineCount = users?.filter((u) => u.id !== user?.id && u.isOnline).length ?? 0;

  return (
    <Sidebar>
      {/* Header */}
      <SidebarHeader className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center">
            <ChefHat className="w-6 h-6 text-primary" />
          </div>
          <div>
            <div className="font-black text-sidebar-foreground text-base leading-tight">מטבח PRO</div>
            <div className="text-xs text-sidebar-foreground/50 flex items-center gap-1">
              <Flame className="w-3 h-3 text-primary" /> סרוויס פעיל
            </div>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        {/* Online badge */}
        {onlineCount > 0 && (
          <div className="px-4 pt-3">
            <div className="flex items-center gap-2 text-xs text-emerald-400">
              <Circle className="w-2 h-2 fill-emerald-500 text-emerald-500" />
              {onlineCount} עובדים מחוברים
            </div>
          </div>
        )}

        {/* Main nav */}
        <SidebarGroup>
          <SidebarGroupLabel>ניווט ראשי</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild
                    isActive={location === item.href}
                    data-testid={`nav-${item.label}`}
                  >
                    <Link href={item.href} className="flex items-center gap-2">
                      <item.icon className="w-4 h-4" />
                      <span>{item.label}</span>
                      {item.label === "צ'אט" && unread > 0 && (
                        <Badge className="ml-auto bg-primary text-primary-foreground text-xs px-1.5 py-0">
                          {unread}
                        </Badge>
                      )}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Admin nav */}
        {(user as any)?.role === "admin" && (
          <SidebarGroup>
            <SidebarGroupLabel>ניהול</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {adminItems.map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton asChild isActive={location === item.href}>
                      <Link href={item.href} className="flex items-center gap-2">
                        <item.icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {/* Notifications */}
        <SidebarGroup>
          <SidebarGroupContent>
            <Popover>
              <PopoverTrigger asChild>
                <button
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-md hover-elevate text-sidebar-foreground/80 text-sm font-medium relative"
                  onClick={() => { if (unread > 0) markAllRead.mutate(); }}
                  data-testid="button-notifications"
                >
                  <Bell className="w-4 h-4" />
                  <span>התראות</span>
                  {unread > 0 && (
                    <Badge className="ml-auto bg-destructive text-destructive-foreground text-xs px-1.5 py-0">
                      {unread}
                    </Badge>
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent
                className="w-80 bg-popover border-popover-border p-0 max-h-80 overflow-y-auto"
                side="left"
                align="start"
              >
                <div className="p-3 border-b border-border font-bold text-sm text-foreground">
                  התראות {unread > 0 && `(${unread} חדשות)`}
                </div>
                {notifications?.length === 0 ? (
                  <div className="p-6 text-center text-muted-foreground text-sm">אין התראות</div>
                ) : (
                  notifications?.map((n) => (
                    <div
                      key={n.id}
                      className={`p-3 border-b border-border/50 text-sm ${!n.isRead ? "bg-primary/5" : ""}`}
                    >
                      <div className="font-semibold text-foreground">{n.title}</div>
                      {n.body && <div className="text-muted-foreground text-xs mt-0.5 line-clamp-2">{n.body}</div>}
                    </div>
                  ))
                )}
              </PopoverContent>
            </Popover>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      {/* Footer - User */}
      <SidebarFooter className="p-3 border-t border-sidebar-border">
        {user && (
          <div className="flex items-center gap-3">
            <Avatar className="w-9 h-9 shrink-0">
              <AvatarImage src={(user as any).profileImageUrl ?? undefined} />
              <AvatarFallback className="bg-primary/20 text-primary text-sm font-bold">
                {getInitials(user as any)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-sidebar-foreground truncate">
                {getDisplayName(user as any)}
              </div>
              <div className="text-xs text-sidebar-foreground/50">
                {(user as any).role === "admin" ? "מנהל" : "עובד"}
              </div>
            </div>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => logout()}
              className="shrink-0 text-sidebar-foreground/60"
              data-testid="button-logout"
            >
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
