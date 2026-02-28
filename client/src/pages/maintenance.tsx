import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertMaintenanceLogSchema, type MaintenanceLog, type User } from "@shared/schema";
import { 
  Plus, 
  Wrench, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  MoreVertical, 
  Trash2, 
  Filter,
  AlertTriangle
} from "lucide-react";
import { format } from "date-fns";
import { he } from "date-fns/locale";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Skeleton } from "@/components/ui/skeleton";

const PRIORITY_LABELS: Record<string, { label: string; color: string }> = {
  low: { label: "נמוכה", color: "bg-slate-500/10 text-slate-500 border-slate-500/20" },
  medium: { label: "בינונית", color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20" },
  high: { label: "גבוהה", color: "bg-orange-500/10 text-orange-600 border-orange-500/20" },
  urgent: { label: "דחוף", color: "bg-red-500/10 text-red-600 border-red-500/20" },
};

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  open: { label: "פתוח", color: "bg-blue-500/10 text-blue-600 border-blue-500/20" },
  in_progress: { label: "בטיפול", color: "bg-amber-500/10 text-amber-600 border-amber-500/20" },
  resolved: { label: "טופל", color: "bg-green-500/10 text-green-600 border-green-500/20" },
};

export default function MaintenancePage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");

  const { data: logs, isLoading: logsLoading } = useQuery<MaintenanceLog[]>({
    queryKey: ["/api/maintenance"],
  });

  const { data: users, isLoading: usersLoading } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/maintenance", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/maintenance"] });
      setIsAddDialogOpen(false);
      toast({ title: "דיווח תחזוקה נוצר בהצלחה" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await apiRequest("PUT", `/api/maintenance/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/maintenance"] });
      toast({ title: "הדיווח עודכן" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/maintenance/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/maintenance"] });
      toast({ title: "הדיווח נמחק" });
    },
  });

  const form = useForm({
    resolver: zodResolver(insertMaintenanceLogSchema),
    defaultValues: {
      title: "",
      description: "",
      equipment: "",
      priority: "medium",
      status: "open",
      assignedTo: null,
    },
  });

  const filteredLogs = logs?.filter((log) => {
    const matchesStatus = statusFilter === "all" || log.status === statusFilter;
    const matchesPriority = priorityFilter === "all" || log.priority === priorityFilter;
    return matchesStatus && matchesPriority;
  });

  const stats = {
    totalOpen: logs?.filter(l => l.status !== "resolved").length || 0,
    urgent: logs?.filter(l => l.priority === "urgent" && l.status !== "resolved").length || 0,
    resolvedToday: logs?.filter(l => {
      if (!l.resolvedAt) return false;
      const today = new Date();
      const resolvedDate = new Date(l.resolvedAt);
      return resolvedDate.getDate() === today.getDate() &&
             resolvedDate.getMonth() === today.getMonth() &&
             resolvedDate.getFullYear() === today.getFullYear();
    }).length || 0,
  };

  if (logsLoading || usersLoading) {
    return (
      <div className="p-6 space-y-6" dir="rtl">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-48 w-full" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6" dir="rtl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">תחזוקה ותקלות</h1>
          <p className="text-muted-foreground mt-1">ניהול ומעקב אחר תקלות בציוד המטבח והמסעדה</p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2" data-testid="button-add-log">
              <Plus className="w-4 h-4" />
              דיווח חדש
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md" dir="rtl">
            <DialogHeader>
              <DialogTitle>דיווח על תקלה חדשה</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit((data) => createMutation.mutate(data))} className="space-y-4">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>כותרת</FormLabel>
                      <FormControl>
                        <Input placeholder="מה הבעיה?" {...field} data-testid="input-title" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="equipment"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>ציוד / מיקום</FormLabel>
                      <FormControl>
                        <Input placeholder="למשל: תנור ראשי, מקרר בר" {...field} value={field.value || ""} data-testid="input-equipment" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>תיאור הבעיה</FormLabel>
                      <FormControl>
                        <Textarea placeholder="פרט על התקלה..." {...field} value={field.value || ""} data-testid="input-description" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="priority"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>עדיפות</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-priority">
                              <SelectValue placeholder="בחר עדיפות" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="low">נמוכה</SelectItem>
                            <SelectItem value="medium">בינונית</SelectItem>
                            <SelectItem value="high">גבוהה</SelectItem>
                            <SelectItem value="urgent">דחוף</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="assignedTo"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>אחראי לטיפול</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || undefined}>
                          <FormControl>
                            <SelectTrigger data-testid="select-assigned-to">
                              <SelectValue placeholder="בחר עובד" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {users?.map((u) => (
                              <SelectItem key={u.id} value={u.id}>
                                {u.firstName} {u.lastName}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <DialogFooter className="pt-4">
                  <Button type="submit" className="w-full" disabled={createMutation.isPending} data-testid="button-submit-log">
                    שלח דיווח
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-blue-500/5 border-blue-500/20">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-blue-500/10 rounded-full">
              <Clock className="w-6 h-6 text-blue-500" />
            </div>
            <div>
              <p className="text-sm text-blue-600/80 font-medium">קריאות פתוחות</p>
              <p className="text-2xl font-bold text-blue-600" data-testid="text-total-open">{stats.totalOpen}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-red-500/5 border-red-500/20">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-red-500/10 rounded-full">
              <AlertTriangle className="w-6 h-6 text-red-500" />
            </div>
            <div>
              <p className="text-sm text-red-600/80 font-medium">קריאות דחופות</p>
              <p className="text-2xl font-bold text-red-600" data-testid="text-urgent-open">{stats.urgent}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-green-500/5 border-green-500/20">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-green-500/10 rounded-full">
              <CheckCircle2 className="w-6 h-6 text-green-500" />
            </div>
            <div>
              <p className="text-sm text-green-600/80 font-medium">טופלו היום</p>
              <p className="text-2xl font-bold text-green-600" data-testid="text-resolved-today">{stats.resolvedToday}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-sm font-medium text-muted-foreground flex items-center gap-1.5">
          <Filter className="w-3.5 h-3.5" /> סטטוס:
        </span>
        {[
          { value: "all", label: "הכל" },
          { value: "open", label: "פתוח" },
          { value: "in_progress", label: "בטיפול" },
          { value: "resolved", label: "טופל" },
        ].map((f) => (
          <button
            key={f.value}
            onClick={() => setStatusFilter(f.value)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              statusFilter === f.value ? "bg-primary text-primary-foreground" : "bg-muted/60 text-muted-foreground hover:bg-muted"
            }`}
            data-testid={`filter-status-${f.value}`}
          >
            {f.label}
          </button>
        ))}
        <span className="text-sm font-medium text-muted-foreground mr-2">עדיפות:</span>
        {[
          { value: "all", label: "הכל" },
          { value: "urgent", label: "דחוף" },
          { value: "high", label: "גבוהה" },
          { value: "medium", label: "בינונית" },
          { value: "low", label: "נמוכה" },
        ].map((f) => (
          <button
            key={f.value}
            onClick={() => setPriorityFilter(f.value)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              priorityFilter === f.value ? "bg-primary text-primary-foreground" : "bg-muted/60 text-muted-foreground hover:bg-muted"
            }`}
            data-testid={`filter-priority-${f.value}`}
          >
            {f.label}
          </button>
        ))}
        <span className="mr-auto text-xs text-muted-foreground">{filteredLogs?.length || 0} דיווחים</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredLogs?.map((log) => {
          const assignedUser = users?.find(u => u.id === log.assignedTo);
          return (
            <Card key={log.id} className="hover-elevate overflow-hidden" data-testid={`card-maintenance-${log.id}`}>
              <CardHeader className="flex flex-row items-start justify-between gap-2 p-4 pb-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" className={STATUS_LABELS[log.status].color}>
                      {STATUS_LABELS[log.status].label}
                    </Badge>
                    <Badge variant="outline" className={PRIORITY_LABELS[log.priority].color}>
                      {PRIORITY_LABELS[log.priority].label}
                    </Badge>
                  </div>
                  <CardTitle className="text-lg font-bold mt-2">{log.title}</CardTitle>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <MoreVertical className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem 
                      onClick={() => updateMutation.mutate({ id: log.id, data: { status: "in_progress" } })}
                      disabled={log.status === "in_progress"}
                    >
                      סמן בטיפול
                    </DropdownMenuItem>
                    {user?.role === "admin" && (
                      <DropdownMenuItem 
                        className="text-destructive"
                        onClick={() => deleteMutation.mutate(log.id)}
                      >
                        <Trash2 className="w-4 h-4 ml-2" /> מחק דיווח
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </CardHeader>
              <CardContent className="p-4 pt-2 space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Wrench className="w-4 h-4" />
                    <span className="font-medium text-foreground">{log.equipment || "לא צוין מיקום"}</span>
                  </div>
                  <p className="text-sm line-clamp-2">{log.description}</p>
                </div>

                <div className="flex flex-col gap-2 pt-2 border-t border-border">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>נוצר: {format(new Date(log.createdAt!), "dd/MM/yyyy HH:mm", { locale: he })}</span>
                    {log.resolvedAt && (
                      <span className="text-green-600 font-medium">
                        טופל ב-{format(new Date(log.resolvedAt), "dd/MM HH:mm", { locale: he })}
                      </span>
                    )}
                  </div>
                    <div className="flex items-center gap-1 mb-2">
                      <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center">
                        <span className="text-[10px] font-bold text-primary">
                          {assignedUser ? `${assignedUser.firstName?.[0]}${assignedUser.lastName?.[0]}` : "?"}
                        </span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {assignedUser ? `${assignedUser.firstName} ${assignedUser.lastName}` : "לא הוקצה"}
                      </span>
                    </div>

                  {log.status !== "resolved" && (
                    <div className="flex gap-2">
                      {log.status === "open" && (
                        <button
                          className="flex-1 h-10 flex items-center justify-center gap-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-600 font-semibold text-sm transition-all active:scale-95"
                          onClick={() => updateMutation.mutate({ id: log.id, data: { status: "in_progress" } })}
                        >
                          <Clock className="w-3.5 h-3.5" /> התחל טיפול
                        </button>
                      )}
                      <button
                        className="flex-1 h-10 flex items-center justify-center gap-1.5 rounded-lg bg-green-500/10 hover:bg-green-600/20 border border-green-500/30 text-green-600 font-semibold text-sm transition-all active:scale-95"
                        onClick={() => updateMutation.mutate({ id: log.id, data: { status: "resolved", resolvedAt: new Date() } })}
                        data-testid={`button-resolve-${log.id}`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> סמן כטופל
                      </button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
        {filteredLogs?.length === 0 && (
          <div className="col-span-full py-20 text-center space-y-4">
            <div className="bg-muted w-16 h-16 rounded-full flex items-center justify-center mx-auto">
              <AlertCircle className="w-8 h-8 text-muted-foreground" />
            </div>
            <div>
              <p className="text-xl font-medium">לא נמצאו דיווחים</p>
              <p className="text-muted-foreground">נסה לשנות את הסינון או להוסיף דיווח חדש</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
