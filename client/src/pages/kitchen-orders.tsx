import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Clock, CheckCircle2, Flame, ChefHat, Utensils, Zap, Star,
  Timer, AlertCircle
} from "lucide-react";
import type { Order, OrderItem, Task, MenuItem } from "@shared/schema";

type OrderWithItems = Order & { items: OrderItem[] };

const STATION_FILTERS = [
  { value: "all",     label: "הכל",       icon: Utensils },
  { value: "hot",     label: "מטבח חם",   icon: Flame },
  { value: "cold",    label: "סלטים",     icon: ChefHat },
  { value: "bar",     label: "בר",         icon: Zap },
  { value: "dessert", label: "קינוחים",    icon: Star },
];

const COURSE_LABELS: Record<number, string> = {
  1: "ראשונות",
  2: "עיקריות",
  3: "קינוחים",
};

const COURSE_COLORS: Record<number, string> = {
  1: "border-blue-500/50 bg-blue-950/30",
  2: "border-orange-500/50 bg-orange-950/30",
  3: "border-purple-500/50 bg-purple-950/30",
};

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
  const isUrgent = mins >= 15;
  const isWarning = mins >= 8;

  return (
    <span className={`font-mono text-sm font-bold ${isUrgent ? "text-red-400 animate-pulse" : isWarning ? "text-orange-400" : "text-slate-400"}`}>
      {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
    </span>
  );
}

function ItemRow({
  item,
  task,
  onDone,
  isPending,
}: {
  item: OrderItem;
  task: Task | undefined;
  onDone: () => void;
  isPending: boolean;
}) {
  const isDone = task?.status === "done" || item.isCancelled;
  const isInProgress = task?.status === "in_progress";

  if (item.isCancelled) {
    return (
      <div className="flex items-center gap-3 py-2 px-3 opacity-40">
        <span className="text-base line-through text-slate-500">
          {item.dishName}{item.quantity > 1 ? ` ×${item.quantity}` : ""}
        </span>
        <Badge className="text-xs bg-slate-700 text-slate-400">בוטל</Badge>
      </div>
    );
  }

  return (
    <div className={`flex items-center justify-between gap-3 py-2.5 px-3 rounded-lg transition-all
      ${isDone ? "bg-emerald-950/40 opacity-60" : isInProgress ? "bg-orange-950/40" : "bg-slate-800/60"}`}>
      <div className="flex items-center gap-3 min-w-0">
        {isDone
          ? <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          : isInProgress
            ? <Flame className="w-5 h-5 text-orange-400 shrink-0 animate-pulse" />
            : <Clock className="w-5 h-5 text-slate-400 shrink-0" />
        }
        <div className="min-w-0">
          <span className={`text-base font-semibold ${isDone ? "line-through text-slate-500" : "text-white"}`}>
            {item.dishName}
          </span>
          {item.quantity > 1 && (
            <span className="mr-2 text-sm text-orange-400 font-bold">×{item.quantity}</span>
          )}
          {item.notes && (
            <p className="text-xs text-amber-300 mt-0.5">⚠️ {item.notes}</p>
          )}
        </div>
      </div>
      {!isDone && item.taskId && (
        <Button
          size="sm"
          onClick={onDone}
          disabled={isPending}
          data-testid={`done-item-${item.id}`}
          className={`shrink-0 h-9 px-3 text-sm font-bold
            ${isInProgress
              ? "bg-emerald-600 hover:bg-emerald-500 text-white"
              : "bg-orange-600 hover:bg-orange-500 text-white"
            }`}
        >
          {isInProgress ? "✓ הוגש" : "▶ התחל"}
        </Button>
      )}
      {isDone && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
    </div>
  );
}

function OrderCard({
  order,
  tasks,
  menuItems,
  stationFilter,
}: {
  order: OrderWithItems;
  tasks: Task[];
  menuItems: MenuItem[];
  stationFilter: string;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();

  const stationMap = useMemo(() => {
    const map = new Map<string, string>();
    menuItems.forEach(m => map.set(m.name, m.station));
    return map;
  }, [menuItems]);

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
    onError: () => toast({ title: "שגיאה בעדכון משימה", variant: "destructive" }),
  });

  const activeItems = order.items.filter(i => !i.isCancelled);
  const totalItems = activeItems.length;
  const doneItems = activeItems.filter(i => {
    const task = tasks.find(t => t.id === i.taskId);
    return task?.status === "done";
  }).length;

  const filteredItems = stationFilter === "all"
    ? order.items
    : order.items.filter(i => {
        const station = stationMap.get(i.dishName) ?? "hot";
        return station === stationFilter;
      });

  if (filteredItems.length === 0) return null;

  const courseGroups = [1, 2, 3];
  const hasMultipleCourses = new Set(order.items.map(i => i.course ?? 1)).size > 1;

  const progress = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;
  const allDone = doneItems === totalItems && totalItems > 0;

  return (
    <div className={`rounded-xl border-2 overflow-hidden transition-all
      ${allDone ? "border-emerald-700/50 opacity-70" : order.status === "cooking" ? "border-orange-600/60" : "border-slate-600/60"}`}>

      {/* Header */}
      <div className={`flex items-center justify-between px-4 py-3
        ${allDone ? "bg-emerald-900/40" : order.status === "cooking" ? "bg-orange-900/30" : "bg-slate-800/60"}`}>
        <div className="flex items-center gap-3">
          <span className="text-2xl font-black text-white" data-testid={`order-table-${order.tableNumber}`}>
            שולחן {order.tableNumber}
          </span>
          <Badge className={`text-xs ${allDone ? "bg-emerald-700 text-white" : order.status === "cooking" ? "bg-orange-700 text-white" : "bg-slate-700 text-slate-300"}`}>
            {allDone ? "✓ הוגש" : order.status === "cooking" ? "🔥 מתבשל" : "⏳ פתוח"}
          </Badge>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-left">
            <div className="text-xs text-slate-400 mb-0.5">
              {doneItems}/{totalItems} מנות
            </div>
            <div className="w-24 h-1.5 bg-slate-700 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${allDone ? "bg-emerald-500" : "bg-orange-500"}`}
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
          <div className="flex items-center gap-1 text-slate-400">
            <Timer className="w-3 h-3" />
            <ElapsedTimer createdAt={order.createdAt!} />
          </div>
        </div>
      </div>

      {/* Items by course */}
      <div className="p-3 space-y-3 bg-slate-900/60">
        {hasMultipleCourses
          ? courseGroups.map(course => {
              const courseItems = filteredItems.filter(i => (i.course ?? 1) === course);
              if (courseItems.length === 0) return null;
              return (
                <div key={course} className={`rounded-lg border p-2 ${COURSE_COLORS[course]}`}>
                  <div className="text-xs font-bold text-slate-400 mb-2 px-1">
                    {COURSE_LABELS[course]}
                  </div>
                  <div className="space-y-1">
                    {courseItems.map(item => {
                      const task = tasks.find(t => t.id === item.taskId);
                      return (
                        <ItemRow
                          key={item.id}
                          item={item}
                          task={task}
                          onDone={() => task && taskMutation.mutate({ taskId: task.id, currentStatus: task.status })}
                          isPending={taskMutation.isPending}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })
          : (
            <div className="space-y-1">
              {filteredItems.map(item => {
                const task = tasks.find(t => t.id === item.taskId);
                return (
                  <ItemRow
                    key={item.id}
                    item={item}
                    task={task}
                    onDone={() => task && taskMutation.mutate({ taskId: task.id, currentStatus: task.status })}
                    isPending={taskMutation.isPending}
                  />
                );
              })}
            </div>
          )
        }
      </div>
    </div>
  );
}

export default function KitchenOrders() {
  const [stationFilter, setStationFilter] = useState("all");
  const qc = useQueryClient();

  const { data: orders = [], isLoading: ordersLoading } = useQuery<OrderWithItems[]>({
    queryKey: ["/api/orders"],
    refetchInterval: 8000,
  });

  const { data: tasks = [] } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
    refetchInterval: 8000,
  });

  const { data: menuItems = [] } = useQuery<MenuItem[]>({
    queryKey: ["/api/menu/items"],
  });

  // Listen for kitchen-ready events (from WebSocket)
  useEffect(() => {
    const handler = (e: Event) => {
      const { tableNumber } = (e as CustomEvent).detail;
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

  const activeOrders = useMemo(() => {
    return orders
      .filter(o => o.status === "cooking" || o.status === "open")
      .sort((a, b) => new Date(a.createdAt!).getTime() - new Date(b.createdAt!).getTime());
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (stationFilter === "all") return activeOrders;
    return activeOrders.filter(order =>
      order.items.some(item => {
        const station = stationMap.get(item.dishName) ?? "hot";
        return station === stationFilter;
      })
    );
  }, [activeOrders, stationFilter, stationMap]);

  const stationCount = (station: string) => {
    if (station === "all") return activeOrders.length;
    return activeOrders.filter(order =>
      order.items.some(item => (stationMap.get(item.dishName) ?? "hot") === station)
    ).length;
  };

  const cookingCount = activeOrders.filter(o => o.status === "cooking").length;
  const waitingCount = activeOrders.filter(o => o.status === "open").length;

  return (
    <div className="h-full flex flex-col bg-slate-950" dir="rtl">
      {/* Top bar */}
      <div className="border-b border-slate-800 bg-slate-900/80 px-4 py-3 shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <ChefHat className="w-6 h-6 text-orange-400" />
            <h1 className="text-xl font-black text-white">הזמנות מטבח</h1>
          </div>
          <div className="flex items-center gap-3">
            {cookingCount > 0 && (
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-900/60 border border-orange-700">
                <Flame className="w-3.5 h-3.5 text-orange-400" />
                <span className="text-sm font-bold text-orange-300">{cookingCount} מתבשלות</span>
              </div>
            )}
            {waitingCount > 0 && (
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 border border-slate-600">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-sm font-bold text-slate-300">{waitingCount} ממתינות</span>
              </div>
            )}
            {activeOrders.length === 0 && (
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-900/40 border border-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-sm font-bold text-emerald-300">הכל נקי!</span>
              </div>
            )}
          </div>
        </div>

        {/* Station filter */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {STATION_FILTERS.map(s => {
            const Icon = s.icon;
            const count = stationCount(s.value);
            const active = stationFilter === s.value;
            return (
              <button
                key={s.value}
                onClick={() => setStationFilter(s.value)}
                data-testid={`kitchen-station-${s.value}`}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-bold whitespace-nowrap transition-all shrink-0
                  ${active
                    ? "bg-orange-600 text-white shadow-lg shadow-orange-900/40"
                    : "bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700"
                  }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {s.label}
                <span className={`text-xs ${active ? "text-orange-100" : "text-slate-500"}`}>
                  ({count})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders grid */}
      <div className="flex-1 overflow-y-auto p-4">
        {ordersLoading ? (
          <div className="flex items-center justify-center h-40">
            <div className="text-slate-400 animate-pulse">טוען הזמנות...</div>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-60 gap-4 text-center">
            <CheckCircle2 className="w-16 h-16 text-emerald-500/40" />
            <div>
              <p className="text-xl font-bold text-slate-400">אין הזמנות פעילות</p>
              <p className="text-sm text-slate-600 mt-1">
                {stationFilter !== "all" ? "לא נמצאו הזמנות לתחנה זו" : "כל ההזמנות טופלו"}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredOrders.map(order => (
              <OrderCard
                key={order.id}
                order={order}
                tasks={tasks}
                menuItems={menuItems}
                stationFilter={stationFilter}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
