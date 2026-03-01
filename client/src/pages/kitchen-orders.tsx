import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Clock, CheckCircle2, Flame, ChefHat, Timer,
  ArrowRight, ExternalLink, Zap, Eye, EyeOff
} from "lucide-react";
import type { Order, OrderItem, Task, MenuItem } from "@shared/schema";

type OrderWithItems = Order & { items: OrderItem[] };

// ─── Station config ───────────────────────────────────────────────────────────

const STATIONS = [
  { value: "all",       label: "הכל",           emoji: "🍽️", color: "from-slate-700 to-slate-800",    border: "border-slate-600",   text: "text-slate-100"  },
  { value: "hot",       label: "מטבח חם",        emoji: "🔥", color: "from-red-950 to-orange-950",     border: "border-orange-700",  text: "text-orange-100" },
  { value: "cold",      label: "קר",             emoji: "❄️", color: "from-sky-950 to-blue-950",       border: "border-sky-700",     text: "text-sky-100"    },
  { value: "tabun",     label: "טבון",           emoji: "🪵", color: "from-amber-950 to-yellow-950",   border: "border-amber-700",   text: "text-amber-100"  },
  { value: "salad_in",  label: "צקר פנימי",      emoji: "🥗", color: "from-green-950 to-emerald-950",  border: "border-green-700",   text: "text-green-100"  },
  { value: "salad_out", label: "צקר חיצוני",     emoji: "🌿", color: "from-teal-950 to-cyan-950",      border: "border-teal-700",    text: "text-teal-100"   },
];

const STATION_MAP = Object.fromEntries(STATIONS.map(s => [s.value, s]));

// Expediter stations — see ALL items and use 2-step "call waiter" flow
const EXPEDITER_STATIONS = new Set(["salad_in", "salad_out"]);

const COURSE_LABELS: Record<number, string> = { 1: "ר׳", 2: "ע׳", 3: "ק׳" };
const COURSE_FULL:   Record<number, string>  = { 1: "ראשונות", 2: "עיקריות", 3: "קינוחים" };

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getParamStation(): string | null {
  return new URLSearchParams(window.location.search).get("station");
}

function setParamStation(station: string | null) {
  const url = new URL(window.location.href);
  if (station) url.searchParams.set("station", station);
  else url.searchParams.delete("station");
  history.pushState({}, "", url.toString());
}

// ─── Elapsed Timer ────────────────────────────────────────────────────────────

function ElapsedTimer({ createdAt }: { createdAt: string | Date }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = new Date(createdAt).getTime();
    const update = () => setElapsed(Math.floor((Date.now() - start) / 1000));
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [createdAt]);

  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;
  const isUrgent  = mins >= 15;
  const isWarning = mins >= 8;

  return (
    <span className={`font-mono text-sm font-black tabular-nums ${
      isUrgent ? "text-red-400 animate-pulse" : isWarning ? "text-amber-400" : "text-slate-400"
    }`}>
      {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
    </span>
  );
}

// ─── BonItem ──────────────────────────────────────────────────────────────────

function BonItem({
  item, task, onAdvance, isPending, showStation, itemStation,
  manualStatus, onManualAdvance, isExpediter, onCallWaiter,
}: {
  item: OrderItem;
  task: Task | undefined;
  onAdvance: () => void;
  isPending: boolean;
  showStation?: boolean;
  itemStation?: string;
  manualStatus?: "in_progress" | "done";
  onManualAdvance?: () => void;
  isExpediter?: boolean;
  onCallWaiter?: () => void;
}) {
  if (item.isCancelled) {
    return (
      <div className="flex items-center gap-2 py-1.5 px-2 opacity-40">
        <span className="text-xs line-through text-slate-500 flex-1">
          {item.dishName}{item.quantity > 1 ? ` ×${item.quantity}` : ""}
        </span>
        <span className="text-xs text-slate-600">בוטל</span>
      </div>
    );
  }

  const isDone         = manualStatus === "done";
  const waiterCalled   = manualStatus === "in_progress"; // expediter: step 1 done
  const isTaskDone     = task?.status === "done";
  const isTaskProgress = task?.status === "in_progress";
  const stationCfg     = itemStation ? STATION_MAP[itemStation] : null;

  // Item disappears when done
  if (isDone || isTaskDone) return null;

  // ── EXPEDITER MODE: two-step flow ──────────────────────────────
  if (isExpediter) {
    if (waiterCalled) {
      return (
        <div className="flex items-center gap-2 py-1.5 px-2 rounded bg-green-900/40 border-r-2 border-green-500">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-base animate-pulse">🔔</span>
              <span className="text-sm font-bold text-green-200">{item.dishName}</span>
              {item.quantity > 1 && <span className="text-sm font-black text-green-300">×{item.quantity}</span>}
              {(item.course ?? 1) > 1 && (
                <span className="text-xs font-mono text-slate-400 border border-slate-600 px-1 rounded">
                  {COURSE_LABELS[item.course ?? 1]}
                </span>
              )}
              {showStation && stationCfg && (
                <span className="text-xs bg-slate-700/60 px-1 rounded text-slate-400">{stationCfg.emoji}</span>
              )}
            </div>
            <p className="text-xs text-green-400 mt-0.5 pr-5">ממתין למלצר...</p>
            {item.notes && <p className="text-xs text-amber-300 mt-0.5 pr-5">⚠ {item.notes}</p>}
          </div>
          <button
            onClick={onManualAdvance}
            data-testid={`served-item-${item.id}`}
            className="shrink-0 h-8 px-2.5 rounded text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white transition-all active:scale-95"
          >
            ✓ הוגש
          </button>
        </div>
      );
    }
    return (
      <div className="flex items-center gap-2 py-1.5 px-2 rounded bg-slate-800/40">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="w-3.5 h-3.5 rounded-full border border-slate-600 shrink-0" />
            <span className="text-sm font-bold text-white">{item.dishName}</span>
            {item.quantity > 1 && <span className="text-sm font-black text-orange-300">×{item.quantity}</span>}
            {(item.course ?? 1) > 1 && (
              <span className="text-xs font-mono text-slate-400 border border-slate-600 px-1 rounded">
                {COURSE_LABELS[item.course ?? 1]}
              </span>
            )}
            {showStation && stationCfg && (
              <span className="text-xs bg-slate-700/60 px-1 rounded text-slate-400">{stationCfg.emoji}</span>
            )}
          </div>
          {item.notes && <p className="text-xs text-amber-300 mt-0.5 pr-5">⚠ {item.notes}</p>}
        </div>
        <button
          onClick={onCallWaiter}
          data-testid={`call-waiter-${item.id}`}
          className="shrink-0 h-8 px-2.5 rounded text-xs font-black bg-orange-700 hover:bg-orange-600 text-white transition-all active:scale-95"
        >
          🔔 קרא למלצר
        </button>
      </div>
    );
  }

  // ── NORMAL KITCHEN MODE ─────────────────────────────────────────
  const isInProgress = !isDone && (isTaskProgress || manualStatus === "in_progress");

  const handleClick = () => {
    if (item.taskId && task) {
      onAdvance();
    } else {
      onManualAdvance?.();
    }
  };

  return (
    <div className={`flex items-center gap-2 py-1.5 px-2 rounded transition-all duration-200
      ${isInProgress ? "bg-orange-950/60 border-r-2 border-orange-500" : "bg-slate-800/40"}`}>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          {isInProgress
            ? <Flame className="w-3.5 h-3.5 text-orange-400 shrink-0 animate-pulse" />
            : <span className="w-3.5 h-3.5 rounded-full border border-slate-600 shrink-0" />
          }
          <span className="text-sm font-bold text-white">
            {item.dishName}
          </span>
          {item.quantity > 1 && (
            <span className="text-sm font-black text-orange-300">×{item.quantity}</span>
          )}
          {(item.course ?? 1) > 1 && (
            <span className="text-xs font-mono text-slate-400 border border-slate-600 px-1 rounded">
              {COURSE_LABELS[item.course ?? 1]}
            </span>
          )}
          {showStation && stationCfg && (
            <span className="text-xs bg-slate-700/60 px-1 rounded text-slate-400">
              {stationCfg.emoji}
            </span>
          )}
        </div>
        {item.notes && (
          <p className="text-xs text-amber-300 mt-0.5 pr-5">⚠ {item.notes}</p>
        )}
      </div>
      <button
        onClick={handleClick}
        disabled={isPending}
        data-testid={`done-item-${item.id}`}
        title={isInProgress ? "סמן כהוגש" : "התחל הכנה"}
        className={`shrink-0 h-8 px-2.5 rounded text-xs font-black transition-all active:scale-95
          ${isInProgress
            ? "bg-emerald-600 hover:bg-emerald-500 text-white"
            : "bg-orange-700 hover:bg-orange-600 text-white"
          }`}
      >
        {isInProgress ? "✓ הוגש" : "▶ התחל"}
      </button>
    </div>
  );
}

// ─── BonCard ──────────────────────────────────────────────────────────────────

function BonCard({
  order, tasks, stationMap, stationFilter, manualStatusMap, onManualAdvance, onCallWaiter, isDoneView,
}: {
  order: OrderWithItems;
  tasks: Task[];
  stationMap: Map<string, string>;
  stationFilter: string;
  manualStatusMap: Map<number, "in_progress" | "done">;
  onManualAdvance: (itemId: number) => void;
  onCallWaiter: (itemId: number) => void;
  isDoneView?: boolean;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();

  const isExpediter = EXPEDITER_STATIONS.has(stationFilter);

  const taskMutation = useMutation({
    mutationFn: async ({ taskId, currentStatus }: { taskId: number; currentStatus: string }) => {
      const nextStatus = currentStatus === "new" ? "in_progress" : "done";
      const res = await apiRequest("PUT", `/api/tasks/${taskId}`, { status: nextStatus });
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/tasks"] });
      qc.invalidateQueries({ queryKey: ["/api/orders"] });
    },
    onError: () => toast({ title: "שגיאה בעדכון", variant: "destructive" }),
  });

  // Expediter and "all" see ALL items; other stations see only their items
  const visibleItems = (stationFilter === "all" || isExpediter)
    ? order.items
    : order.items.filter(i => (stationMap.get(i.dishName) ?? "hot") === stationFilter);

  if (visibleItems.length === 0) return null;

  const activeItems = order.items.filter(i => !i.isCancelled);
  const doneCount  = activeItems.filter(i => {
    const task = tasks.find(t => t.id === i.taskId);
    return task?.status === "done" || manualStatusMap.get(i.id) === "done";
  }).length;
  const totalCount = activeItems.length;

  const hasMultipleCourses = new Set(visibleItems.map(i => i.course ?? 1)).size > 1;

  const borderColor = isDoneView
    ? "border-emerald-700/40 opacity-60"
    : order.status === "cooking"
      ? "border-orange-600/70"
      : "border-slate-600/60";

  const renderItems = (items: OrderItem[]) =>
    items.map(item => {
      const task = tasks.find(t => t.id === item.taskId);
      const manualStatus = manualStatusMap.get(item.id);
      return (
        <BonItem
          key={item.id}
          item={item}
          task={task}
          onAdvance={() => task && taskMutation.mutate({ taskId: task.id, currentStatus: task.status })}
          isPending={taskMutation.isPending}
          itemStation={stationMap.get(item.dishName) ?? "hot"}
          showStation={stationFilter === "all" || isExpediter}
          manualStatus={manualStatus}
          onManualAdvance={() => onManualAdvance(item.id)}
          isExpediter={isExpediter}
          onCallWaiter={() => onCallWaiter(item.id)}
        />
      );
    });

  // Count visible remaining items (not done, not cancelled)
  const remainingInStation = visibleItems.filter(i => {
    if (i.isCancelled) return false;
    const task = tasks.find(t => t.id === i.taskId);
    return !(task?.status === "done" || manualStatusMap.get(i.id) === "done");
  }).length;

  return (
    <div className={`rounded-lg border-2 overflow-hidden flex flex-col transition-all ${borderColor}`}
         data-testid={`bon-card-${order.id}`}>

      {/* Header */}
      <div className={`px-3 py-2 flex items-center justify-between
        ${isDoneView ? "bg-emerald-900/30" : order.status === "cooking" ? "bg-orange-900/40" : "bg-slate-800/70"}`}>
        <div className="flex items-center gap-2">
          <span className="text-xl font-black text-white font-mono">#{order.tableNumber}</span>
          <span className="text-xs text-slate-400 font-mono">
            {new Date(order.createdAt!).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {!isDoneView && <ElapsedTimer createdAt={order.createdAt!} />}
          <span className={`text-xs font-bold px-2 py-0.5 rounded-full
            ${isDoneView ? "bg-emerald-700 text-white" : order.status === "cooking" ? "bg-orange-700 text-white" : "bg-slate-700 text-slate-200"}`}>
            {isDoneView ? "הוגש ✓" : order.status === "cooking" ? "🔥" : "ממתין"}
          </span>
        </div>
      </div>

      {/* Progress bar — only in active view */}
      {!isDoneView && (
        <div className="h-1 bg-slate-800">
          <div
            className="h-full bg-orange-500 transition-all duration-500"
            style={{ width: totalCount > 0 ? `${Math.round((doneCount / totalCount) * 100)}%` : "0%" }}
          />
        </div>
      )}

      <div className="border-t border-dashed border-slate-700/60" />

      {/* Body */}
      <div className="bg-slate-900/70 px-1.5 py-1.5 flex-1 space-y-0.5">
        {isDoneView ? (
          // In done view: just show item names without buttons
          activeItems.map(item => (
            <div key={item.id} className={`flex items-center gap-2 py-1 px-2 ${item.isCancelled ? "opacity-30" : ""}`}>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className={`text-sm text-slate-400 ${item.isCancelled ? "line-through" : ""}`}>
                {item.dishName}{item.quantity > 1 ? ` ×${item.quantity}` : ""}
              </span>
            </div>
          ))
        ) : hasMultipleCourses ? (
          [1, 2, 3].map(course => {
            const courseItems = visibleItems.filter(i => (i.course ?? 1) === course);
            if (courseItems.length === 0) return null;
            return (
              <div key={course} className="mb-1.5">
                <div className="text-xs font-black text-slate-500 px-2 py-0.5 uppercase tracking-wider">
                  — {COURSE_FULL[course]} —
                </div>
                <div className="space-y-0.5">{renderItems(courseItems)}</div>
              </div>
            );
          })
        ) : (
          renderItems(visibleItems)
        )}
      </div>

      {/* Footer */}
      {!isDoneView && (
        <div className="border-t border-dashed border-slate-700/60 px-3 py-1.5 bg-slate-900/50 flex items-center justify-between">
          <span className="text-xs font-mono text-slate-500">
            {remainingInStation > 0 ? `${remainingInStation} מנות נותרו` : "הכל טופל"}
            {stationFilter !== "all" && visibleItems.length < activeItems.length && (
              <span className="mr-2 text-slate-600">+{activeItems.length - visibleItems.length} תחנות אחרות</span>
            )}
          </span>
        </div>
      )}
    </div>
  );
}

// ─── Hub (station selector) ───────────────────────────────────────────────────

function StationHub({
  activeOrders,
  stationMap,
  onSelect,
}: {
  activeOrders: OrderWithItems[];
  stationMap: Map<string, string>;
  onSelect: (station: string) => void;
}) {
  const cookingCount = activeOrders.filter(o => o.status === "cooking").length;
  const totalCount   = activeOrders.length;

  const countForStation = (value: string) => {
    if (value === "all") return activeOrders.length;
    return activeOrders.filter(order =>
      order.items.some(item => {
        if (item.isCancelled) return false;
        return (stationMap.get(item.dishName) ?? "hot") === value;
      })
    ).length;
  };

  return (
    <div className="h-full flex flex-col items-center justify-center bg-slate-950 p-6" dir="rtl">
      {/* Title */}
      <div className="text-center mb-8">
        <ChefHat className="w-12 h-12 text-orange-400 mx-auto mb-3" />
        <h1 className="text-3xl font-black text-white tracking-wide">בחר פס מטבח</h1>
        <p className="text-slate-400 mt-2 text-sm">
          {totalCount > 0
            ? `${totalCount} הזמנות פעילות · ${cookingCount} מתבשלות`
            : "אין הזמנות פעילות כרגע"}
        </p>
      </div>

      {/* Station grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 w-full max-w-2xl">
        {STATIONS.map(s => {
          const count = countForStation(s.value);
          return (
            <button
              key={s.value}
              onClick={() => onSelect(s.value)}
              data-testid={`hub-station-${s.value}`}
              className={`
                group relative flex flex-col items-center gap-3 p-6 rounded-2xl
                bg-gradient-to-br ${s.color} border-2 ${s.border}
                hover:scale-105 active:scale-95 transition-all duration-150
                shadow-lg hover:shadow-xl
              `}
            >
              <span className="text-5xl">{s.emoji}</span>
              <div className="text-center">
                <p className={`font-black text-lg ${s.text}`}>{s.label}</p>
              </div>
              {/* Count badge */}
              <div className={`absolute -top-2 -left-2 w-8 h-8 rounded-full flex items-center justify-center text-xs font-black
                ${count > 0 ? "bg-orange-500 text-white animate-pulse" : "bg-slate-700 text-slate-400"}`}>
                {count}
              </div>
              {/* "Open in new tab" hint */}
              <div className="absolute top-2 left-2 opacity-0 group-hover:opacity-60 transition-opacity">
                <ExternalLink className="w-3.5 h-3.5 text-white" />
              </div>
            </button>
          );
        })}
      </div>

      <p className="text-slate-600 text-xs mt-8 text-center">
        לפתיחה במוניטור נפרד — לחץ ימני ← "פתח בכרטיסייה חדשה"
      </p>
    </div>
  );
}

// ─── Station View (full-screen bons for one station) ──────────────────────────

function StationView({
  station,
  activeOrders,
  tasks,
  stationMap,
  onBack,
}: {
  station: string;
  activeOrders: OrderWithItems[];
  tasks: Task[];
  stationMap: Map<string, string>;
  onBack: () => void;
}) {
  const cfg = STATION_MAP[station] ?? STATION_MAP.all;
  const isExpediter = EXPEDITER_STATIONS.has(station);
  const { toast } = useToast();

  // manualStatusMap: itemId → 'in_progress' (waiter called) | 'done' (served)
  const [manualStatusMap, setManualStatusMap] = useState<Map<number, "in_progress" | "done">>(new Map());
  const [showCompleted, setShowCompleted] = useState(false);

  // Map from itemId → orderId for expediter call
  const itemOrderMap = useMemo(() => {
    const m = new Map<number, number>();
    activeOrders.forEach(o => o.items.forEach(i => m.set(i.id, o.id)));
    return m;
  }, [activeOrders]);

  const onManualAdvance = (itemId: number) => {
    setManualStatusMap(prev => {
      const next = new Map(prev);
      const current = next.get(itemId);
      if (!current) {
        next.set(itemId, "in_progress");
      } else if (current === "in_progress") {
        next.set(itemId, "done");
      }
      return next;
    });
  };

  // Expediter: call waiter → set to in_progress + broadcast WS
  const onCallWaiter = async (itemId: number) => {
    const orderId = itemOrderMap.get(itemId);
    if (!orderId) return;
    setManualStatusMap(prev => {
      const next = new Map(prev);
      next.set(itemId, "in_progress");
      return next;
    });
    try {
      await apiRequest("POST", `/api/orders/${orderId}/waiter-call`, {});
    } catch (_) {
      toast({ title: "שגיאה בשליחת הודעה למלצר", variant: "destructive" });
    }
  };

  // Determine if an order is fully complete (all active items done)
  const isOrderComplete = (order: OrderWithItems): boolean => {
    const activeItems = order.items.filter(i => !i.isCancelled);
    if (activeItems.length === 0) return false;
    return activeItems.every(item => {
      const task = tasks.find(t => t.id === item.taskId);
      return task?.status === "done" || manualStatusMap.get(item.id) === "done";
    });
  };

  // Expediter and "all" see all orders; others see only orders with items in their station
  const stationOrders = (station === "all" || isExpediter)
    ? activeOrders
    : activeOrders.filter(order =>
        order.items.some(item => {
          if (item.isCancelled) return false;
          return (stationMap.get(item.dishName) ?? "hot") === station;
        })
      );

  const pendingOrders   = stationOrders.filter(o => !isOrderComplete(o));
  const completedOrders = stationOrders.filter(o => isOrderComplete(o));

  const openInNewTab = () => {
    const url = new URL(window.location.href);
    url.searchParams.set("station", station);
    window.open(url.toString(), "_blank");
  };

  return (
    <div className="h-full flex flex-col bg-slate-950" dir="rtl">
      {/* Header */}
      <div className={`shrink-0 px-4 py-3 border-b border-slate-800 bg-gradient-to-l ${cfg.color}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="flex items-center gap-1 text-slate-300 hover:text-white transition-colors text-sm font-bold px-2 py-1 rounded hover:bg-white/10"
              data-testid="back-to-hub"
            >
              <ArrowRight className="w-4 h-4" />
              חזרה
            </button>
            <div className="h-5 w-px bg-slate-600" />
            <span className="text-3xl">{cfg.emoji}</span>
            <div>
              <h1 className={`text-xl font-black ${cfg.text}`}>{cfg.label}</h1>
              <p className="text-xs text-slate-400">
                {pendingOrders.length} פעילות
                {completedOrders.length > 0 && ` · ${completedOrders.length} הושלמו`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Toggle completed bons */}
            {completedOrders.length > 0 && (
              <button
                onClick={() => setShowCompleted(v => !v)}
                data-testid="toggle-completed"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-all
                  ${showCompleted
                    ? "bg-emerald-700/40 border-emerald-600 text-emerald-300"
                    : "bg-slate-700/60 border-slate-600 text-slate-300 hover:bg-slate-600"
                  }`}
              >
                {showCompleted ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                הושלמו ({completedOrders.length})
              </button>
            )}
            <button
              onClick={openInNewTab}
              title="פתח בחלון נפרד"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-700/60 hover:bg-slate-600 border border-slate-600 text-slate-300 hover:text-white text-xs font-bold transition-all"
              data-testid="open-new-tab"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              חלון נפרד
            </button>
          </div>
        </div>
      </div>

      {/* Bons */}
      <div className="flex-1 overflow-y-auto p-3 space-y-6">
        {/* Active / pending bons */}
        {pendingOrders.length === 0 && !showCompleted ? (
          <div className="flex flex-col items-center justify-center h-60 gap-4 text-center">
            <span className="text-6xl opacity-20">{cfg.emoji}</span>
            <div>
              <p className="text-lg font-bold text-slate-400">
                {completedOrders.length > 0 ? "כל הבונים הושלמו 🎉" : `אין הזמנות ב${cfg.label}`}
              </p>
              <p className="text-sm text-slate-600 mt-1">
                {completedOrders.length > 0
                  ? `לחץ "הושלמו (${completedOrders.length})" לצפייה`
                  : "הכל טופל או אין הזמנות פעילות"}
              </p>
            </div>
          </div>
        ) : (
          pendingOrders.length > 0 && (
            <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-3">
              {pendingOrders.map(order => (
                <div key={order.id} className="break-inside-avoid mb-3">
                  <BonCard
                    order={order}
                    tasks={tasks}
                    stationMap={stationMap}
                    stationFilter={station}
                    manualStatusMap={manualStatusMap}
                    onManualAdvance={onManualAdvance}
                    onCallWaiter={onCallWaiter}
                  />
                </div>
              ))}
            </div>
          )
        )}

        {/* Completed bons section */}
        {showCompleted && completedOrders.length > 0 && (
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="flex-1 h-px bg-emerald-900/60" />
              <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider">
                ✓ בונים שהושלמו
              </span>
              <div className="flex-1 h-px bg-emerald-900/60" />
            </div>
            <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-3">
              {completedOrders.map(order => (
                <div key={order.id} className="break-inside-avoid mb-3">
                  <BonCard
                    order={order}
                    tasks={tasks}
                    stationMap={stationMap}
                    stationFilter={station}
                    manualStatusMap={manualStatusMap}
                    onManualAdvance={onManualAdvance}
                    onCallWaiter={onCallWaiter}
                    isDoneView
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

export default function KitchenOrders() {
  const [selectedStation, setSelectedStation] = useState<string | null>(getParamStation);
  const qc = useQueryClient();

  // Keep URL in sync with state
  useEffect(() => {
    setParamStation(selectedStation);
  }, [selectedStation]);

  // Handle browser back/forward
  useEffect(() => {
    const onPop = () => setSelectedStation(getParamStation());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const { data: orders = [], isLoading: ordersLoading } = useQuery<OrderWithItems[]>({
    queryKey: ["/api/orders"],
    refetchInterval: 6000,
  });

  const { data: tasks = [] } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
    refetchInterval: 6000,
  });

  const { data: menuItems = [] } = useQuery<MenuItem[]>({
    queryKey: ["/api/menu/items"],
  });

  useEffect(() => {
    const handler = () => {
      qc.invalidateQueries({ queryKey: ["/api/orders"] });
      qc.invalidateQueries({ queryKey: ["/api/tasks"] });
    };
    window.addEventListener("kitchen-ready", handler);
    return () => window.removeEventListener("kitchen-ready", handler);
  }, [qc]);

  const stationMap = useMemo(() => {
    const map = new Map<string, string>();
    menuItems.forEach(m => map.set(m.name, m.station));
    return map;
  }, [menuItems]);

  const activeOrders = useMemo(() =>
    orders
      .filter(o => o.status === "cooking" || o.status === "open" || o.status === "served")
      .sort((a, b) => new Date(a.createdAt!).getTime() - new Date(b.createdAt!).getTime()),
  [orders]);

  if (ordersLoading && !selectedStation) {
    return (
      <div className="h-full flex items-center justify-center bg-slate-950">
        <div className="text-slate-400 animate-pulse font-mono text-lg">טוען...</div>
      </div>
    );
  }

  if (!selectedStation) {
    return (
      <StationHub
        activeOrders={activeOrders}
        stationMap={stationMap}
        onSelect={setSelectedStation}
      />
    );
  }

  return (
    <StationView
      station={selectedStation}
      activeOrders={activeOrders}
      tasks={tasks}
      stationMap={stationMap}
      onBack={() => setSelectedStation(null)}
    />
  );
}
