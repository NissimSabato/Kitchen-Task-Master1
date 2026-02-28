import { useState, useEffect, useMemo, useCallback } from "react";
import { useTasks, useCreateTask, useUpdateTask, useDeleteTask } from "@/hooks/use-tasks";
import { useTemplates, useCreateTemplate, useDeleteTemplate } from "@/hooks/use-templates";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { MenuItem } from "@shared/schema";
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
  ChefHat, Zap, Utensils, Timer, BookTemplate,
  Star, Filter, X, Save, ChevronDown, ChevronUp
} from "lucide-react";
import type { Task, TaskTemplate } from "@shared/schema";

type Status = "new" | "in_progress" | "done";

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

const CATEGORY_FILTERS = [
  { value: "all", label: "הכל" },
  { value: "prep", label: "הכנות" },
  { value: "cook", label: "בישול" },
  { value: "clean", label: "ניקיון" },
  { value: "other", label: "אחר" },
];

const STATION_CONFIG = [
  { value: "all",       label: "הכל",           emoji: "🍽️" },
  { value: "hot",       label: "מטבח חם",        emoji: "🔥" },
  { value: "cold",      label: "קר",             emoji: "❄️" },
  { value: "tabun",     label: "טבון",           emoji: "🪵" },
  { value: "salad_in",  label: "צקר פנימי",      emoji: "🥗" },
  { value: "salad_out", label: "צקר חיצוני",     emoji: "🌿" },
];

const STATION_EMOJI: Record<string, string> = {
  hot: "🔥", cold: "❄️", tabun: "🪵", salad_in: "🥗", salad_out: "🌿",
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
    <span className="flex items-center gap-1 text-xs text-orange-400 font-mono">
      <Timer className="w-3 h-3" /> {elapsed}
    </span>
  );
}

function TaskCard({
  task,
  onEdit,
  stationEmoji,
}: {
  task: Task;
  onEdit: (t: Task) => void;
  stationEmoji?: string;
}) {
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const { toast } = useToast();

  const priorityCfg = PRIORITY_CONFIG[task.priority] ?? PRIORITY_CONFIG.medium;
  const isCrazy = task.priority === "crazy";
  const isNew       = task.status === "new";
  const isProgress  = task.status === "in_progress";
  const isDone      = task.status === "done";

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

  const cardBorder = isDone
    ? "border-emerald-800/50"
    : isProgress
      ? "border-orange-600 ring-1 ring-orange-600/30"
      : "border-card-border";

  const cardBg = isDone
    ? "bg-emerald-950/20"
    : isProgress
      ? "bg-orange-950/30"
      : "";

  return (
    <Card
      className={`border transition-all duration-300 ${cardBorder} ${cardBg} ${isCrazy ? "crazy-priority" : ""} overflow-hidden ${isDone ? "opacity-60" : ""}`}
      data-testid={`task-card-${task.id}`}
    >
      <div className="p-3 cursor-pointer hover:bg-muted/20 transition-colors" onClick={() => onEdit(task)}>
        <div className="flex items-start justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {stationEmoji && (
              <span className="text-base shrink-0">{stationEmoji}</span>
            )}
            <div className="min-w-0">
              <h3 className={`font-bold text-foreground text-sm leading-tight line-clamp-2 ${isDone ? "line-through text-muted-foreground" : ""}`}>
                {task.title}
              </h3>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {isProgress && (
              <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
            )}
            {isDone && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
            <button
              className="text-muted-foreground p-1 hover:text-destructive transition-colors"
              onClick={(e) => { e.stopPropagation(); deleteTask.mutate(task.id); }}
              data-testid={`button-delete-task-${task.id}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {task.description && (
          <p className="text-xs text-muted-foreground mb-2 line-clamp-1">{task.description}</p>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          <Badge className={`text-xs px-2 py-0.5 ${priorityCfg.color} border-0`}>
            {isCrazy && <Zap className="w-3 h-3 inline ml-0.5" />}
            {priorityCfg.label}
          </Badge>
          <Badge variant="outline" className="text-xs px-1.5 py-0.5 border-border text-muted-foreground">
            {CATEGORY_CONFIG[task.category] ?? task.category}
          </Badge>
          {task.timeEstimate && (
            <span className="text-xs text-muted-foreground flex items-center gap-0.5">
              <Clock className="w-3 h-3" /> {task.timeEstimate}′
            </span>
          )}
          {isProgress && <ElapsedTimer startedAt={task.startedAt} />}
        </div>
      </div>

      <div onClick={(e) => e.stopPropagation()}>
        {isNew && (
          <button
            className="w-full h-10 flex items-center justify-center gap-2 bg-orange-900/40 hover:bg-orange-700 border-t border-orange-800/60 text-orange-300 hover:text-white font-bold text-sm transition-all active:scale-95"
            onClick={handleStart}
            data-testid={`button-start-${task.id}`}
          >
            <Play className="w-4 h-4 fill-current" /> התחל עכשיו
          </button>
        )}
        {isProgress && (
          <button
            className="w-full h-11 flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-600 border-t border-emerald-600 text-white font-bold text-base transition-all active:scale-95"
            onClick={handleDone}
            data-testid={`button-done-${task.id}`}
          >
            <CheckCircle2 className="w-5 h-5" /> הוגש ✓
          </button>
        )}
        {isDone && (
          <button
            className="w-full h-8 flex items-center justify-center gap-1 bg-muted/20 hover:bg-muted border-t border-border text-muted-foreground hover:text-foreground text-xs font-medium transition-all"
            onClick={handleUndo}
          >
            ← החזר
          </button>
        )}
      </div>
    </Card>
  );
}

function TaskFormDialog({ open, onClose, task }: { open: boolean; onClose: () => void; task: Task | null }) {
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const createTemplate = useCreateTemplate();
  const deleteTemplate = useDeleteTemplate();
  const { data: templates } = useTemplates();
  const [showTemplates, setShowTemplates] = useState(false);
  const { toast } = useToast();

  const { register, handleSubmit, reset, setValue, watch } = useForm({
    defaultValues: { title: "", description: "", priority: "medium", category: "prep", timeEstimate: "" },
  });

  useEffect(() => {
    if (task) {
      reset({ title: task.title, description: task.description ?? "", priority: task.priority, category: task.category, timeEstimate: task.timeEstimate ? String(task.timeEstimate) : "" });
    } else {
      reset({ title: "", description: "", priority: "medium", category: "prep", timeEstimate: "" });
    }
    setShowTemplates(false);
  }, [task, open, reset]);

  const applyTemplate = (tmpl: TaskTemplate) => {
    reset({ title: tmpl.title, description: tmpl.description ?? "", priority: tmpl.priority, category: tmpl.category, timeEstimate: tmpl.timeEstimate ? String(tmpl.timeEstimate) : "" });
    setShowTemplates(false);
  };

  const saveAsTemplate = () => {
    const values = watch();
    if (!values.title) return;
    createTemplate.mutate({ title: values.title, description: values.description || undefined, priority: values.priority, category: values.category, timeEstimate: values.timeEstimate ? Number(values.timeEstimate) : undefined } as any, {
      onSuccess: () => toast({ title: "תבנית נשמרה!" }),
    });
  };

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
        {!task && (
          <div className="mb-2">
            <Button type="button" variant="outline" size="sm" className="w-full border-dashed border-primary/40 text-primary/80 hover:bg-primary/10" onClick={() => setShowTemplates(!showTemplates)} data-testid="button-show-templates">
              <Star className="w-3.5 h-3.5 ml-1" />
              {showTemplates ? "סגור תבניות" : "בחר מתבנית"}
            </Button>
            {showTemplates && (
              <div className="mt-2 border border-border rounded-lg overflow-hidden">
                {!templates?.length ? (
                  <p className="p-3 text-sm text-muted-foreground text-center">אין תבניות עדיין</p>
                ) : (
                  templates.map((tmpl) => (
                    <div key={tmpl.id} className="flex items-center gap-2 p-2 hover:bg-muted/40 border-b border-border/50 last:border-0">
                      <button className="flex-1 text-right text-sm font-medium text-foreground" onClick={() => applyTemplate(tmpl)} data-testid={`button-template-${tmpl.id}`}>
                        {tmpl.title}
                        <span className="text-xs text-muted-foreground mr-2">{CATEGORY_CONFIG[tmpl.category]} · {PRIORITY_CONFIG[tmpl.priority]?.label}</span>
                      </button>
                      <button onClick={() => deleteTemplate.mutate(tmpl.id)}><X className="w-3.5 h-3.5 text-muted-foreground hover:text-destructive" /></button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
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
                <SelectTrigger className="bg-background border-input mt-1" data-testid="select-priority"><SelectValue /></SelectTrigger>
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
                <SelectTrigger className="bg-background border-input mt-1" data-testid="select-category"><SelectValue /></SelectTrigger>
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
            {!task && (
              <Button type="button" variant="outline" size="icon" title="שמור כתבנית" onClick={saveAsTemplate} className="border-border shrink-0" data-testid="button-save-template">
                <Save className="w-4 h-4" />
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onClose} className="border-border">ביטול</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function Dashboard() {
  const { data: tasks, isLoading } = useTasks();
  const { data: menuItems } = useQuery<MenuItem[]>({ queryKey: ["/api/menu/items"] });
  const { user } = useAuth();
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [stationFilter, setStationFilter] = useState("all");
  const [showDone, setShowDone] = useState(false);

  const stationMap = useMemo(() => {
    const map = new Map<string, string>();
    menuItems?.forEach(item => map.set(item.name, item.station));
    return map;
  }, [menuItems]);

  const getTaskStation = useCallback((title: string) => {
    const dishName = title.split(/ x\d| —/)[0].trim();
    return stationMap.get(dishName);
  }, [stationMap]);

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {[1,2,3,4].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {[1,2,3,4,5,6].map(i => <Skeleton key={i} className="h-36 rounded-xl" />)}
        </div>
      </div>
    );
  }

  const allTasks = tasks ?? [];

  const filteredTasks = allTasks.filter((t) => {
    const catMatch = categoryFilter === "all" || t.category === categoryFilter;
    if (!catMatch) return false;
    if (stationFilter === "all") return true;
    const taskStation = getTaskStation(t.title);
    if (!taskStation) return stationFilter === "hot";
    return taskStation === stationFilter;
  });

  const activeTasks = filteredTasks
    .filter(t => t.status !== "done")
    .sort((a, b) => {
      if (a.status === "in_progress" && b.status !== "in_progress") return -1;
      if (b.status === "in_progress" && a.status !== "in_progress") return 1;
      return new Date(a.createdAt!).getTime() - new Date(b.createdAt!).getTime();
    });

  const doneTasks = filteredTasks
    .filter(t => t.status === "done")
    .sort((a, b) => new Date(b.completedAt ?? b.createdAt!).getTime() - new Date(a.completedAt ?? a.createdAt!).getTime());

  const getStationCount = (station: string) => {
    return allTasks.filter(t => {
      if (t.status === "done") return false;
      if (station === "all") return true;
      const taskStation = getTaskStation(t.title);
      if (!taskStation) return station === "hot";
      return taskStation === station;
    }).length;
  };

  const newCount      = allTasks.filter(t => t.status === "new").length;
  const progressCount = allTasks.filter(t => t.status === "in_progress").length;
  const doneCount     = allTasks.filter(t => t.status === "done").length;

  return (
    <div className="p-3 sm:p-4 lg:p-6 h-full overflow-auto" dir="rtl">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center shrink-0">
            <Utensils className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-black text-foreground">לוח משימות</h1>
            <p className="text-xs text-muted-foreground hidden sm:block">סרוויס בזמן אמת</p>
          </div>
        </div>
        <Button size="sm" className="shrink-0 h-10 px-3 sm:px-4" onClick={() => { setEditingTask(null); setFormOpen(true); }} data-testid="button-new-task">
          <PlusCircle className="w-4 h-4" />
          <span className="mr-1 hidden sm:inline">משימה חדשה</span>
          <span className="mr-1 sm:hidden">חדש</span>
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        <Card className="p-2.5 bg-card border-card-border text-center">
          <div className="text-2xl font-black text-slate-300">{newCount}</div>
          <div className="text-xs text-muted-foreground">ממתינות</div>
        </Card>
        <Card className="p-2.5 bg-orange-950/40 border-orange-800/60 text-center">
          <div className="text-2xl font-black text-orange-400">{progressCount}</div>
          <div className="text-xs text-muted-foreground">בעבודה 🔥</div>
        </Card>
        <Card className="p-2.5 bg-emerald-950/30 border-emerald-800/40 text-center">
          <div className="text-2xl font-black text-emerald-400">{doneCount}</div>
          <div className="text-xs text-muted-foreground">הוגש ✓</div>
        </Card>
      </div>

      {/* Station Filter */}
      <div className="flex gap-2 mb-3 overflow-x-auto pb-1 no-scrollbar">
        {STATION_CONFIG.map((s) => {
          const active = stationFilter === s.value;
          const count  = getStationCount(s.value);
          return (
            <button
              key={s.value}
              onClick={() => setStationFilter(s.value)}
              className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                active
                  ? "bg-orange-600 text-white shadow-lg shadow-orange-900/20"
                  : "bg-slate-800/40 text-slate-400 border border-slate-700 hover:bg-slate-800"
              }`}
              data-testid={`station-filter-${s.value}`}
            >
              <span>{s.emoji}</span>
              {s.label}
              <span className={`px-1.5 rounded-md text-xs ${active ? "bg-orange-500 text-orange-50" : "bg-slate-700 text-slate-300"}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Category Filter */}
      <div className="flex gap-2 mb-4 overflow-x-auto pb-1 no-scrollbar border-t border-border/20 pt-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground ml-2 shrink-0">
          <Filter className="w-3.5 h-3.5" />
        </div>
        {CATEGORY_FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setCategoryFilter(f.value)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              categoryFilter === f.value
                ? "bg-primary text-primary-foreground"
                : "bg-muted/60 text-muted-foreground hover:bg-muted"
            }`}
            data-testid={`filter-${f.value}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Active Tasks — FLAT GRID (tasks stay in place, only color changes) */}
      {activeTasks.length === 0 && doneTasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 gap-3 text-center">
          <ChefHat className="w-12 h-12 text-muted-foreground/30" />
          <p className="text-muted-foreground text-sm">אין משימות פעילות</p>
          <Button size="sm" variant="outline" onClick={() => { setEditingTask(null); setFormOpen(true); }}>
            <PlusCircle className="w-4 h-4 ml-1" /> הוסף משימה
          </Button>
        </div>
      ) : (
        <>
          {activeTasks.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 mb-4">
              {activeTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onEdit={(t) => { setEditingTask(t); setFormOpen(true); }}
                  stationEmoji={STATION_EMOJI[getTaskStation(task.title) ?? ""] ?? undefined}
                />
              ))}
            </div>
          )}

          {/* Done section — collapsible */}
          {doneTasks.length > 0 && (
            <div className="border-t border-border/40 pt-3">
              <button
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-3 font-semibold"
                onClick={() => setShowDone(!showDone)}
                data-testid="button-toggle-done"
              >
                {showDone ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                הוגש ({doneTasks.length})
              </button>
              {showDone && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {doneTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      onEdit={(t) => { setEditingTask(t); setFormOpen(true); }}
                      stationEmoji={STATION_EMOJI[getTaskStation(task.title) ?? ""] ?? undefined}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      <TaskFormDialog
        open={formOpen}
        onClose={() => { setFormOpen(false); setEditingTask(null); }}
        task={editingTask}
      />
    </div>
  );
}
