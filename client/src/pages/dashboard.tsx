import { useState, useEffect } from "react";
import { useTasks, useCreateTask, useUpdateTask, useDeleteTask } from "@/hooks/use-tasks";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import confetti from "canvas-confetti";
import {
  Flame, CheckCircle2, Clock, Trash2, PlusCircle, Play,
  ChefHat, Zap, Utensils, AlertTriangle, Timer
} from "lucide-react";
import type { Task } from "@shared/schema";

type Status = "new" | "in_progress" | "done";

const STATUS_CONFIG: Record<Status, { label: string; color: string; icon: any; colBg: string; colBorder: string }> = {
  new:         { label: "משימות חדשות",  color: "text-slate-300",  icon: Clock,        colBg: "bg-slate-800/60",   colBorder: "border-slate-700" },
  in_progress: { label: "על האש",        color: "text-orange-400",  icon: Flame,        colBg: "bg-orange-950/40", colBorder: "border-orange-800" },
  done:        { label: "הוגש!",         color: "text-emerald-400", icon: CheckCircle2, colBg: "bg-emerald-950/40", colBorder: "border-emerald-800" },
};

const PRIORITY_CONFIG: Record<string, { label: string; color: string }> = {
  low:    { label: "נמוכה",    color: "bg-slate-700 text-slate-200" },
  medium: { label: "בינונית",  color: "bg-blue-900 text-blue-200" },
  high:   { label: "גבוהה",    color: "bg-red-900 text-red-300" },
  crazy:  { label: "מטורף!!!",  color: "bg-yellow-500 text-black" },
};

const CATEGORY_CONFIG: Record<string, string> = {
  prep:  "הכנות",
  cook:  "בישול",
  clean: "ניקיון",
  other: "אחר",
};

function ElapsedTimer({ startedAt }: { startedAt: Date | string | null }) {
  const [elapsed, setElapsed] = useState("");

  useEffect(() => {
    if (!startedAt) { setElapsed(""); return; }
    const calc = () => {
      const secs = Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
      const m = Math.floor(secs / 60);
      const s = secs % 60;
      setElapsed(`${m}:${String(s).padStart(2, "0")}`);
    };
    calc();
    const iv = setInterval(calc, 1000);
    return () => clearInterval(iv);
  }, [startedAt]);

  if (!elapsed) return null;
  return (
    <span className="flex items-center gap-1 text-xs text-orange-400 timer-live font-mono">
      <Timer className="w-3 h-3" /> {elapsed}
    </span>
  );
}

function TaskCard({ task, onEdit }: { task: Task; onEdit: (t: Task) => void }) {
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const { toast } = useToast();

  const priorityCfg = PRIORITY_CONFIG[task.priority] ?? PRIORITY_CONFIG.medium;
  const isCrazy = task.priority === "crazy";

  const handleStart = () => {
    updateTask.mutate({ id: task.id, status: "in_progress" } as any);
  };

  const handleDone = () => {
    updateTask.mutate({ id: task.id, status: "done" } as any, {
      onSuccess: () => {
        confetti({ particleCount: 180, spread: 90, origin: { y: 0.6 }, colors: ["#f97316", "#22c55e", "#fbbf24"] });
        toast({ title: "מצוין! משימה הושלמה!" });
      },
    });
  };

  const handleUndo = () => updateTask.mutate({ id: task.id, status: "new" } as any);

  return (
    <Card
      className={`p-4 border cursor-pointer hover-elevate transition-all ${
        task.status === "in_progress" ? "border-orange-700 task-in-progress" : "border-card-border"
      } ${isCrazy ? "crazy-priority" : ""}`}
      onClick={() => onEdit(task)}
      data-testid={`task-card-${task.id}`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <h3 className="font-bold text-foreground text-sm leading-tight line-clamp-2 flex-1">{task.title}</h3>
        <button
          className="text-muted-foreground visibility-hidden group-hover:visible shrink-0"
          onClick={(e) => { e.stopPropagation(); deleteTask.mutate(task.id); }}
          data-testid={`button-delete-task-${task.id}`}
        >
          <Trash2 className="w-4 h-4 text-destructive/70" />
        </button>
      </div>

      {task.description && (
        <p className="text-xs text-muted-foreground mb-2 line-clamp-2">{task.description}</p>
      )}

      <div className="flex flex-wrap items-center gap-1.5 mb-3">
        <Badge className={`text-xs px-2 py-0.5 ${priorityCfg.color} border-0`}>
          {isCrazy && <Zap className="w-3 h-3 inline mr-0.5" />}
          {priorityCfg.label}
        </Badge>
        <Badge variant="outline" className="text-xs px-2 py-0.5 border-border text-muted-foreground">
          {CATEGORY_CONFIG[task.category] ?? task.category}
        </Badge>
        {task.timeEstimate && (
          <span className="text-xs text-muted-foreground flex items-center gap-0.5">
            <Clock className="w-3 h-3" /> {task.timeEstimate} דק'
          </span>
        )}
      </div>

      {task.status === "in_progress" && <ElapsedTimer startedAt={task.startedAt} />}

      <div className="flex gap-2 mt-2" onClick={(e) => e.stopPropagation()}>
        {task.status === "new" && (
          <Button size="sm" variant="outline" className="flex-1 text-xs border-orange-700 text-orange-400" onClick={handleStart} data-testid={`button-start-${task.id}`}>
            <Play className="w-3 h-3 ml-1" /> התחל
          </Button>
        )}
        {task.status === "in_progress" && (
          <Button size="sm" className="flex-1 text-xs bg-emerald-700 text-white" onClick={handleDone} data-testid={`button-done-${task.id}`}>
            <CheckCircle2 className="w-3 h-3 ml-1" /> סיים
          </Button>
        )}
        {task.status === "done" && (
          <Button size="sm" variant="outline" className="flex-1 text-xs text-muted-foreground" onClick={handleUndo}>
            בטל
          </Button>
        )}
      </div>
    </Card>
  );
}

function TaskFormDialog({ open, onClose, task }: { open: boolean; onClose: () => void; task: Task | null }) {
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const { register, handleSubmit, reset, setValue, watch } = useForm({
    defaultValues: {
      title: "", description: "", priority: "medium", category: "prep", timeEstimate: "",
    },
  });

  useEffect(() => {
    if (task) {
      reset({ title: task.title, description: task.description ?? "", priority: task.priority, category: task.category, timeEstimate: task.timeEstimate ? String(task.timeEstimate) : "" });
    } else {
      reset({ title: "", description: "", priority: "medium", category: "prep", timeEstimate: "" });
    }
  }, [task, open, reset]);

  const onSubmit = (data: any) => {
    const payload = { ...data, timeEstimate: data.timeEstimate ? Number(data.timeEstimate) : undefined };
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
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <Label>כותרת *</Label>
            <Input {...register("title", { required: true })} placeholder="מה צריך לעשות?" className="bg-background border-input mt-1" data-testid="input-task-title" />
          </div>
          <div>
            <Label>תיאור</Label>
            <Textarea {...register("description")} placeholder="פרטים נוספים..." className="bg-background border-input mt-1 resize-none" rows={3} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>עדיפות</Label>
              <Select defaultValue={watch("priority")} onValueChange={(v) => setValue("priority", v)}>
                <SelectTrigger className="bg-background border-input mt-1" data-testid="select-priority">
                  <SelectValue />
                </SelectTrigger>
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
                <SelectTrigger className="bg-background border-input mt-1" data-testid="select-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover border-popover-border">
                  <SelectItem value="prep">הכנות</SelectItem>
                  <SelectItem value="cook">בישול</SelectItem>
                  <SelectItem value="clean">ניקיון</SelectItem>
                  <SelectItem value="other">אחר</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>זמן משוער (דקות)</Label>
            <Input type="number" {...register("timeEstimate")} placeholder="15" className="bg-background border-input mt-1" />
          </div>
          <div className="flex gap-2 pt-2">
            <Button type="submit" className="flex-1" disabled={createTask.isPending || updateTask.isPending} data-testid="button-save-task">
              {task ? "שמור שינויים" : "הוסף משימה"}
            </Button>
            <Button type="button" variant="outline" onClick={onClose} className="border-border">ביטול</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function Dashboard() {
  const { data: tasks, isLoading } = useTasks();
  const { user } = useAuth();
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const columns: Status[] = ["new", "in_progress", "done"];

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="space-y-3">
              <Skeleton className="h-8 w-36" />
              {[1, 2, 3].map((j) => <Skeleton key={j} className="h-32 w-full rounded-xl" />)}
            </div>
          ))}
        </div>
      </div>
    );
  }

  const grouped = columns.reduce((acc, s) => {
    acc[s] = tasks?.filter((t) => t.status === s) ?? [];
    return acc;
  }, {} as Record<Status, Task[]>);

  return (
    <div className="p-3 sm:p-4 lg:p-6 h-full overflow-auto" dir="rtl">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 sm:mb-6 gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center shrink-0">
            <Utensils className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-black text-foreground">לוח המטבח</h1>
            <p className="text-xs text-muted-foreground hidden sm:block">סרוויס בזמן אמת</p>
          </div>
        </div>
        <Button size="sm" className="shrink-0 h-10 px-3 sm:px-4" onClick={() => { setEditingTask(null); setFormOpen(true); }} data-testid="button-new-task">
          <PlusCircle className="w-4 h-4" />
          <span className="mr-1 hidden sm:inline">משימה חדשה</span>
          <span className="mr-1 sm:hidden">חדש</span>
        </Button>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-4 sm:mb-6">
        {columns.map((s) => {
          const cfg = STATUS_CONFIG[s];
          return (
            <Card key={s} className="p-2.5 sm:p-3 bg-card border-card-border text-center">
              <div className={`text-xl sm:text-2xl font-black ${cfg.color}`}>{grouped[s].length}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{cfg.label}</div>
            </Card>
          );
        })}
      </div>

      {/* KDS Board */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 lg:gap-6">
        {columns.map((status) => {
          const cfg = STATUS_CONFIG[status];
          const Icon = cfg.icon;
          const colTasks = grouped[status];

          return (
            <div key={status} className={`rounded-2xl p-4 border ${cfg.colBg} ${cfg.colBorder}`}>
              <div className="flex items-center justify-between mb-4">
                <h2 className={`font-bold flex items-center gap-2 ${cfg.color}`}>
                  <Icon className="w-4 h-4" /> {cfg.label}
                </h2>
                <Badge variant="outline" className="border-border text-muted-foreground text-xs">
                  {colTasks.length}
                </Badge>
              </div>
              <div className="space-y-3 min-h-[200px]">
                {colTasks.map((task) => (
                  <TaskCard key={task.id} task={task} onEdit={(t) => { setEditingTask(t); setFormOpen(true); }} />
                ))}
                {colTasks.length === 0 && (
                  <div className="flex flex-col items-center justify-center h-32 text-center">
                    <ChefHat className="w-8 h-8 text-muted-foreground/30 mb-2" />
                    <p className="text-xs text-muted-foreground/50">אין משימות כאן</p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <TaskFormDialog
        open={formOpen}
        onClose={() => { setFormOpen(false); setEditingTask(null); }}
        task={editingTask}
      />
    </div>
  );
}
