import { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useNotifications, useMarkAllRead } from "@/hooks/use-notifications";
import { useUsers } from "@/hooks/use-users";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  SidebarHeader, SidebarFooter, useSidebar,
} from "@/components/ui/sidebar";
import {
  LayoutDashboard, MessageCircle, ShieldCheck,
  Bell, LogOut, Circle, Flame, ClipboardList, UserCircle, Camera, Save, Download,
  ClipboardCheck, X, ChevronLeft, Utensils, Clock, Package, ShoppingCart,
  Wrench, BarChart3, Video, ChefHat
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
  { href: "/",                 label: "לוח משימות",    icon: LayoutDashboard, pageKey: "dashboard" },
  { href: "/kitchen-orders",   label: "הזמנות מטבח",  icon: ChefHat,         pageKey: "kitchen-orders" },
  { href: "/orders",           label: "הזמנות שולחן", icon: ClipboardList,   pageKey: "orders" },
  { href: "/waiter",           label: "מסך מלצר",     icon: Utensils,        pageKey: "waiter" },
  { href: "/pos",        label: "קופה",        icon: ShoppingCart,    pageKey: "pos" },
  { href: "/menu",       label: "תפריט",       icon: Utensils,        pageKey: "menu" },
  { href: "/inventory",  label: "מלאי",        icon: Package,         pageKey: "inventory" },
  { href: "/shifts",     label: "משמרות",      icon: Clock,           pageKey: "shifts" },
  { href: "/maintenance",label: "תחזוקה",      icon: Wrench,          pageKey: "maintenance" },
  { href: "/cameras",    label: "מצלמות",      icon: Video,           pageKey: "cameras" },
  { href: "/chat",       label: "צ'אט",        icon: MessageCircle,   pageKey: "chat" },
];

const adminItems = [
  { href: "/reports", label: "דוחות", icon: BarChart3 },
  { href: "/admin",   label: "פאנל מנהל", icon: ShieldCheck },
];

function ProfileModal({ open, onClose, user }: { open: boolean; onClose: () => void; user: User }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [firstName, setFirstName] = useState(user.firstName ?? "");
  const [lastName, setLastName] = useState(user.lastName ?? "");
  const [preview, setPreview] = useState<string | null>(user.profileImageUrl ?? null);
  const [imageData, setImageData] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: () => apiRequest("PUT", "/api/profile", {
      firstName: firstName.trim() || null,
      lastName: lastName.trim() || null,
      profileImageUrl: imageData ?? preview,
    }),
    onSuccess: async (res) => {
      const updated = await res.json();
      qc.setQueryData(["/api/auth/user"], updated);
      qc.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "פרופיל עודכן בהצלחה!" });
      onClose();
    },
    onError: () => toast({ title: "שגיאה בשמירת פרופיל", variant: "destructive" }),
  });

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const MAX = 400;
      const scale = Math.min(1, MAX / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      const result = canvas.toDataURL("image/jpeg", 0.85);
      setPreview(result);
      setImageData(result);
    };
    img.src = objectUrl;
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-card border-card-border text-foreground max-w-sm" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserCircle className="w-5 h-5 text-primary" /> עריכת פרופיל
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex flex-col items-center gap-2">
            <div className="relative">
              <Avatar className="w-20 h-20">
                <AvatarImage src={preview ?? undefined} />
                <AvatarFallback className="bg-primary/20 text-primary text-2xl font-bold">
                  {getInitials(user)}
                </AvatarFallback>
              </Avatar>
              <button
                onClick={() => fileRef.current?.click()}
                className="absolute bottom-0 left-0 w-6 h-6 rounded-full bg-primary flex items-center justify-center border-2 border-card"
                data-testid="button-upload-photo"
              >
                <Camera className="w-3 h-3 text-primary-foreground" />
              </button>
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
            <p className="text-xs text-muted-foreground">לחץ על המצלמה להחלפת תמונה</p>
          </div>

          <div>
            <Label className="text-xs text-muted-foreground mb-1 block">שם פרטי</Label>
            <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="שם פרטי" className="bg-background border-input" data-testid="input-profile-firstname" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground mb-1 block">שם משפחה</Label>
            <Input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="שם משפחה" className="bg-background border-input" data-testid="input-profile-lastname" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground mb-1 block">אימייל</Label>
            <Input value={user.email ?? ""} disabled className="bg-muted/30 border-input opacity-60" />
          </div>

          <Button className="w-full bg-primary text-primary-foreground" disabled={saveMutation.isPending} onClick={() => saveMutation.mutate()} data-testid="button-save-profile">
            <Save className="w-4 h-4 ml-1" />
            {saveMutation.isPending ? "שומר..." : "שמור שינויים"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function NotificationsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: notifications } = useNotifications();
  const markAllRead = useMarkAllRead();
  const [, navigate] = useLocation();
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (open && notifications?.some((n) => !n.isRead)) {
      markAllRead.mutate();
    }
    if (!open) setShowAll(false);
  }, [open]);

  const handleNotifClick = (type: string, refId: string | null) => {
    onClose();
    if (type === "task") navigate("/");
    else if (type === "message") navigate("/chat");
    else navigate("/");
  };

  const allNotifs = notifications ?? [];
  const unreadNotifs = allNotifs.filter((n) => !n.isRead);
  const displayed = showAll ? allNotifs : unreadNotifs;
  const unreadCount = unreadNotifs.length;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent
        className="bg-card border-card-border p-0 max-w-sm w-[calc(100vw-32px)] sm:w-96 max-h-[80vh] flex flex-col overflow-hidden"
        dir="rtl"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-primary" />
            <span className="font-bold text-sm text-foreground">התראות</span>
            {unreadCount > 0 && (
              <Badge className="bg-destructive/20 text-destructive border-destructive/30 text-xs px-1.5 py-0">
                {unreadCount} חדשות
              </Badge>
            )}
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto divide-y divide-border/40">
          {displayed.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-14 text-muted-foreground">
              <Bell className="w-10 h-10 opacity-15" />
              <span className="text-sm font-medium">אין התראות חדשות</span>
              {allNotifs.length > 0 && !showAll && (
                <button
                  onClick={() => setShowAll(true)}
                  className="text-xs text-primary hover:underline mt-1"
                >
                  הצג היסטוריה ({allNotifs.length})
                </button>
              )}
            </div>
          ) : (
            displayed.map((n) => {
              const isTask = n.type === "task";
              return (
                <button
                  key={n.id}
                  onClick={() => handleNotifClick(n.type, n.refId)}
                  className={`w-full text-right flex items-start gap-3 px-4 py-3.5 transition-colors active:scale-[0.99]
                    ${!n.isRead ? "bg-primary/5" : "opacity-60"}
                    hover:bg-muted/10`}
                  data-testid={`notification-item-${n.id}`}
                >
                  <div className={`mt-0.5 w-8 h-8 rounded-full flex items-center justify-center shrink-0
                    ${isTask ? "bg-primary/15" : "bg-blue-500/15"}`}>
                    {isTask
                      ? <ClipboardCheck className="w-4 h-4 text-primary" />
                      : <MessageCircle className="w-4 h-4 text-blue-400" />
                    }
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <span className={`text-sm font-semibold leading-snug ${!n.isRead ? "text-foreground" : "text-muted-foreground"}`}>
                        {n.title}
                      </span>
                      {!n.isRead && <span className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1.5" />}
                    </div>
                    {n.body && (
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">{n.body}</p>
                    )}
                    <div className="flex items-center justify-between mt-1.5">
                      <span className="text-[11px] text-muted-foreground/60">
                        {n.createdAt ? new Date(n.createdAt).toLocaleString("he-IL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : ""}
                      </span>
                      <span className="text-[11px] text-primary/70 flex items-center gap-0.5">
                        {isTask ? "לוח מטבח" : "צ'אט"} <ChevronLeft className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 border-t border-border bg-muted/5 shrink-0 flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            {unreadCount > 0 ? `${unreadCount} לא נצפו` : "הכל נצפה"}
          </span>
          {allNotifs.length > 0 && (
            <button
              onClick={() => setShowAll((v) => !v)}
              className="text-xs text-primary hover:underline"
            >
              {showAll ? "הסתר ישנות" : `הצג הכל (${allNotifs.length})`}
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function AppSidebar() {
  const { user, logout } = useAuth();
  const [location] = useLocation();
  const { setOpenMobile } = useSidebar();
  const { data: notifications } = useNotifications();
  const { data: users } = useUsers();
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const isAdmin = (user as any)?.role === "admin";
  const { data: permData } = useQuery<{ pages: string[] }>({
    queryKey: ["/api/permissions/me"],
    enabled: !!user && !isAdmin,
  });
  const allPages = ["dashboard", "kitchen-orders", "orders", "pos", "menu", "inventory", "shifts", "maintenance", "cameras", "chat", "waiter"];
  const allowedPages = isAdmin ? allPages : (permData?.pages ?? ["dashboard", "kitchen-orders", "orders", "chat", "waiter"]);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", () => { setIsInstalled(true); setInstallPrompt(null); });
    if (window.matchMedia("(display-mode: standalone)").matches) setIsInstalled(true);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const result = await installPrompt.userChoice;
    if (result.outcome === "accepted") { setInstallPrompt(null); setIsInstalled(true); }
  };

  const unread = notifications?.filter((n) => !n.isRead).length ?? 0;
  const onlineCount = users?.filter((u) => u.id !== user?.id && u.isOnline).length ?? 0;

  return (
    <>
      <Sidebar>
        {/* Header — Luciana Logo */}
        <SidebarHeader className="p-0 border-b border-sidebar-border">
          <div className="flex items-center gap-3 px-4 py-3">
            <div className="w-10 h-10 rounded-xl overflow-hidden border border-primary/30 shrink-0 bg-black/20">
              <img src="/luciana-icon.png" alt="Luciana" className="w-full h-full object-cover" />
            </div>
            <div>
              <div className="font-black text-sidebar-foreground text-base leading-tight tracking-wide">
                Luciana <span className="text-primary text-xs font-semibold">Kitchen</span>
              </div>
              <div className="text-xs text-sidebar-foreground/50 flex items-center gap-1 mt-0.5">
                <Flame className="w-3 h-3 text-primary" />
                <span>סרוויס פעיל</span>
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
          <SidebarGroup className="py-2">
            <SidebarGroupLabel className="px-3 text-[11px] font-semibold tracking-wider text-sidebar-foreground/40 uppercase mb-1">
              ניווט ראשי
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <div className="flex flex-col gap-0.5 px-2">
                {navItems.filter((item) => allowedPages.includes(item.pageKey)).map((item) => {
                  const active = location === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpenMobile(false)}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                        active
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent"
                      }`}
                      data-testid={`nav-${item.label}`}
                    >
                      <item.icon className={`w-4 h-4 shrink-0 ${active ? "text-primary-foreground" : ""}`} />
                      <span className="flex-1">{item.label}</span>
                      {item.pageKey === "chat" && unread > 0 && (
                        <Badge className="bg-primary-foreground/20 text-primary-foreground text-xs px-1.5 py-0 min-w-[20px] h-4">
                          {unread}
                        </Badge>
                      )}
                    </Link>
                  );
                })}
              </div>
            </SidebarGroupContent>
          </SidebarGroup>

          {/* Admin nav */}
          {isAdmin && (
            <SidebarGroup className="py-2">
              <SidebarGroupLabel className="px-3 text-[11px] font-semibold tracking-wider text-sidebar-foreground/40 uppercase mb-1">
                ניהול
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <div className="flex flex-col gap-0.5 px-2">
                  {adminItems.map((item) => {
                    const active = location === item.href;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpenMobile(false)}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                          active
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent"
                        }`}
                      >
                        <item.icon className={`w-4 h-4 shrink-0 ${active ? "text-primary-foreground" : ""}`} />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Install App */}
          {!isInstalled && installPrompt && (
            <SidebarGroup>
              <SidebarGroupContent>
                <button
                  onClick={handleInstall}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-md bg-primary/10 border border-primary/30 hover:bg-primary/20 transition-colors text-primary text-sm font-semibold"
                  data-testid="button-install-app"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>התקן אפליקציה</span>
                </button>
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Notifications — opens Dialog (mobile-friendly) */}
          <SidebarGroup>
            <SidebarGroupContent>
              <button
                className="w-full flex items-center gap-2 px-3 py-2 rounded-md hover:bg-sidebar-accent transition-colors text-sidebar-foreground/80 text-sm font-medium"
                onClick={() => setNotifOpen(true)}
                data-testid="button-notifications"
              >
                <Bell className="w-4 h-4" />
                <span>התראות</span>
                {unread > 0 && (
                  <Badge className="mr-auto bg-destructive text-destructive-foreground text-xs min-w-[20px] h-5 flex items-center justify-center px-1.5">
                    {unread}
                  </Badge>
                )}
              </button>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        {/* Footer - User */}
        <SidebarFooter className="p-3 border-t border-sidebar-border">
          {user && (
            <div className="flex items-center gap-3">
              <button
                onClick={() => setProfileOpen(true)}
                className="shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-primary"
                title="עריכת פרופיל"
                data-testid="button-edit-profile"
              >
                <Avatar className="w-9 h-9 hover:opacity-80 transition-opacity">
                  <AvatarImage src={(user as any).profileImageUrl ?? undefined} />
                  <AvatarFallback className="bg-primary/20 text-primary text-sm font-bold">
                    {getInitials(user as any)}
                  </AvatarFallback>
                </Avatar>
              </button>
              <div className="flex-1 min-w-0">
                <button onClick={() => setProfileOpen(true)} className="text-right w-full" data-testid="button-profile-name">
                  <div className="text-sm font-semibold text-sidebar-foreground truncate hover:text-primary transition-colors">
                    {getDisplayName(user as any)}
                  </div>
                  <div className="text-xs text-sidebar-foreground/50">
                    {(user as any).role === "admin" ? "מנהל" : "עובד"} · עריכת פרופיל
                  </div>
                </button>
              </div>
              <Button size="icon" variant="ghost" onClick={() => logout()} className="shrink-0 text-sidebar-foreground/60" data-testid="button-logout">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          )}
        </SidebarFooter>
      </Sidebar>

      {user && profileOpen && (
        <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} user={user as any} />
      )}

      <NotificationsDialog open={notifOpen} onClose={() => setNotifOpen(false)} />
    </>
  );
}
