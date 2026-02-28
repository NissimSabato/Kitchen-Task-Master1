import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Clock, CheckCircle2, Flame, ChefHat, Utensils, Zap, Star, Timer } from "lucide-react";
import type { Order, OrderItem, Task, MenuItem } from "@shared/schema";

type OrderWithItems = Order & { items: OrderItem[] };

const STATION_FILTERS = [
  { value: "all",       label: "הכל (מנהל)",    emoji: "🍽️" },
  { value: "hot",       label: "מטבח חם",       emoji: "🔥" },
  { value: "cold",      label: "קר",            emoji: "❄️" },
  { value: "tabun",     label: "טבון",          emoji: "🪵" },
  { value: "salad_in",  label: "צקר פנימי",     emoji: "🥗" },
  { value: "salad_out", label: "צקר חיצוני",    emoji: "🌿" },
];

const STATION_EMOJI: Record<string, string> = {
  hot: "🔥", cold: "❄️", tabun: "🪵", salad_in: "🥗", salad_out: "🌿",
};

const COURSE_LABELS: Record<number, string> = { 1: "ר׳", 2: "ע׳", 3: "ק׳" };
const COURSE_FULL: Record<number, string>   = { 1: "ראשונות", 2: "עיקריות", 3: "קינוחים" };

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

function BonItem({
  item,
  task,
  onAdvance,
  isPending,
  itemStation,
  showStation,
}: {
  item: OrderItem;
  task: Task | undefined;
  onAdvance: () => void;
  isPending: boolean;
  itemStation?: string;
  showStation?: boolean;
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

  const isDone       = task?.status === "done";
  const isInProgress = task?.status === "in_progress";
  const stationEmoji = itemStation ? (STATION_EMOJI[itemStation] ?? "🍽️") : undefined;

  return (
    <div className={`flex items-center gap-2 py-1.5 px-2 rounded transition-all duration-200
      ${isDone       ? "bg-emerald-950/50 opacity-60"
      : isInProgress ? "bg-orange-950/60 border-r-2 border-orange-500"
      :                "bg-slate-800/40"
    }`}>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          {isDone
            ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            : isInProgress
              ? <Flame className="w-3.5 h-3.5 text-orange-400 shrink-0 animate-pulse" />
              : <span className="w-3.5 h-3.5 rounded-full border border-slate-600 shrink-0" />
          }
          <span className={`text-sm font-bold ${isDone ? "line-through text-slate-500" : "text-white"}`}>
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
          {showStation && stationEmoji && (
            <span className="text-xs bg-slate-700/60 px-1 rounded text-slate-400" title={itemStation}>
              {stationEmoji}
            </span>
          )}
        </div>
        {item.notes && (
          <p className="text-xs text-amber-300 mt-0.5 pr-5">⚠ {item.notes}</p>
        )}
      </div>
      {!isDone && item.taskId && (
        <button
          onClick={onAdvance}
          disabled={isPending}
          data-testid={`done-item-${item.id}`}
          className={`shrink-0 h-8 px-2.5 rounded text-xs font-black transition-all active:scale-95
            ${isInProgress
              ? "bg-emerald-600 hover:bg-emerald-500 text-white"
              : "bg-orange-700 hover:bg-orange-600 text-white"
            }`}
        >
          {isInProgress ? "✓ הוגש" : "▶"}
        </button>
      )}
    </div>
  );
}

function BonCard({
  order,
  tasks,
  stationMap,
  stationFilter,
}: {
  order: OrderWithItems;
  tasks: Task[];
  stationMap: Map<string, string>;
  stationFilter: string;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();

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

  const activeItems = order.items.filter(i => !i.isCancelled);

  const visibleItems = stationFilter === "all"
    ? order.items
    : order.items.filter(i => {
        const station = stationMap.get(i.dishName) ?? "hot";
        return station === stationFilter;
      });

  if (visibleItems.length === 0) return null;

  const doneCount  = activeItems.filter(i => tasks.find(t => t.id === i.taskId)?.status === "done").length;
  const totalCount = activeItems.length;
  const allDone    = doneCount === totalCount && totalCount > 0;

  const courseGroups = [1, 2, 3];
  const hasMultipleCourses = new Set(visibleItems.map(i => i.course ?? 1)).size > 1;

  const borderColor = allDone
    ? "border-emerald-700/60"
    : order.status === "cooking"
      ? "border-orange-600/70"
      : "border-slate-600/60";

  return (
    <div className={`rounded-lg border-2 overflow-hidden flex flex-col transition-all ${borderColor}`}
         data-testid={`bon-card-${order.id}`}>

      {/* BON HEADER — like a physical ticket */}
      <div className={`px-3 py-2 flex items-center justify-between
        ${allDone ? "bg-emerald-900/50" : order.status === "cooking" ? "bg-orange-900/40" : "bg-slate-800/70"}`}>
        <div className="flex items-center gap-2">
          <span className="text-xl font-black text-white font-mono">#{order.tableNumber}</span>
          <span className="text-xs text-slate-400 font-mono">{new Date(order.createdAt!).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" })}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 text-xs font-mono text-slate-400">
            <Timer className="w-3 h-3" />
            <ElapsedTimer createdAt={order.createdAt!} />
          </div>
          <span className={`text-xs font-bold px-2 py-0.5 rounded-full
            ${allDone ? "bg-emerald-700 text-white" : order.status === "cooking" ? "bg-orange-700 text-white" : "bg-slate-700 text-slate-200"}`}>
            {allDone ? "הוגש ✓" : order.status === "cooking" ? "🔥" : "ממתין"}
          </span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1 bg-slate-800">
        <div
          className={`h-full transition-all duration-500 ${allDone ? "bg-emerald-500" : "bg-orange-500"}`}
          style={{ width: totalCount > 0 ? `${Math.round((doneCount / totalCount) * 100)}%` : "0%" }}
        />
      </div>

      {/* Divider */}
      <div className="border-t border-dashed border-slate-700/60" />

      {/* BON BODY — items list like a printer bon */}
      <div className="bg-slate-900/70 px-1.5 py-1.5 flex-1 space-y-0.5">
        {hasMultipleCourses
          ? courseGroups.map(course => {
              const courseItems = visibleItems.filter(i => (i.course ?? 1) === course);
              if (courseItems.length === 0) return null;
              return (
                <div key={course} className="mb-1.5">
                  <div className="text-xs font-black text-slate-500 px-2 py-0.5 uppercase tracking-wider">
                    — {COURSE_FULL[course]} —
                  </div>
                  <div className="space-y-0.5">
                    {courseItems.map(item => {
                      const task = tasks.find(t => t.id === item.taskId);
                      const iStation = stationMap.get(item.dishName) ?? "hot";
                      return (
                        <BonItem
                          key={item.id}
                          item={item}
                          task={task}
                          onAdvance={() => task && taskMutation.mutate({ taskId: task.id, currentStatus: task.status })}
                          isPending={taskMutation.isPending}
                          itemStation={iStation}
                          showStation={stationFilter === "all"}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })
          : visibleItems.map(item => {
              const task = tasks.find(t => t.id === item.taskId);
              const iStation = stationMap.get(item.dishName) ?? "hot";
              return (
                <BonItem
                  key={item.id}
                  item={item}
                  task={task}
                  onAdvance={() => task && taskMutation.mutate({ taskId: task.id, currentStatus: task.status })}
                  isPending={taskMutation.isPending}
                  itemStation={iStation}
                  showStation={stationFilter === "all"}
                />
              );
            })
        }
      </div>

      {/* BON FOOTER */}
      <div className="border-t border-dashed border-slate-700/60 px-3 py-1.5 bg-slate-900/50 flex items-center justify-between">
        <span className="text-xs font-mono text-slate-500">
          {doneCount}/{totalCount} מנות
          {stationFilter !== "all" && visibleItems.length < activeItems.length && (
            <span className="mr-2 text-slate-600">+{activeItems.length - visibleItems.length} תחנות אחרות</span>
          )}
        </span>
        {allDone && (
          <span className="text-xs font-bold text-emerald-400">✓ הכל מוכן</span>
        )}
      </div>
    </div>
  );
}

export default function KitchenOrders() {
  const [stationFilter, setStationFilter] = useState("all");
  const qc = useQueryClient();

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

  // All active orders sorted by creation time — they NEVER move/reorder
  const activeOrders = useMemo(() => {
    return orders
      .filter(o => o.status === "cooking" || o.status === "open" || o.status === "served")
      .sort((a, b) => new Date(a.createdAt!).getTime() - new Date(b.createdAt!).getTime());
  }, [orders]);

  const stationCount = (station: string) => {
    if (station === "all") return activeOrders.length;
    return activeOrders.filter(order =>
      order.items.some(item => (stationMap.get(item.dishName) ?? "hot") === station)
    ).length;
  };

  const cookingCount = activeOrders.filter(o => o.status === "cooking").length;
  const waitingCount = activeOrders.filter(o => o.status === "open").length;
  const servedCount  = activeOrders.filter(o => o.status === "served").length;

  return (
    <div className="h-full flex flex-col bg-slate-950" dir="rtl">
      {/* Top bar */}
      <div className="border-b border-slate-800 bg-slate-900/90 px-4 py-2.5 shrink-0">
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-2">
            <ChefHat className="w-5 h-5 text-orange-400" />
            <h1 className="text-lg font-black text-white">הזמנות מטבח</h1>
          </div>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            {cookingCount > 0 && (
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-orange-900/60 border border-orange-700">
                <Flame className="w-3 h-3 text-orange-400" />
                <span className="text-xs font-bold text-orange-300">{cookingCount} מתבשלות</span>
              </div>
            )}
            {waitingCount > 0 && (
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-800 border border-slate-600">
                <Clock className="w-3 h-3 text-slate-400" />
                <span className="text-xs font-bold text-slate-300">{waitingCount} ממתינות</span>
              </div>
            )}
            {servedCount > 0 && (
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-900/50 border border-emerald-700">
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                <span className="text-xs font-bold text-emerald-300">{servedCount} הוגשו</span>
              </div>
            )}
            {activeOrders.length === 0 && (
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-900/40 border border-emerald-700">
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                <span className="text-xs font-bold text-emerald-300">הכל נקי!</span>
              </div>
            )}
          </div>
        </div>

        {/* Station filter */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {STATION_FILTERS.map(s => {
            const count  = stationCount(s.value);
            const active = stationFilter === s.value;
            return (
              <button
                key={s.value}
                onClick={() => setStationFilter(s.value)}
                data-testid={`kitchen-station-${s.value}`}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all shrink-0
                  ${active
                    ? "bg-orange-600 text-white shadow-lg shadow-orange-900/40"
                    : "bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700"
                  }`}
              >
                <span>{s.emoji}</span>
                {s.label}
                <span className={`text-xs ${active ? "text-orange-100" : "text-slate-500"}`}>
                  ({count})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bons grid */}
      <div className="flex-1 overflow-y-auto p-3">
        {ordersLoading ? (
          <div className="flex items-center justify-center h-40">
            <div className="text-slate-400 animate-pulse font-mono text-sm">טוען הזמנות...</div>
          </div>
        ) : activeOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-60 gap-4 text-center">
            <CheckCircle2 className="w-14 h-14 text-emerald-500/30" />
            <div>
              <p className="text-lg font-bold text-slate-400">אין הזמנות פעילות</p>
              <p className="text-sm text-slate-600 mt-1">כל ההזמנות טופלו</p>
            </div>
          </div>
        ) : (
          <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-3 space-y-0">
            {activeOrders.map(order => (
              <div key={order.id} className="break-inside-avoid mb-3">
                <BonCard
                  order={order}
                  tasks={tasks}
                  stationMap={stationMap}
                  stationFilter={stationFilter}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
