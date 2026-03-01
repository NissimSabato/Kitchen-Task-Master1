import { useState, useEffect, useMemo, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useTasks, useCreateTask, useUpdateTask, useDeleteTask } from "@/hooks/use-tasks";
import { useUsers, useUpdateUserRole, useDeleteUser } from "@/hooks/use-users";
import { useConversation, useSendMessage, useMarkRead } from "@/hooks/use-messages";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from "recharts";
import {
  ShieldCheck, Users, Trash2, Crown, Circle, Search, Filter,
  CheckCircle2, Flame, Clock, Zap, PlusCircle, Edit2, Send,
  Megaphone, MessageCircle, BarChart2, ScrollText, Settings2,
  LayoutDashboard, ChefHat, AlertTriangle, Activity, FileText, Trophy,
  Bell, Key, Copy, RefreshCw, Lock, MapPin, Armchair, RotateCcw,
} from "lucide-react";
import type { User, Task, ActivityLog } from "@shared/schema";
import { useForm } from "react-hook-form";

// ─── Helpers ───────────────────────────────────────────────────────────────

function getInitials(u: User) {
  return `${u.firstName?.[0] ?? ""}${u.lastName?.[0] ?? ""}`.toUpperCase() || "?";
}
function getDisplayName(u: User) {
  if (u.firstName || u.lastName) return `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim();
  return u.email ?? "משתמש";
}
function formatDate(d: Date | string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleString("he-IL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}
function dayLabel(offsetDays: number) {
  const d = new Date();
  d.setDate(d.getDate() - offsetDays);
  return d.toLocaleDateString("he-IL", { day: "2-digit", month: "2-digit" });
}

const STATUS_LABELS: Record<string, string> = { new: "חדשה", in_progress: "בביצוע", done: "הושלם" };
const PRIORITY_LABELS: Record<string, string> = { low: "נמוכה", medium: "בינונית", high: "גבוהה", crazy: "מטורף" };
const CATEGORY_LABELS: Record<string, string> = { prep: "הכנות", cook: "בישול", clean: "ניקיון", other: "אחר" };
const PIE_COLORS = ["#6366f1", "#3b82f6", "#ef4444", "#f59e0b"];
const ACTION_LABELS: Record<string, string> = {
  create_task: "יצירת משימה", delete_task: "מחיקת משימה",
  delete_user: "מחיקת משתמש", change_role: "שינוי תפקיד", broadcast: "שידור",
};

// ─── Dashboard Tab ─────────────────────────────────────────────────────────

function DashboardTab({ tasks, users }: { tasks: Task[]; users: User[] }) {
  const [reportOpen, setReportOpen] = useState(false);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const todayTasks = tasks.filter((t) => t.createdAt && new Date(t.createdAt) >= today);
  const doneToday  = tasks.filter((t) => t.status === "done" && t.completedAt && new Date(t.completedAt) >= today);
  const active     = tasks.filter((t) => t.status === "in_progress");
  const online     = users.filter((u) => u.isOnline);

  const doneTasks = tasks.filter((t) => t.status === "done" && t.startedAt && t.completedAt);
  const avgMin = doneTasks.length > 0
    ? Math.round(doneTasks.reduce((acc, t) => acc + (new Date(t.completedAt!).getTime() - new Date(t.startedAt!).getTime()) / 60000, 0) / doneTasks.length)
    : null;

  // Tasks by day (last 7 days)
  const byDay = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(); date.setDate(date.getDate() - (6 - i)); date.setHours(0, 0, 0, 0);
    const next = new Date(date); next.setDate(date.getDate() + 1);
    return {
      day: date.toLocaleDateString("he-IL", { weekday: "short" }),
      חדשות: tasks.filter((t) => t.createdAt && new Date(t.createdAt) >= date && new Date(t.createdAt) < next).length,
      הושלמו: tasks.filter((t) => t.completedAt && new Date(t.completedAt) >= date && new Date(t.completedAt) < next).length,
    };
  });

  // Priority breakdown
  const priorities = ["low", "medium", "high", "crazy"].map((p) => ({
    name: PRIORITY_LABELS[p],
    value: tasks.filter((t) => t.priority === p).length,
  })).filter((p) => p.value > 0);

  const stats = [
    { label: "משימות היום",    value: todayTasks.length, icon: PlusCircle, color: "text-blue-400" },
    { label: "הושלמו היום",    value: doneToday.length,  icon: CheckCircle2, color: "text-emerald-400" },
    { label: "פעילות עכשיו",  value: active.length,     icon: Flame, color: "text-orange-400" },
    { label: "עובדים מחוברים", value: online.length,     icon: Circle, color: "text-emerald-500" },
    { label: "זמן ממוצע (דק')", value: avgMin ?? "—",    icon: Clock, color: "text-violet-400" },
    { label: "סה\"כ משימות",    value: tasks.length,     icon: ChefHat, color: "text-primary" },
  ];

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {stats.map((s) => (
          <Card key={s.label} className="p-4 bg-card border-card-border text-center">
            <s.icon className={`w-5 h-5 mx-auto mb-1 ${s.color}`} />
            <div className={`text-2xl font-black ${s.color}`}>{s.value}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-4 bg-card border-card-border">
          <h3 className="font-bold text-sm text-foreground mb-3">משימות לפי יום (7 ימים אחרונים)</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={byDay} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="day" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
              <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} allowDecimals={false} />
              <Tooltip contentStyle={{ backgroundColor: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--foreground))" }} />
              <Bar dataKey="חדשות" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              <Bar dataKey="הושלמו" fill="#22c55e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card className="p-4 bg-card border-card-border">
          <h3 className="font-bold text-sm text-foreground mb-3">התפלגות עדיפויות</h3>
          {priorities.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">אין נתונים</div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={priorities} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={({ name, value }) => `${name} (${value})`}>
                  {priorities.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--foreground))" }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </Card>
      </div>

      {/* Online workers */}
      <Card className="p-4 bg-card border-card-border">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-sm text-foreground">עובדים מחוברים ({online.length})</h3>
          <Button
            size="sm"
            variant="outline"
            className="border-primary/40 text-primary h-8 text-xs"
            onClick={() => setReportOpen(true)}
            data-testid="button-shift-report"
          >
            <FileText className="w-3.5 h-3.5 ml-1" /> דוח משמרת
          </Button>
        </div>
        {online.length === 0 ? (
          <p className="text-muted-foreground text-sm">אף אחד לא מחובר כרגע</p>
        ) : (
          <div className="flex flex-wrap gap-3">
            {online.map((u) => (
              <div key={u.id} className="flex items-center gap-2 bg-emerald-950/40 border border-emerald-800/40 rounded-lg px-3 py-2">
                <Avatar className="w-7 h-7">
                  <AvatarImage src={u.profileImageUrl ?? undefined} />
                  <AvatarFallback className="bg-primary/20 text-primary text-xs">{getInitials(u)}</AvatarFallback>
                </Avatar>
                <span className="text-sm font-medium text-foreground">{getDisplayName(u)}</span>
                <Circle className="w-2 h-2 fill-emerald-500 text-emerald-500" />
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* End of Shift Report Dialog */}
      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent className="bg-card border-card-border text-foreground max-w-md max-h-[90vh] overflow-y-auto" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary" /> דוח סיום משמרת
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Today summary */}
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "משימות נוצרו", value: todayTasks.length, color: "text-blue-400" },
                { label: "הושלמו", value: doneToday.length, color: "text-emerald-400" },
                { label: "נותרו", value: todayTasks.filter((t) => t.status !== "done").length, color: "text-orange-400" },
                { label: "פעילות עכשיו", value: active.length, color: "text-yellow-400" },
              ].map((s) => (
                <div key={s.label} className="p-3 rounded-lg bg-muted/40 border border-border/50 text-center">
                  <div className={`text-2xl font-black ${s.color}`}>{s.value}</div>
                  <div className="text-xs text-muted-foreground">{s.label}</div>
                </div>
              ))}
            </div>

            {/* Top performer */}
            {(() => {
              const topUser = users.map((u) => ({
                user: u,
                done: doneToday.filter((t) => t.assignedTo === u.id).length,
              })).sort((a, b) => b.done - a.done)[0];
              if (!topUser || topUser.done === 0) return null;
              return (
                <div className="p-3 rounded-lg bg-yellow-950/30 border border-yellow-800/40 flex items-center gap-3">
                  <Trophy className="w-8 h-8 text-yellow-400 shrink-0" />
                  <div>
                    <div className="text-xs text-yellow-400 font-semibold">עובד היום</div>
                    <div className="font-bold text-foreground">{getDisplayName(topUser.user)}</div>
                    <div className="text-xs text-muted-foreground">{topUser.done} משימות הושלמו</div>
                  </div>
                </div>
              );
            })()}

            {/* Average time */}
            {avgMin !== null && (
              <div className="p-3 rounded-lg bg-muted/40 border border-border/50 flex items-center gap-3">
                <Clock className="w-6 h-6 text-violet-400 shrink-0" />
                <div>
                  <div className="text-xs text-muted-foreground">זמן ממוצע להשלמת משימה</div>
                  <div className="font-bold text-foreground">{avgMin} דקות</div>
                </div>
              </div>
            )}

            {/* Category breakdown */}
            <div>
              <div className="text-xs font-semibold text-muted-foreground mb-2">לפי קטגוריה (היום)</div>
              <div className="space-y-1.5">
                {["prep", "cook", "clean", "other"].map((cat) => {
                  const count = todayTasks.filter((t) => t.category === cat).length;
                  const done = todayTasks.filter((t) => t.category === cat && t.status === "done").length;
                  if (count === 0) return null;
                  return (
                    <div key={cat} className="flex items-center gap-2 text-sm">
                      <span className="text-muted-foreground w-16">{CATEGORY_LABELS[cat]}</span>
                      <div className="flex-1 h-2 bg-muted/60 rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${count > 0 ? (done / count) * 100 : 0}%` }} />
                      </div>
                      <span className="text-xs text-muted-foreground shrink-0">{done}/{count}</span>
                    </div>
                  );
                }).filter(Boolean)}
              </div>
            </div>

            <Button className="w-full" onClick={() => setReportOpen(false)}>סגור דוח</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Workers Tab ───────────────────────────────────────────────────────────

function WorkersTab({ users, me }: { users: User[]; me: User }) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const updateRole = useUpdateUserRole();
  const deleteUser = useDeleteUser();
  const { toast } = useToast();
  const qc = useQueryClient();

  const approveMutation = useMutation({
    mutationFn: (userId: string) => apiRequest("PUT", `/api/admin/users/${userId}/approve`, {}),
    onSuccess: () => { toast({ title: "משתמש אושר!" }); qc.invalidateQueries({ queryKey: ["/api/users"] }); },
    onError: () => toast({ title: "שגיאה", variant: "destructive" }),
  });

  const rejectMutation = useMutation({
    mutationFn: (userId: string) => apiRequest("PUT", `/api/admin/users/${userId}/reject`, {}),
    onSuccess: () => { toast({ title: "משתמש נדחה" }); qc.invalidateQueries({ queryKey: ["/api/users"] }); },
    onError: () => toast({ title: "שגיאה", variant: "destructive" }),
  });

  const pendingUsers = users.filter((u) => (u as any).approvalStatus === "pending");

  const filtered = users.filter((u) => {
    if ((u as any).approvalStatus === "pending") return false; // shown in pending section
    const matchSearch = !search || getDisplayName(u).includes(search) || (u.email ?? "").includes(search);
    const matchRole = roleFilter === "all" || u.role === roleFilter;
    const matchStatus = statusFilter === "all" || (statusFilter === "online" ? u.isOnline : !u.isOnline);
    return matchSearch && matchRole && matchStatus;
  });

  return (
    <div className="space-y-4">
      {/* Pending Users Section */}
      {pendingUsers.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <h3 className="font-bold text-sm text-amber-400">ממתינים לאישור ({pendingUsers.length})</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {pendingUsers.map((u) => (
              <div key={u.id} className="flex items-center gap-3 p-3 rounded-lg border border-amber-500/30 bg-amber-500/5" data-testid={`pending-user-${u.id}`}>
                <Avatar className="w-9 h-9 shrink-0">
                  <AvatarImage src={u.profileImageUrl ?? undefined} />
                  <AvatarFallback className="bg-amber-900/30 text-amber-400 font-bold text-sm">{getInitials(u)}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-foreground truncate">{getDisplayName(u)}</div>
                  <div className="text-xs text-muted-foreground truncate">{u.email}</div>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <Button
                    size="sm"
                    className="h-7 bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-2"
                    disabled={approveMutation.isPending}
                    onClick={() => approveMutation.mutate(u.id)}
                    data-testid={`button-approve-${u.id}`}
                  >
                    אשר
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 border-destructive/40 text-destructive text-xs px-2 hover:bg-destructive/10"
                    disabled={rejectMutation.isPending}
                    onClick={() => rejectMutation.mutate(u.id)}
                    data-testid={`button-reject-${u.id}`}
                  >
                    דחה
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-44">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="חיפוש עובד..." className="pr-9 bg-background border-input" data-testid="input-worker-search" />
        </div>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-32 bg-background border-input" data-testid="select-role-filter"><SelectValue /></SelectTrigger>
          <SelectContent className="bg-popover border-popover-border">
            <SelectItem value="all">כל התפקידים</SelectItem>
            <SelectItem value="admin">מנהל</SelectItem>
            <SelectItem value="worker">עובד</SelectItem>
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-32 bg-background border-input"><SelectValue /></SelectTrigger>
          <SelectContent className="bg-popover border-popover-border">
            <SelectItem value="all">כולם</SelectItem>
            <SelectItem value="online">מחוברים</SelectItem>
            <SelectItem value="offline">לא מחוברים</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex items-center px-3 rounded-md border border-border bg-background text-muted-foreground text-sm">
          {filtered.length} עובדים
        </div>
      </div>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="py-16 text-center text-muted-foreground text-sm">לא נמצאו עובדים</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {filtered.map((u) => (
            <Card key={u.id} className="bg-card border-card-border p-4 flex flex-col gap-3" data-testid={`user-row-${u.id}`}>
              {/* Top row */}
              <div className="flex items-start gap-3">
                <div className="relative shrink-0">
                  <Avatar className="w-12 h-12 border-2 border-border">
                    <AvatarImage src={u.profileImageUrl ?? undefined} />
                    <AvatarFallback className="bg-primary/20 text-primary font-black text-lg">{getInitials(u)}</AvatarFallback>
                  </Avatar>
                  <span className={`absolute bottom-0 left-0 w-3 h-3 rounded-full border-2 border-card ${u.isOnline ? "bg-emerald-500" : "bg-muted"}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-foreground text-sm leading-tight">{getDisplayName(u)}</span>
                    {u.id === me.id && (
                      <Badge className="bg-primary/20 text-primary border-primary/30 text-[10px] px-1.5 py-0">אתה</Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground truncate mt-0.5">{u.email}</p>
                  <div className="flex items-center gap-1 mt-1">
                    <Circle className={`w-1.5 h-1.5 fill-current ${u.isOnline ? "text-emerald-400" : "text-muted-foreground"}`} />
                    <span className={`text-xs font-medium ${u.isOnline ? "text-emerald-400" : "text-muted-foreground"}`}>
                      {u.isOnline ? "מחובר" : "לא מחובר"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Role badge */}
              <div className="flex items-center gap-1.5">
                {u.role === "admin" ? (
                  <Badge className="bg-amber-900/30 text-amber-400 border-amber-700/40 text-xs gap-1">
                    <Crown className="w-3 h-3" /> מנהל
                  </Badge>
                ) : (
                  <Badge className="bg-blue-900/30 text-blue-400 border-blue-700/40 text-xs gap-1">
                    <Circle className="w-2 h-2 fill-current" /> עובד
                  </Badge>
                )}
                <span className="text-xs text-muted-foreground mr-auto">הצטרף {formatDate(u.createdAt)}</span>
              </div>

              {/* Actions */}
              {u.id !== me.id && (
                <div className="flex items-center gap-2 pt-1 border-t border-border">
                  <Select value={u.role} onValueChange={(role) => {
                    updateRole.mutate({ id: u.id, role });
                    toast({ title: `תפקיד עודכן ל-${role === "admin" ? "מנהל" : "עובד"}` });
                  }}>
                    <SelectTrigger className="flex-1 h-8 bg-background border-input text-xs" data-testid={`select-role-${u.id}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-popover-border">
                      <SelectItem value="worker">עובד</SelectItem>
                      <SelectItem value="admin">מנהל</SelectItem>
                    </SelectContent>
                  </Select>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button size="sm" variant="outline" className="h-8 border-destructive/30 text-destructive hover:bg-destructive/10" data-testid={`button-delete-user-${u.id}`}>
                        <Trash2 className="w-3.5 h-3.5 ml-1" /> מחק
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="bg-card border-card-border" dir="rtl">
                      <AlertDialogHeader>
                        <AlertDialogTitle>מחיקת משתמש?</AlertDialogTitle>
                        <AlertDialogDescription className="text-muted-foreground">
                          האם אתה בטוח שברצונך למחוק את {getDisplayName(u)}? פעולה זו אינה הפיכה.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter className="flex-row-reverse">
                        <AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={() => deleteUser.mutate(u.id)}>מחק</AlertDialogAction>
                        <AlertDialogCancel className="border-border">ביטול</AlertDialogCancel>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Task Form Dialog ──────────────────────────────────────────────────────

function TaskFormDialog({ open, onClose, task, users }: { open: boolean; onClose: () => void; task: Task | null; users: User[] }) {
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const { register, handleSubmit, reset, setValue, watch } = useForm({
    defaultValues: { title: "", description: "", priority: "medium", category: "prep", timeEstimate: "", assignedTo: "" },
  });

  useEffect(() => {
    if (task) {
      reset({ title: task.title, description: task.description ?? "", priority: task.priority, category: task.category, timeEstimate: task.timeEstimate ? String(task.timeEstimate) : "", assignedTo: task.assignedTo ?? "" });
    } else {
      reset({ title: "", description: "", priority: "medium", category: "prep", timeEstimate: "", assignedTo: "" });
    }
  }, [task, open]);

  const onSubmit = (data: any) => {
    const payload = { ...data, timeEstimate: data.timeEstimate ? Number(data.timeEstimate) : undefined, assignedTo: data.assignedTo || undefined };
    if (task) {
      updateTask.mutate({ id: task.id, ...payload } as any, { onSuccess: onClose });
    } else {
      createTask.mutate({ ...payload, status: "new" } as any, { onSuccess: onClose });
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="bg-card border-card-border text-foreground max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle>{task ? "עריכת משימה" : "משימה חדשה"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <div>
            <Label>כותרת *</Label>
            <Input {...register("title", { required: true })} placeholder="מה צריך לעשות?" className="bg-background border-input mt-1" data-testid="input-admin-task-title" />
          </div>
          <div>
            <Label>תיאור</Label>
            <Textarea {...register("description")} placeholder="פרטים..." className="bg-background border-input mt-1 resize-none" rows={2} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>עדיפות</Label>
              <Select defaultValue={watch("priority")} onValueChange={(v) => setValue("priority", v)}>
                <SelectTrigger className="bg-background border-input mt-1"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover border-popover-border">
                  <SelectItem value="low">נמוכה</SelectItem>
                  <SelectItem value="medium">בינונית</SelectItem>
                  <SelectItem value="high">גבוהה</SelectItem>
                  <SelectItem value="crazy">מטורף!!!</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>קטגוריה</Label>
              <Select defaultValue={watch("category")} onValueChange={(v) => setValue("category", v)}>
                <SelectTrigger className="bg-background border-input mt-1"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover border-popover-border">
                  <SelectItem value="prep">הכנות</SelectItem>
                  <SelectItem value="cook">בישול</SelectItem>
                  <SelectItem value="clean">ניקיון</SelectItem>
                  <SelectItem value="other">אחר</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>זמן משוער (דק')</Label>
              <Input type="number" {...register("timeEstimate")} placeholder="15" className="bg-background border-input mt-1" />
            </div>
            <div>
              <Label>שיוך לעובד</Label>
              <Select defaultValue={watch("assignedTo") || "none"} onValueChange={(v) => setValue("assignedTo", v === "none" ? "" : v)}>
                <SelectTrigger className="bg-background border-input mt-1"><SelectValue placeholder="בחר עובד" /></SelectTrigger>
                <SelectContent className="bg-popover border-popover-border">
                  <SelectItem value="none">לא משויך</SelectItem>
                  {users.map((u) => (
                    <SelectItem key={u.id} value={u.id}>{getDisplayName(u)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex gap-2 pt-2">
            <Button type="submit" className="flex-1" disabled={createTask.isPending || updateTask.isPending} data-testid="button-save-admin-task">
              {task ? "שמור שינויים" : "הוסף משימה"}
            </Button>
            <Button type="button" variant="outline" onClick={onClose} className="border-border">ביטול</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Tasks Tab ─────────────────────────────────────────────────────────────

function TasksTab({ tasks, users }: { tasks: Task[]; users: User[] }) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [workerFilter, setWorkerFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  const usersMap = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);

  const filtered = tasks.filter((t) => {
    const matchSearch = !search || t.title.includes(search);
    const matchStatus = statusFilter === "all" || t.status === statusFilter;
    const matchPriority = priorityFilter === "all" || t.priority === priorityFilter;
    const matchWorker = workerFilter === "all" || t.assignedTo === workerFilter;
    return matchSearch && matchStatus && matchPriority && matchWorker;
  });

  const priorityColor: Record<string, string> = {
    low: "bg-slate-700 text-slate-200",
    medium: "bg-blue-900 text-blue-200",
    high: "bg-red-900 text-red-300",
    crazy: "bg-yellow-500 text-black",
  };
  const statusColor: Record<string, string> = {
    new: "bg-slate-700 text-slate-200",
    in_progress: "bg-orange-900 text-orange-300",
    done: "bg-emerald-900 text-emerald-300",
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="חיפוש משימה..." className="pr-9 bg-background border-input" data-testid="input-task-search" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-32 bg-background border-input" data-testid="select-status-filter"><SelectValue /></SelectTrigger>
          <SelectContent className="bg-popover border-popover-border">
            <SelectItem value="all">כל הסטטוסים</SelectItem>
            <SelectItem value="new">חדשה</SelectItem>
            <SelectItem value="in_progress">בביצוע</SelectItem>
            <SelectItem value="done">הושלם</SelectItem>
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="w-32 bg-background border-input"><SelectValue /></SelectTrigger>
          <SelectContent className="bg-popover border-popover-border">
            <SelectItem value="all">כל העדיפויות</SelectItem>
            <SelectItem value="low">נמוכה</SelectItem>
            <SelectItem value="medium">בינונית</SelectItem>
            <SelectItem value="high">גבוהה</SelectItem>
            <SelectItem value="crazy">מטורף</SelectItem>
          </SelectContent>
        </Select>
        <Select value={workerFilter} onValueChange={setWorkerFilter}>
          <SelectTrigger className="w-36 bg-background border-input"><SelectValue /></SelectTrigger>
          <SelectContent className="bg-popover border-popover-border">
            <SelectItem value="all">כל העובדים</SelectItem>
            {users.map((u) => <SelectItem key={u.id} value={u.id}>{getDisplayName(u)}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button onClick={() => { setEditTask(null); setFormOpen(true); }} data-testid="button-admin-new-task">
          <PlusCircle className="w-4 h-4 ml-1" /> משימה חדשה
        </Button>
      </div>

      <Card className="bg-card border-card-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border">
              <tr className="text-muted-foreground text-right">
                <th className="px-4 py-3 font-medium">כותרת</th>
                <th className="px-4 py-3 font-medium">סטטוס</th>
                <th className="px-4 py-3 font-medium">עדיפות</th>
                <th className="px-4 py-3 font-medium">קטגוריה</th>
                <th className="px-4 py-3 font-medium">עובד</th>
                <th className="px-4 py-3 font-medium">בוצע ע"י</th>
                <th className="px-4 py-3 font-medium">נוצר</th>
                <th className="px-4 py-3 font-medium">פעולות</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length === 0 && (
                <tr><td colSpan={8} className="py-10 text-center text-muted-foreground">לא נמצאו משימות</td></tr>
              )}
              {filtered.map((t) => {
                const assignee = t.assignedTo ? usersMap[t.assignedTo] : null;
                const completer = (t as any).completedBy ? usersMap[(t as any).completedBy] : null;
                return (
                  <tr key={t.id} className="hover:bg-muted/20 transition-colors" data-testid={`admin-task-row-${t.id}`}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground max-w-48 truncate">{t.title}</div>
                      {t.description && <div className="text-xs text-muted-foreground truncate max-w-48">{t.description}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <Select value={t.status} onValueChange={(status) => updateTask.mutate({ id: t.id, status } as any)}>
                        <SelectTrigger className="h-7 w-28 text-xs border-0 p-1">
                          <Badge className={`text-xs ${statusColor[t.status]}`}>{STATUS_LABELS[t.status]}</Badge>
                        </SelectTrigger>
                        <SelectContent className="bg-popover border-popover-border">
                          <SelectItem value="new">חדשה</SelectItem>
                          <SelectItem value="in_progress">בביצוע</SelectItem>
                          <SelectItem value="done">הושלם</SelectItem>
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={`text-xs border-0 ${priorityColor[t.priority]}`}>
                        {t.priority === "crazy" && <Zap className="w-3 h-3 inline ml-0.5" />}
                        {PRIORITY_LABELS[t.priority]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{CATEGORY_LABELS[t.category] ?? t.category}</td>
                    <td className="px-4 py-3">
                      {assignee ? (
                        <div className="flex items-center gap-1.5">
                          <Avatar className="w-6 h-6"><AvatarFallback className="text-xs bg-primary/20 text-primary">{getInitials(assignee)}</AvatarFallback></Avatar>
                          <span className="text-xs">{getDisplayName(assignee)}</span>
                        </div>
                      ) : <span className="text-muted-foreground text-xs">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      {completer ? (
                        <div className="flex items-center gap-1.5">
                          <Avatar className="w-6 h-6"><AvatarFallback className="text-xs bg-emerald-900/40 text-emerald-400">{getInitials(completer)}</AvatarFallback></Avatar>
                          <span className="text-xs text-emerald-400">{getDisplayName(completer)}</span>
                        </div>
                      ) : <span className="text-muted-foreground text-xs">—</span>}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">{formatDate(t.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground hover:text-foreground"
                          onClick={() => { setEditTask(t); setFormOpen(true); }} data-testid={`button-edit-task-${t.id}`}>
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive/60 hover:text-destructive" data-testid={`button-admin-delete-task-${t.id}`}>
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent className="bg-card border-card-border" dir="rtl">
                            <AlertDialogHeader>
                              <AlertDialogTitle>מחיקת משימה?</AlertDialogTitle>
                              <AlertDialogDescription className="text-muted-foreground">
                                האם למחוק את "{t.title}"? לא ניתן לבטל.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter className="flex-row-reverse">
                              <AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={() => deleteTask.mutate(t.id)}>מחק</AlertDialogAction>
                              <AlertDialogCancel className="border-border">ביטול</AlertDialogCancel>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <TaskFormDialog open={formOpen} onClose={() => { setFormOpen(false); setEditTask(null); }} task={editTask} users={users} />
    </div>
  );
}

// ─── Chat Tab ──────────────────────────────────────────────────────────────

function ChatTab({ users, me }: { users: User[]; me: User }) {
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [broadcastText, setBroadcastText] = useState("");
  const [newMsg, setNewMsg] = useState("");
  const { data: conv } = useConversation(selectedUser?.id ?? null);
  const sendMessage = useSendMessage();
  const markRead = useMarkRead(selectedUser?.id ?? null);
  const qc = useQueryClient();
  const { toast } = useToast();

  const otherUsers = users.filter((u) => u.id !== me.id);

  const handleSend = () => {
    if (!newMsg.trim() || !selectedUser) return;
    sendMessage.mutate({ receiverId: selectedUser.id, text: newMsg.trim() }, {
      onSuccess: () => { setNewMsg(""); qc.invalidateQueries({ queryKey: ["/api/messages", selectedUser.id] }); },
    });
  };

  const handleBroadcast = async () => {
    if (!broadcastText.trim()) return;
    try {
      const res = await apiRequest("POST", "/api/admin/broadcast", { text: broadcastText.trim() });
      const data = await res.json();
      toast({ title: `שידור נשלח ל-${data.recipients} עובדים!` });
      setBroadcastText("");
      setBroadcastOpen(false);
    } catch {
      toast({ title: "שגיאה בשליחת שידור", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-foreground">שיחות עם עובדים</h3>
        <Button onClick={() => setBroadcastOpen(true)} className="bg-orange-600 hover:bg-orange-700" data-testid="button-broadcast">
          <Megaphone className="w-4 h-4 ml-1" /> שידור לכולם
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-96">
        {/* User list */}
        <Card className="bg-card border-card-border overflow-y-auto">
          {otherUsers.length === 0 && (
            <div className="p-6 text-center text-muted-foreground text-sm">אין עובדים אחרים</div>
          )}
          {otherUsers.map((u) => (
            <button
              key={u.id}
              className={`w-full p-3 flex items-center gap-3 hover:bg-muted/20 transition-colors border-b border-border/50 text-right ${selectedUser?.id === u.id ? "bg-primary/10" : ""}`}
              onClick={() => { setSelectedUser(u); markRead.mutate(); }}
              data-testid={`button-chat-user-${u.id}`}
            >
              <div className="relative shrink-0">
                <Avatar className="w-9 h-9">
                  <AvatarImage src={u.profileImageUrl ?? undefined} />
                  <AvatarFallback className="bg-primary/20 text-primary text-sm">{getInitials(u)}</AvatarFallback>
                </Avatar>
                {u.isOnline && <span className="absolute bottom-0 left-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-card" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-foreground truncate">{getDisplayName(u)}</div>
                <div className="text-xs text-muted-foreground">{u.isOnline ? "מחובר" : "לא מחובר"}</div>
              </div>
            </button>
          ))}
        </Card>

        {/* Conversation */}
        <Card className="bg-card border-card-border col-span-2 flex flex-col overflow-hidden">
          {!selectedUser ? (
            <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
              <div className="text-center">
                <MessageCircle className="w-10 h-10 mx-auto mb-2 opacity-30" />
                בחר עובד לצפייה בשיחה
              </div>
            </div>
          ) : (
            <>
              <div className="p-3 border-b border-border flex items-center gap-2">
                <Avatar className="w-7 h-7"><AvatarFallback className="bg-primary/20 text-primary text-xs">{getInitials(selectedUser)}</AvatarFallback></Avatar>
                <span className="font-semibold text-sm text-foreground">{getDisplayName(selectedUser)}</span>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {conv?.length === 0 && <div className="text-center text-muted-foreground text-sm py-4">אין הודעות עדיין</div>}
                {conv?.map((msg) => (
                  <div key={msg.id} className={`flex ${msg.senderId === me.id ? "justify-start" : "justify-end"}`}>
                    <div className={`max-w-xs px-3 py-2 rounded-xl text-sm ${msg.senderId === me.id ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}>
                      {msg.text}
                      <div className="text-xs opacity-60 mt-0.5">{formatDate(msg.createdAt)}</div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-3 border-t border-border flex gap-2">
                <Input value={newMsg} onChange={(e) => setNewMsg(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()} placeholder="כתוב הודעה..." className="bg-background border-input" data-testid="input-admin-message" />
                <Button onClick={handleSend} disabled={!newMsg.trim()} size="icon" data-testid="button-send-admin-message">
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </>
          )}
        </Card>
      </div>

      {/* Broadcast Dialog */}
      <Dialog open={broadcastOpen} onOpenChange={setBroadcastOpen}>
        <DialogContent className="bg-card border-card-border" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-orange-400" /> שידור לכל העובדים
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">ההודעה תישלח כהתראה וכהודעת צ'אט לכל העובדים במערכת.</p>
            <Textarea value={broadcastText} onChange={(e) => setBroadcastText(e.target.value)} placeholder="כתוב הודעת שידור..." className="bg-background border-input resize-none" rows={4} data-testid="input-broadcast-text" />
            <div className="flex gap-2">
              <Button onClick={handleBroadcast} disabled={!broadcastText.trim()} className="flex-1 bg-orange-600 hover:bg-orange-700" data-testid="button-confirm-broadcast">
                <Megaphone className="w-4 h-4 ml-1" /> שלח שידור
              </Button>
              <Button variant="outline" onClick={() => setBroadcastOpen(false)} className="border-border">ביטול</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Statistics Tab ────────────────────────────────────────────────────────

function StatsTab({ tasks, users }: { tasks: Task[]; users: User[] }) {
  const usersMap = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);

  // Tasks by day (last 14 days)
  const byDay = Array.from({ length: 14 }, (_, i) => {
    const date = new Date(); date.setDate(date.getDate() - (13 - i)); date.setHours(0, 0, 0, 0);
    const next = new Date(date); next.setDate(date.getDate() + 1);
    return {
      day: date.toLocaleDateString("he-IL", { day: "2-digit", month: "2-digit" }),
      משימות: tasks.filter((t) => t.createdAt && new Date(t.createdAt) >= date && new Date(t.createdAt) < next).length,
    };
  });

  // Worker performance
  const workerStats = users.map((u) => ({
    name: getDisplayName(u).slice(0, 10),
    הושלמו: tasks.filter((t) => t.assignedTo === u.id && t.status === "done").length,
    פעילות: tasks.filter((t) => t.assignedTo === u.id).length,
  })).filter((w) => w.פעילות > 0);

  // Status breakdown
  const statusData = ["new", "in_progress", "done"].map((s) => ({
    name: STATUS_LABELS[s],
    value: tasks.filter((t) => t.status === s).length,
  })).filter((s) => s.value > 0);

  // Category breakdown
  const categoryData = ["prep", "cook", "clean", "other"].map((c) => ({
    name: CATEGORY_LABELS[c],
    value: tasks.filter((t) => t.category === c).length,
  })).filter((c) => c.value > 0);

  return (
    <div className="space-y-4">
      <Card className="p-4 bg-card border-card-border">
        <h3 className="font-bold text-sm text-foreground mb-3">משימות לפי יום (14 ימים)</h3>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={byDay} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="day" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }} />
            <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} allowDecimals={false} />
            <Tooltip contentStyle={{ backgroundColor: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--foreground))" }} />
            <Bar dataKey="משימות" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-4 bg-card border-card-border">
          <h3 className="font-bold text-sm text-foreground mb-3">ביצועי עובדים</h3>
          {workerStats.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">אין עובדים משויכים למשימות</div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={workerStats} layout="vertical" margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis type="number" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} allowDecimals={false} />
                <YAxis dataKey="name" type="category" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} width={70} />
                <Tooltip contentStyle={{ backgroundColor: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--foreground))" }} />
                <Bar dataKey="הושלמו" fill="#22c55e" radius={[0, 4, 4, 0]} />
                <Bar dataKey="פעילות" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card className="p-4 bg-card border-card-border">
          <h3 className="font-bold text-sm text-foreground mb-3">התפלגות לפי קטגוריה</h3>
          {categoryData.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">אין נתונים</div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={categoryData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={({ name, value }) => `${name} (${value})`}>
                  {categoryData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--foreground))" }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </Card>
      </div>

      {/* Status + Category stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {["new", "in_progress", "done"].map((s) => (
          <Card key={s} className="p-4 bg-card border-card-border text-center">
            <div className="text-2xl font-black text-foreground">{tasks.filter((t) => t.status === s).length}</div>
            <div className="text-xs text-muted-foreground">{STATUS_LABELS[s]}</div>
          </Card>
        ))}
        <Card className="p-4 bg-card border-card-border text-center">
          <div className="text-2xl font-black text-primary">{tasks.length}</div>
          <div className="text-xs text-muted-foreground">סה"כ</div>
        </Card>
      </div>

      {/* Per-worker completion time leaderboard */}
      <Card className="p-4 bg-card border-card-border">
        <h3 className="font-bold text-sm text-foreground mb-3">לוח זמנים לעובד</h3>
        {users.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">אין נתונים</p>
        ) : (
          <div className="space-y-2">
            {users.map((u) => {
              const workerDone = tasks.filter((t) => t.assignedTo === u.id && t.status === "done" && t.startedAt && t.completedAt);
              const avgMinWorker = workerDone.length > 0
                ? Math.round(workerDone.reduce((acc, t) => acc + (new Date(t.completedAt!).getTime() - new Date(t.startedAt!).getTime()) / 60000, 0) / workerDone.length)
                : null;
              const total = tasks.filter((t) => t.assignedTo === u.id).length;
              if (total === 0 && workerDone.length === 0) return null;
              return (
                <div key={u.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                  <Avatar className="w-8 h-8 shrink-0">
                    <AvatarImage src={u.profileImageUrl ?? undefined} />
                    <AvatarFallback className="bg-primary/20 text-primary text-xs font-bold">
                      {getInitials(u)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-foreground truncate">{getDisplayName(u)}</div>
                    <div className="text-xs text-muted-foreground">{workerDone.length} הושלמו · {total} סה"כ</div>
                  </div>
                  <div className="text-right shrink-0">
                    {avgMinWorker !== null ? (
                      <div className="text-sm font-bold text-primary">{avgMinWorker} דק'</div>
                    ) : (
                      <div className="text-xs text-muted-foreground">—</div>
                    )}
                    <div className="text-xs text-muted-foreground">ממוצע</div>
                  </div>
                </div>
              );
            }).filter(Boolean)}
          </div>
        )}
      </Card>
    </div>
  );
}

// ─── Logs Tab ──────────────────────────────────────────────────────────────

function LogsTab({ users }: { users: User[] }) {
  const usersMap = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);
  const { data: logs, isLoading } = useQuery<ActivityLog[]>({
    queryKey: ["/api/admin/logs"],
    queryFn: async () => {
      const res = await fetch("/api/admin/logs", { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    refetchInterval: 30000,
  });

  const actionIcon: Record<string, any> = {
    create_task: PlusCircle,
    delete_task: Trash2,
    delete_user: Trash2,
    change_role: Crown,
    broadcast: Megaphone,
  };
  const actionColor: Record<string, string> = {
    create_task: "text-emerald-400",
    delete_task: "text-red-400",
    delete_user: "text-red-500",
    change_role: "text-blue-400",
    broadcast: "text-orange-400",
  };

  if (isLoading) return <div className="space-y-2">{[1,2,3,4,5].map((i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}</div>;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-foreground">יומן פעילות ({logs?.length ?? 0} רשומות)</h3>
      </div>
      <Card className="bg-card border-card-border overflow-hidden">
        {logs?.length === 0 && (
          <div className="p-10 text-center text-muted-foreground">
            <ScrollText className="w-10 h-10 mx-auto mb-2 opacity-30" />
            אין פעילות מתועדת עדיין
          </div>
        )}
        <div className="divide-y divide-border max-h-[500px] overflow-y-auto">
          {logs?.map((log) => {
            const u = log.userId ? usersMap[log.userId] : null;
            const Icon = actionIcon[log.action] ?? Activity;
            const color = actionColor[log.action] ?? "text-muted-foreground";
            return (
              <div key={log.id} className="p-4 flex items-center gap-4" data-testid={`log-row-${log.id}`}>
                <div className={`w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0 ${color}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className={`font-semibold text-sm ${color}`}>{ACTION_LABELS[log.action] ?? log.action}</div>
                  {log.details && <div className="text-xs text-muted-foreground truncate">{log.details}</div>}
                </div>
                <div className="text-right shrink-0">
                  {u && <div className="text-xs text-foreground">{getDisplayName(u)}</div>}
                  <div className="text-xs text-muted-foreground">{formatDate(log.createdAt)}</div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

// ─── Permissions Tab ───────────────────────────────────────────────────────

const ALL_PAGES = [
  { key: "dashboard",      label: "לוח משימות" },
  { key: "kitchen-orders", label: "הזמנות מטבח" },
  { key: "orders",         label: "הזמנות שולחן" },
  { key: "waiter",         label: "מסך מלצר" },
  { key: "pos",            label: "קופה" },
  { key: "menu",           label: "תפריט" },
  { key: "inventory",      label: "מלאי" },
  { key: "shifts",         label: "משמרות" },
  { key: "maintenance",    label: "תחזוקה" },
  { key: "cameras",        label: "מצלמות" },
  { key: "chat",           label: "צ'אט" },
];

function PermissionsTab({ users }: { users: User[] }) {
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: perms = [], isLoading } = useQuery<{ userId: string; pages: string[] }[]>({
    queryKey: ["/api/permissions"],
  });

  const permsMap = useMemo(() =>
    Object.fromEntries(perms.map((p) => [p.userId, p.pages])),
    [perms]
  );

  const getPages = (userId: string) =>
    permsMap[userId] ?? ["dashboard", "kitchen-orders", "orders", "waiter", "chat"];

  const saveMutation = useMutation({
    mutationFn: ({ userId, pages }: { userId: string; pages: string[] }) =>
      apiRequest("PUT", `/api/permissions/${userId}`, { pages }),
    onSuccess: () => {
      toast({ title: "הרשאות עודכנו!" });
      qc.invalidateQueries({ queryKey: ["/api/permissions"] });
    },
    onError: () => toast({ title: "שגיאה", variant: "destructive" }),
  });

  const toggle = (userId: string, page: string, checked: boolean) => {
    const current = getPages(userId);
    const next = checked ? [...current, page] : current.filter((p) => p !== page);
    saveMutation.mutate({ userId, pages: next });
  };

  const workers = users.filter((u) => (u as any).role !== "admin");

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <Key className="w-4 h-4 text-primary" />
        <h3 className="font-bold text-sm text-foreground">הרשאות גישה לעובדים</h3>
      </div>
      <p className="text-xs text-muted-foreground">בחר אילו מסכים כל עובד יכול לראות. מנהלים תמיד יש להם גישה מלאה.</p>

      {isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : workers.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">אין עובדים רשומים</p>
      ) : (
        <Card className="bg-card border-card-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border">
                <tr className="text-muted-foreground text-right">
                  <th className="px-4 py-3 font-medium">עובד</th>
                  {ALL_PAGES.map((p) => (
                    <th key={p.key} className="px-4 py-3 font-medium text-center">{p.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {workers.map((u) => {
                  const pages = getPages(u.id);
                  return (
                    <tr key={u.id} className="hover:bg-muted/10">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Avatar className="w-7 h-7">
                            <AvatarImage src={(u as any).profileImageUrl ?? undefined} />
                            <AvatarFallback className="text-xs bg-primary/20 text-primary">{getInitials(u)}</AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="font-medium text-foreground text-xs">{getDisplayName(u)}</div>
                            <div className="text-xs text-muted-foreground">{u.email}</div>
                          </div>
                        </div>
                      </td>
                      {ALL_PAGES.map((p) => (
                        <td key={p.key} className="px-4 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={pages.includes(p.key)}
                            onChange={(e) => toggle(u.id, p.key, e.target.checked)}
                            className="w-4 h-4 accent-primary cursor-pointer"
                            data-testid={`perm-${u.id}-${p.key}`}
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

// ─── Announcements Tab ─────────────────────────────────────────────────────

function AnnouncementsTab() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");

  const { data: announcements = [], isLoading } = useQuery<any[]>({ queryKey: ["/api/announcements"] });

  const createMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/announcements", { title, body, scheduledAt: new Date(scheduledAt).toISOString() }),
    onSuccess: () => {
      toast({ title: "הודעה תוזמנה בהצלחה!" });
      setTitle(""); setBody(""); setScheduledAt("");
      qc.invalidateQueries({ queryKey: ["/api/announcements"] });
    },
    onError: () => toast({ title: "שגיאה", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/announcements/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/announcements"] }),
  });

  const isValid = title.trim() && body.trim() && scheduledAt && new Date(scheduledAt) > new Date();

  return (
    <div className="space-y-5">
      <Card className="p-4 bg-card border-card-border">
        <h3 className="font-bold text-sm text-foreground mb-3 flex items-center gap-2">
          <Bell className="w-4 h-4 text-primary" /> יצירת הודעה מתוזמנת
        </h3>
        <div className="space-y-3">
          <div>
            <Label className="text-xs text-muted-foreground mb-1 block">כותרת</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="כותרת ההודעה..." className="bg-background border-input" data-testid="input-ann-title" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground mb-1 block">תוכן</Label>
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="תוכן ההודעה..." rows={3} className="bg-background border-input resize-none" data-testid="input-ann-body" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground mb-1 block">זמן שליחה</Label>
            <Input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} className="bg-background border-input" data-testid="input-ann-time" />
          </div>
          <Button
            className="w-full bg-primary text-primary-foreground"
            disabled={!isValid || createMutation.isPending}
            onClick={() => createMutation.mutate()}
            data-testid="button-create-announcement"
          >
            <Bell className="w-4 h-4 ml-1" />
            {createMutation.isPending ? "שומר..." : "תזמן הודעה"}
          </Button>
        </div>
      </Card>

      <div className="space-y-2">
        <h3 className="font-bold text-sm text-foreground">הודעות מתוזמנות</h3>
        {isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : announcements.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">אין הודעות מתוזמנות</p>
        ) : (
          announcements.map((ann) => (
            <Card key={ann.id} className={`p-3 border flex items-start gap-3 ${ann.sentAt ? "border-emerald-800/30 bg-emerald-950/20" : "bg-card border-card-border"}`}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-semibold text-sm text-foreground truncate">{ann.title}</span>
                  {ann.sentAt ? (
                    <Badge className="bg-emerald-900/40 text-emerald-400 border-emerald-700/40 text-xs shrink-0">נשלח</Badge>
                  ) : (
                    <Badge className="bg-yellow-900/40 text-yellow-400 border-yellow-700/40 text-xs shrink-0">ממתין</Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground truncate">{ann.body}</p>
                <p className="text-xs text-primary/70 mt-1">
                  {ann.sentAt ? `נשלח: ${formatDate(ann.sentAt)}` : `מתוזמן: ${formatDate(ann.scheduledAt)}`}
                </p>
              </div>
              {!ann.sentAt && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="sm" variant="ghost" className="text-destructive h-8 w-8 p-0 shrink-0">
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="bg-card border-card-border" dir="rtl">
                    <AlertDialogHeader>
                      <AlertDialogTitle>מחיקת הודעה</AlertDialogTitle>
                      <AlertDialogDescription>האם למחוק את ההודעה המתוזמנת?</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>ביטול</AlertDialogCancel>
                      <AlertDialogAction onClick={() => deleteMutation.mutate(ann.id)} className="bg-destructive">מחק</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

// ─── Access Tab ────────────────────────────────────────────────────────────

function AccessTab() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [newCode, setNewCode] = useState("");
  const [label, setLabel] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [pin, setPin] = useState("");
  const [pinConfirm, setPinConfirm] = useState("");
  const [pinSaved, setPinSaved] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const { data: codes = [], isLoading } = useQuery<any[]>({ queryKey: ["/api/access-codes"] });
  const { data: pinStatus } = useQuery<{ hasPin: boolean }>({ queryKey: ["/api/admin/pin/status"] });

  const genCode = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    return Array.from({ length: 8 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  };

  const createMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/access-codes", {
      code: newCode,
      label: label || null,
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
    }),
    onSuccess: () => {
      toast({ title: "קוד גישה נוצר!" });
      setNewCode(""); setLabel(""); setExpiresAt("");
      qc.invalidateQueries({ queryKey: ["/api/access-codes"] });
    },
    onError: () => toast({ title: "שגיאה — ייתכן שהקוד כבר קיים", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/access-codes/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/access-codes"] }),
  });

  const setPinMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/admin/pin", { pin }),
    onSuccess: () => {
      toast({ title: "קוד PIN נשמר בהצלחה!" });
      setPin(""); setPinConfirm(""); setPinSaved(true);
      qc.invalidateQueries({ queryKey: ["/api/admin/pin/status"] });
    },
    onError: () => toast({ title: "שגיאה בשמירת PIN", variant: "destructive" }),
  });

  const copyCode = (code: string, id: number) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    toast({ title: "קוד הועתק!" });
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Admin PIN */}
      <Card className="p-4 bg-card border-card-border">
        <h3 className="font-bold text-sm text-foreground mb-3 flex items-center gap-2">
          <Lock className="w-4 h-4 text-primary" />
          קוד PIN של מנהל
          {pinStatus?.hasPin && <Badge className="bg-emerald-900/30 text-emerald-400 border-emerald-700/40 text-xs">פעיל</Badge>}
        </h3>
        <p className="text-xs text-muted-foreground mb-3">קוד PIN נוסף להגנה על פעולות מנהל רגישות</p>
        <div className="space-y-2">
          <Input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="קוד PIN חדש (מינימום 4 ספרות)"
            className="bg-background border-input"
            data-testid="input-admin-pin"
          />
          <Input
            type="password"
            value={pinConfirm}
            onChange={(e) => setPinConfirm(e.target.value)}
            placeholder="אימות PIN"
            className="bg-background border-input"
            data-testid="input-admin-pin-confirm"
          />
          <Button
            className="w-full bg-primary text-primary-foreground"
            disabled={pin.length < 4 || pin !== pinConfirm || setPinMutation.isPending}
            onClick={() => setPinMutation.mutate()}
            data-testid="button-save-pin"
          >
            <Key className="w-4 h-4 ml-1" />
            {setPinMutation.isPending ? "שומר..." : (pinStatus?.hasPin ? "עדכן PIN" : "הגדר PIN")}
          </Button>
        </div>
      </Card>

      {/* Access Codes */}
      <Card className="p-4 bg-card border-card-border">
        <h3 className="font-bold text-sm text-foreground mb-3 flex items-center gap-2">
          <Key className="w-4 h-4 text-primary" /> קודי גישה זמניים לעובדים
        </h3>
        <p className="text-xs text-muted-foreground mb-3">צור קוד גישה לעובד חדש. הוא יכנס עם Replit ואז יזין את הקוד כדי לקבל גישת עובד.</p>
        <div className="space-y-2 mb-3">
          <div className="flex gap-2">
            <Input
              value={newCode}
              onChange={(e) => setNewCode(e.target.value.toUpperCase())}
              placeholder="קוד גישה..."
              className="bg-background border-input font-mono"
              maxLength={20}
              data-testid="input-access-code"
            />
            <Button variant="outline" size="sm" onClick={() => setNewCode(genCode())} title="יצור אוטומטית" className="shrink-0 border-border">
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
          <Input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder='תיאור (לדוג׳ "אחמד — משמרת ערב")'
            className="bg-background border-input"
            data-testid="input-code-label"
          />
          <div>
            <Label className="text-xs text-muted-foreground mb-1 block">תאריך פקיעה (אופציונלי)</Label>
            <Input type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className="bg-background border-input" />
          </div>
          <Button
            className="w-full bg-primary text-primary-foreground"
            disabled={!newCode.trim() || createMutation.isPending}
            onClick={() => createMutation.mutate()}
            data-testid="button-create-code"
          >
            <PlusCircle className="w-4 h-4 ml-1" />
            {createMutation.isPending ? "יוצר..." : "צור קוד"}
          </Button>
        </div>
      </Card>

      {/* Codes List */}
      <div className="space-y-2">
        <h3 className="font-bold text-sm text-foreground">קודים קיימים</h3>
        {isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : codes.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">אין קודי גישה</p>
        ) : (
          codes.map((c) => (
            <Card key={c.id} className={`p-3 border flex items-center gap-3 ${c.usedAt ? "border-border/30 opacity-60" : "bg-card border-card-border"}`}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-bold text-primary text-sm">{c.code}</span>
                  {c.usedAt ? (
                    <Badge className="bg-muted/50 text-muted-foreground text-xs border-0">שומש</Badge>
                  ) : c.expiresAt && new Date(c.expiresAt) < new Date() ? (
                    <Badge className="bg-red-900/30 text-red-400 text-xs border-0">פג תוקף</Badge>
                  ) : (
                    <Badge className="bg-emerald-900/30 text-emerald-400 text-xs border-0">פעיל</Badge>
                  )}
                </div>
                {c.label && <p className="text-xs text-muted-foreground truncate">{c.label}</p>}
                {c.expiresAt && <p className="text-xs text-muted-foreground">תפוגה: {formatDate(c.expiresAt)}</p>}
                {c.usedAt && <p className="text-xs text-muted-foreground">שומש: {formatDate(c.usedAt)}</p>}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {!c.usedAt && (
                  <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => copyCode(c.code, c.id)}>
                    {copiedId === c.id ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </Button>
                )}
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="sm" variant="ghost" className="text-destructive h-8 w-8 p-0">
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="bg-card border-card-border" dir="rtl">
                    <AlertDialogHeader>
                      <AlertDialogTitle>מחיקת קוד</AlertDialogTitle>
                      <AlertDialogDescription>האם למחוק את קוד הגישה {c.code}?</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>ביטול</AlertDialogCancel>
                      <AlertDialogAction onClick={() => deleteMutation.mutate(c.id)} className="bg-destructive">מחק</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

// ─── Settings Tab ───────────────────────────────────────────────────────────

function SettingsTab() {
  const [sound, setSound] = useState(() => localStorage.getItem("kds_sound") !== "false");
  const [timer, setTimer] = useState(() => localStorage.getItem("kds_timer") !== "false");
  const [notifs, setNotifs] = useState(() => localStorage.getItem("kds_notifs") !== "false");
  const [cashAccountName, setCashAccountName] = useState(() => localStorage.getItem("cash_account_name") ?? "");
  const [cashAccountNumber, setCashAccountNumber] = useState(() => localStorage.getItem("cash_account_number") ?? "");
  const [cashBankName, setCashBankName] = useState(() => localStorage.getItem("cash_bank_name") ?? "");
  const [cashRegisterName, setCashRegisterName] = useState(() => localStorage.getItem("cash_register_name") ?? "קופה ראשית");
  const { toast } = useToast();

  const toggle = (key: string, value: boolean, setter: (v: boolean) => void) => {
    setter(value);
    localStorage.setItem(key, String(value));
    toast({ title: `הגדרה עודכנה` });
  };

  const saveCashSettings = () => {
    localStorage.setItem("cash_account_name", cashAccountName);
    localStorage.setItem("cash_account_number", cashAccountNumber);
    localStorage.setItem("cash_bank_name", cashBankName);
    localStorage.setItem("cash_register_name", cashRegisterName);
    toast({ title: "הגדרות קופה נשמרו ✓" });
  };

  const settings = [
    { key: "kds_sound",  label: "צלילי התראה",       desc: "השמע צליל בעת קבלת הודעה חדשה",  value: sound,  setter: setSound  },
    { key: "kds_timer",  label: "טיימר בזמן אמת",    desc: "הצג טיימר פעיל על משימות בביצוע", value: timer,  setter: setTimer  },
    { key: "kds_notifs", label: "התראות מוקפצות",    desc: "הצג התראות בזמן עבודה",           value: notifs, setter: setNotifs },
  ];

  return (
    <div className="space-y-4 max-w-xl">
      <Card className="bg-card border-card-border divide-y divide-border overflow-hidden">
        {settings.map((s) => (
          <div key={s.key} className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="font-semibold text-foreground text-sm">{s.label}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{s.desc}</div>
            </div>
            <Switch checked={s.value} onCheckedChange={(v) => toggle(s.key, v, s.setter)} data-testid={`toggle-${s.key}`} />
          </div>
        ))}
      </Card>

      {/* Cash Account Settings */}
      <Card className="p-4 bg-card border-card-border space-y-4">
        <div>
          <h3 className="font-bold text-sm text-foreground mb-0.5">💰 הגדרות קופה ומזומן</h3>
          <p className="text-xs text-muted-foreground">לאן נכנס הכסף — יופיע בחשבוניות ובקופה</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">שם הקופה / סניף</Label>
            <Input
              value={cashRegisterName}
              onChange={e => setCashRegisterName(e.target.value)}
              placeholder="קופה ראשית"
              className="h-8 text-sm"
              data-testid="input-cash-register-name"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">שם חשבון / שם בנק</Label>
            <Input
              value={cashBankName}
              onChange={e => setCashBankName(e.target.value)}
              placeholder="בנק הפועלים"
              className="h-8 text-sm"
              data-testid="input-cash-bank-name"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">שם בעל חשבון</Label>
            <Input
              value={cashAccountName}
              onChange={e => setCashAccountName(e.target.value)}
              placeholder="לוצ׳יאנה בע״מ"
              className="h-8 text-sm"
              data-testid="input-cash-account-name"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">מספר חשבון</Label>
            <Input
              value={cashAccountNumber}
              onChange={e => setCashAccountNumber(e.target.value)}
              placeholder="12-345-678901"
              className="h-8 text-sm"
              data-testid="input-cash-account-number"
            />
          </div>
        </div>
        <Button
          onClick={saveCashSettings}
          size="sm"
          className="w-full"
          data-testid="btn-save-cash-settings"
        >
          שמור הגדרות קופה
        </Button>
      </Card>

      <Card className="p-4 bg-card border-card-border">
        <h3 className="font-bold text-sm text-foreground mb-2">מידע על המערכת</h3>
        <div className="text-xs text-muted-foreground space-y-1">
          <div>גרסה: 2.0.0</div>
          <div>מסד נתונים: PostgreSQL</div>
          <div>עדכונים: בזמן אמת (WebSocket)</div>
          <div>אימות: Replit Auth (OIDC)</div>
        </div>
      </Card>
    </div>
  );
}

// ─── Table Map Editor ───────────────────────────────────────────────────────

type LocalTable = {
  localId: number;
  number: number;
  seats: number;
  x: number; y: number;
  width: number; height: number;
  shape: "rect" | "round";
  label: string | null;
};

let _nextLocalId = 1;
function nextLocalId() { return _nextLocalId++; }

function TableMapEditor() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [localTables, setLocalTables] = useState<LocalTable[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [dragging, setDragging] = useState<{ localId: number; startX: number; startY: number } | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const initializedRef = useRef(false);

  const { data: dbTables = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/restaurant-tables"],
  });

  useEffect(() => {
    if (!initializedRef.current && dbTables.length > 0) {
      initializedRef.current = true;
      setLocalTables(dbTables.map(t => ({ ...t, localId: nextLocalId() })));
    }
  }, [dbTables]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = localTables.map(t => ({
        number: t.number,
        seats: t.seats,
        x: t.x,
        y: t.y,
        width: t.width,
        height: t.height,
        shape: t.shape,
        label: t.label ?? null,
      }));
      const res = await apiRequest("PUT", "/api/restaurant-tables", payload);
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/restaurant-tables"] });
      toast({ title: "מפת השולחנות נשמרה ✓" });
    },
    onError: () => toast({ title: "שגיאה בשמירה", variant: "destructive" }),
  });

  const addTable = () => {
    const nextNum = localTables.length > 0 ? Math.max(...localTables.map(t => t.number)) + 1 : 1;
    const newTable: LocalTable = {
      localId: nextLocalId(),
      number: nextNum,
      seats: 4,
      x: 40, y: 40,
      width: 16, height: 13,
      shape: "rect",
      label: null,
    };
    setLocalTables(prev => [...prev, newTable]);
    setSelected(newTable.localId);
  };

  const deleteSelected = () => {
    if (selected === null) return;
    setLocalTables(prev => prev.filter(t => t.localId !== selected));
    setSelected(null);
  };

  const updateSelected = (updates: Partial<LocalTable>) => {
    if (selected === null) return;
    setLocalTables(prev => prev.map(t => t.localId === selected ? { ...t, ...updates } : t));
  };

  const selectedTable = localTables.find(t => t.localId === selected);

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (!dragging || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const dx = ((e.clientX - dragging.startX) / rect.width) * 100;
    const dy = ((e.clientY - dragging.startY) / rect.height) * 100;
    setDragging(prev => prev ? { ...prev, startX: e.clientX, startY: e.clientY } : null);
    setLocalTables(prev => prev.map(t => {
      if (t.localId !== dragging.localId) return t;
      return {
        ...t,
        x: Math.max(0, Math.min(100 - t.width, t.x + dx)),
        y: Math.max(0, Math.min(100 - t.height, t.y + dy)),
      };
    }));
  };

  const handleCanvasMouseUp = () => setDragging(null);

  const resetToDefault = () => {
    const cols = 4;
    const defaults: LocalTable[] = [];
    for (let i = 1; i <= 20; i++) {
      const col = (i - 1) % cols;
      const row = Math.floor((i - 1) / cols);
      defaults.push({ localId: nextLocalId(), number: i, seats: 4, x: 5 + col * 23, y: 5 + row * 18, width: 18, height: 14, shape: "rect", label: null });
    }
    setLocalTables(defaults);
    setSelected(null);
  };

  if (isLoading) return <div className="text-muted-foreground p-4">טוען...</div>;

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-black text-foreground flex items-center gap-2">
          <MapPin className="w-5 h-5 text-primary" /> עריכת מפת שולחנות
        </h2>
        <div className="flex gap-2 flex-wrap">
          <Button size="sm" variant="outline" onClick={resetToDefault}>
            <RotateCcw className="w-3.5 h-3.5 ml-1" /> איפוס לברירת מחדל
          </Button>
          <Button size="sm" variant="outline" onClick={addTable}>
            <PlusCircle className="w-3.5 h-3.5 ml-1" /> הוסף שולחן
          </Button>
          {selected !== null && (
            <Button size="sm" variant="destructive" onClick={deleteSelected}>
              <Trash2 className="w-3.5 h-3.5 ml-1" /> מחק נבחר
            </Button>
          )}
          <Button size="sm" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} className="bg-primary">
            {saveMutation.isPending ? "שומר..." : "שמור מפה"}
          </Button>
        </div>
      </div>

      <div className="flex gap-4 flex-col lg:flex-row">
        {/* Canvas */}
        <div
          ref={canvasRef}
          onMouseMove={handleCanvasMouseMove}
          onMouseUp={handleCanvasMouseUp}
          onMouseLeave={handleCanvasMouseUp}
          onClick={() => setSelected(null)}
          className="relative flex-1 rounded-xl border-2 border-dashed border-border bg-slate-950"
          style={{ aspectRatio: "16/9", minHeight: 320, cursor: dragging ? "grabbing" : "default" }}
        >
          {/* Grid dots */}
          <div className="absolute inset-0 opacity-20"
            style={{ backgroundImage: "radial-gradient(circle, #94a3b8 1px, transparent 1px)", backgroundSize: "4% 4%" }} />

          {/* Tables */}
          {localTables.map(table => {
            const isSelected = table.localId === selected;
            const isRound = table.shape === "round";
            return (
              <div
                key={table.localId}
                data-testid={`floor-table-${table.number}`}
                onMouseDown={e => {
                  e.stopPropagation();
                  setSelected(table.localId);
                  setDragging({ localId: table.localId, startX: e.clientX, startY: e.clientY });
                }}
                style={{
                  position: "absolute",
                  left: `${table.x}%`,
                  top: `${table.y}%`,
                  width: `${table.width}%`,
                  height: `${table.height}%`,
                  borderRadius: isRound ? "50%" : "8px",
                  cursor: "grab",
                  userSelect: "none",
                  transition: dragging?.localId === table.localId ? "none" : "box-shadow 0.1s",
                }}
                className={`flex flex-col items-center justify-center border-2 font-bold text-center
                  ${isSelected
                    ? "border-orange-400 bg-orange-500/20 shadow-lg shadow-orange-500/30"
                    : "border-slate-500 bg-slate-800/70 hover:border-slate-400"
                  }`}
              >
                <span className="text-white text-xs sm:text-sm font-black leading-tight">{table.number}</span>
                <div className="flex items-center gap-0.5 mt-0.5">
                  <Armchair className="w-2.5 h-2.5 text-slate-400" />
                  <span className="text-slate-400 text-[9px]">{table.seats}</span>
                </div>
                {table.label && (
                  <span className="text-[8px] text-slate-500 truncate px-0.5 max-w-full">{table.label}</span>
                )}
              </div>
            );
          })}

          {localTables.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center text-slate-600 text-sm">
              לחץ "הוסף שולחן" כדי להתחיל לצייר את המסעדה
            </div>
          )}
        </div>

        {/* Properties panel */}
        {selectedTable && (
          <div className="lg:w-52 shrink-0 space-y-3 p-3 rounded-xl border border-border bg-card">
            <h3 className="font-bold text-sm text-foreground">שולחן {selectedTable.number}</h3>

            <div className="space-y-1">
              <Label className="text-xs">מספר שולחן</Label>
              <Input
                type="number" min={1}
                value={selectedTable.number}
                onChange={e => updateSelected({ number: parseInt(e.target.value) || 1 })}
                className="h-8 text-sm"
                data-testid="input-table-number"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">מקומות ישיבה</Label>
              <Input
                type="number" min={1} max={30}
                value={selectedTable.seats}
                onChange={e => updateSelected({ seats: parseInt(e.target.value) || 1 })}
                className="h-8 text-sm"
                data-testid="input-table-seats"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">תווית (אופציונלי)</Label>
              <Input
                value={selectedTable.label ?? ""}
                onChange={e => updateSelected({ label: e.target.value || null })}
                className="h-8 text-sm"
                placeholder="למשל: VIP, חוץ..."
                data-testid="input-table-label"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">צורה</Label>
              <div className="flex gap-1">
                <button
                  onClick={() => updateSelected({ shape: "rect" })}
                  data-testid="shape-rect"
                  className={`flex-1 py-1.5 rounded text-xs font-bold border transition-all ${selectedTable.shape === "rect" ? "bg-primary text-white border-primary" : "border-border text-muted-foreground hover:border-primary/50"}`}
                >■ מלבן</button>
                <button
                  onClick={() => updateSelected({ shape: "round" })}
                  data-testid="shape-round"
                  className={`flex-1 py-1.5 rounded text-xs font-bold border transition-all ${selectedTable.shape === "round" ? "bg-primary text-white border-primary" : "border-border text-muted-foreground hover:border-primary/50"}`}
                >● עגול</button>
              </div>
            </div>

            <Button
              size="sm" variant="destructive" className="w-full"
              onClick={deleteSelected}
              data-testid="delete-table-btn"
            >
              <Trash2 className="w-3 h-3 ml-1" /> מחק שולחן
            </Button>
          </div>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        גרור שולחנות כדי למקם אותם. לחץ על שולחן לבחירה ועריכת פרטיו.
        {localTables.length > 0 && ` סה״כ ${localTables.length} שולחנות.`}
      </p>
    </div>
  );
}

// ─── Main Admin Page ───────────────────────────────────────────────────────

export default function Admin() {
  const { user: authUser } = useAuth();
  const [, setLocation] = useLocation();
  const { data: tasks = [], isLoading: tasksLoading } = useTasks();
  const { data: users = [], isLoading: usersLoading } = useUsers();

  const me = users.find((u) => u.id === (authUser as any)?.id);

  if (tasksLoading || usersLoading) {
    return (
      <div className="p-6 space-y-4" dir="rtl">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-3 gap-3">
          {[1,2,3,4,5,6].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
      </div>
    );
  }

  if (!me || me.role !== "admin") {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 p-6" dir="rtl">
        <AlertTriangle className="w-12 h-12 text-destructive" />
        <h2 className="text-xl font-bold text-foreground">גישה אסורה</h2>
        <p className="text-muted-foreground text-sm">רק מנהלים יכולים לגשת לפאנל זה</p>
        <Button onClick={() => setLocation("/")}>חזרה לדשבורד</Button>
      </div>
    );
  }

  const tabs = [
    { value: "dashboard",      label: "דשבורד",      icon: LayoutDashboard },
    { value: "workers",        label: "עובדים",       icon: Users },
    { value: "tasks",          label: "משימות",       icon: ChefHat },
    { value: "chat",           label: "צ'אט",         icon: MessageCircle },
    { value: "permissions",    label: "הרשאות",       icon: Lock },
    { value: "announcements",  label: "הודעות",       icon: Bell },
    { value: "access",         label: "גישה",         icon: Key },
    { value: "stats",          label: "סטטיסטיקות",  icon: BarChart2 },
    { value: "logs",           label: "יומן",         icon: ScrollText },
    { value: "settings",       label: "הגדרות",       icon: Settings2 },
    { value: "floorplan",      label: "מפת מסעדה",    icon: MapPin },
  ];

  return (
    <div className="p-3 sm:p-4 lg:p-6 h-full overflow-auto" dir="rtl">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4 sm:mb-6">
        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
        </div>
        <div>
          <h1 className="text-lg sm:text-xl font-black text-foreground">פאנל מנהל</h1>
          <p className="text-xs text-muted-foreground hidden sm:block">ניהול מלא של מערכת המטבח</p>
        </div>
      </div>

      <Tabs defaultValue="dashboard" dir="rtl">
        <div className="overflow-x-auto -mx-3 sm:-mx-4 lg:-mx-6 px-3 sm:px-4 lg:px-6 pb-1 mb-5">
          <TabsList className="inline-flex w-max h-auto gap-1 bg-muted/40 p-1 rounded-xl">
            {tabs.map((t) => (
              <TabsTrigger
                key={t.value}
                value={t.value}
                className="flex items-center gap-1.5 data-[state=active]:bg-card data-[state=active]:shadow-sm rounded-lg text-sm whitespace-nowrap px-3 py-2 min-h-[40px]"
                data-testid={`admin-tab-${t.value}`}
              >
                <t.icon className="w-3.5 h-3.5 shrink-0" />
                <span>{t.label}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="dashboard">
          <DashboardTab tasks={tasks} users={users} />
        </TabsContent>
        <TabsContent value="workers">
          <WorkersTab users={users} me={me} />
        </TabsContent>
        <TabsContent value="tasks">
          <TasksTab tasks={tasks} users={users} />
        </TabsContent>
        <TabsContent value="chat">
          <ChatTab users={users} me={me} />
        </TabsContent>
        <TabsContent value="permissions">
          <PermissionsTab users={users} />
        </TabsContent>
        <TabsContent value="announcements">
          <AnnouncementsTab />
        </TabsContent>
        <TabsContent value="access">
          <AccessTab />
        </TabsContent>
        <TabsContent value="stats">
          <StatsTab tasks={tasks} users={users} />
        </TabsContent>
        <TabsContent value="logs">
          <LogsTab users={users} />
        </TabsContent>
        <TabsContent value="settings">
          <SettingsTab />
        </TabsContent>
        <TabsContent value="floorplan">
          <TableMapEditor />
        </TabsContent>
      </Tabs>
    </div>
  );
}
