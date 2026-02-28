import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { 
  TrendingUp, 
  Users, 
  ShoppingBag, 
  AlertTriangle, 
  Wrench, 
  CheckCircle2, 
  LayoutDashboard,
  Clock
} from "lucide-react";
import { format } from "date-fns";
import { PosOrder, InventoryItem, MaintenanceLog, Task } from "@shared/schema";

interface SummaryData {
  totalRevenue: number;
  todayRevenue: number;
  totalOrders: number;
  todayOrders: number;
  tasksDone: number;
  activeWorkers: number;
  lowStockCount: number;
  lowStockItems: InventoryItem[];
}

export default function ReportsPage() {
  const { user } = useAuth();

  const { data: summary, isLoading: loadingSummary } = useQuery<SummaryData>({
    queryKey: ["/api/reports/summary"],
    refetchInterval: 60000,
  });

  const { data: posOrders, isLoading: loadingOrders } = useQuery<PosOrder[]>({
    queryKey: ["/api/pos/orders"],
    refetchInterval: 60000,
  });

  const { data: tasks, isLoading: loadingTasks } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
    refetchInterval: 60000,
  });

  const { data: inventory, isLoading: loadingInventory } = useQuery<InventoryItem[]>({
    queryKey: ["/api/inventory"],
    refetchInterval: 60000,
  });

  const { data: maintenance, isLoading: loadingMaintenance } = useQuery<MaintenanceLog[]>({
    queryKey: ["/api/maintenance"],
    refetchInterval: 60000,
  });

  if (user?.role !== "admin") {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <div className="text-center space-y-4">
          <AlertTriangle className="w-12 h-12 text-destructive mx-auto" />
          <h1 className="text-2xl font-bold">אין הרשאה</h1>
          <p className="text-muted-foreground">דף זה מיועד למנהלים בלבד.</p>
        </div>
      </div>
    );
  }

  const formatCurrency = (agorot: number) => {
    return new Intl.NumberFormat("he-IL", {
      style: "currency",
      currency: "ILS",
    }).format(agorot / 100);
  };

  const paidOrders = posOrders?.filter(o => o.status === "paid").slice(0, 20) || [];
  const openMaintenanceCount = maintenance?.filter(m => m.status !== "resolved").length || 0;
  
  const today = new Date().toISOString().slice(0, 10);
  const tasksDoneToday = tasks?.filter(t => t.status === "done" && t.completedAt?.toString().startsWith(today)).length || 0;
  const totalTasksToday = tasks?.filter(t => t.createdAt?.toString().startsWith(today)).length || 0;

  const lowStockItems = inventory?.filter(i => i.quantity <= i.minQuantity) || [];

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6 pb-20" dir="rtl">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <TrendingUp className="w-8 h-8 text-primary" />
          דוחות וביצועים
        </h1>
        <div className="text-sm text-muted-foreground flex items-center gap-1">
          <Clock className="w-4 h-4" />
          עדכון אוטומטי כל 60 שניות
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 flex flex-col justify-between hover-elevate">
          <div className="flex items-center justify-between text-muted-foreground mb-2">
            <span className="text-sm font-medium">הכנסה היום</span>
            <TrendingUp className="w-5 h-5 text-emerald-500" />
          </div>
          {loadingSummary ? (
            <Skeleton className="h-8 w-24" />
          ) : (
            <div className="text-2xl font-bold text-emerald-500" data-testid="text-revenue-today">
              {formatCurrency(summary?.todayRevenue || 0)}
            </div>
          )}
        </Card>

        <Card className="p-4 flex flex-col justify-between hover-elevate">
          <div className="flex items-center justify-between text-muted-foreground mb-2">
            <span className="text-sm font-medium">הכנסה כוללת</span>
            <TrendingUp className="w-5 h-5 text-emerald-600" />
          </div>
          {loadingSummary ? (
            <Skeleton className="h-8 w-24" />
          ) : (
            <div className="text-2xl font-bold text-emerald-600" data-testid="text-revenue-total">
              {formatCurrency(summary?.totalRevenue || 0)}
            </div>
          )}
        </Card>

        <Card className="p-4 flex flex-col justify-between hover-elevate">
          <div className="flex items-center justify-between text-muted-foreground mb-2">
            <span className="text-sm font-medium">הזמנות היום</span>
            <ShoppingBag className="w-5 h-5 text-blue-500" />
          </div>
          {loadingSummary ? (
            <Skeleton className="h-8 w-24" />
          ) : (
            <div className="text-2xl font-bold text-blue-500" data-testid="text-orders-today">
              {summary?.todayOrders || 0}
            </div>
          )}
        </Card>

        <Card className="p-4 flex flex-col justify-between hover-elevate">
          <div className="flex items-center justify-between text-muted-foreground mb-2">
            <span className="text-sm font-medium">עובדים פעילים</span>
            <Users className="w-5 h-5 text-orange-500" />
          </div>
          {loadingSummary ? (
            <Skeleton className="h-8 w-24" />
          ) : (
            <div className="text-2xl font-bold text-orange-500" data-testid="text-active-workers">
              {summary?.activeWorkers || 0}
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Orders */}
        <Card className="lg:col-span-2 p-4">
          <div className="flex items-center gap-2 mb-4">
            <ShoppingBag className="w-5 h-5 text-primary" />
            <h2 className="text-xl font-bold">הזמנות אחרונות ששולמו</h2>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">#</TableHead>
                  <TableHead className="text-right">שולחן</TableHead>
                  <TableHead className="text-right">סכום</TableHead>
                  <TableHead className="text-right">תשלום</TableHead>
                  <TableHead className="text-right">תאריך</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingOrders ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={5}><Skeleton className="h-10 w-full" /></TableCell>
                    </TableRow>
                  ))
                ) : paidOrders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      אין הזמנות ששולמו
                    </TableCell>
                  </TableRow>
                ) : (
                  paidOrders.map((order) => (
                    <TableRow key={order.id} data-testid={`row-order-${order.id}`}>
                      <TableCell className="font-medium">#{order.id}</TableCell>
                      <TableCell>{order.tableNumber || "—"}</TableCell>
                      <TableCell className="font-bold">{formatCurrency(order.total)}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="bg-muted">
                          {order.paymentMethod === "cash" ? "מזומן" : 
                           order.paymentMethod === "card" ? "כרטיס" : "העברה"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {order.paidAt ? format(new Date(order.paidAt), "dd/MM HH:mm") : "—"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </Card>

        {/* Status Section */}
        <div className="space-y-6">
          {/* Inventory Alerts */}
          <Card className="p-4 border-orange-500/20 bg-orange-500/5">
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle className="w-5 h-5 text-orange-500" />
              <h2 className="text-lg font-bold">התראות מלאי נמוך</h2>
            </div>
            <div className="space-y-3">
              {loadingInventory ? (
                Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)
              ) : lowStockItems.length === 0 ? (
                <div className="text-sm text-muted-foreground text-center py-2">
                  המלאי תקין
                </div>
              ) : (
                lowStockItems.map((item) => (
                  <div key={item.id} className="flex items-center justify-between p-2 rounded bg-card border border-orange-500/10" data-testid={`alert-inventory-${item.id}`}>
                    <div>
                      <div className="font-medium text-sm">{item.name}</div>
                      <div className="text-xs text-muted-foreground">מינימום: {item.minQuantity} {item.unit}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-destructive">{item.quantity} {item.unit}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Task Stats */}
          <Card className="p-4 border-blue-500/20 bg-blue-500/5">
            <div className="flex items-center gap-2 mb-4">
              <CheckCircle2 className="w-5 h-5 text-blue-500" />
              <h2 className="text-lg font-bold">משימות היום</h2>
            </div>
            {loadingTasks ? (
              <Skeleton className="h-20 w-full" />
            ) : (
              <div className="space-y-4">
                <div className="flex justify-between items-end">
                  <div className="text-3xl font-bold text-blue-600">{tasksDoneToday}</div>
                  <div className="text-sm text-muted-foreground">מתוך {totalTasksToday} משימות</div>
                </div>
                <div className="w-full h-2 bg-blue-200 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-blue-600 transition-all" 
                    style={{ width: `${totalTasksToday > 0 ? (tasksDoneToday / totalTasksToday) * 100 : 0}%` }}
                  />
                </div>
              </div>
            )}
          </Card>

          {/* Maintenance Stats */}
          <Card className="p-4 border-primary/20 bg-primary/5">
            <div className="flex items-center gap-2 mb-4">
              <Wrench className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-bold">תחזוקה</h2>
            </div>
            {loadingMaintenance ? (
              <Skeleton className="h-12 w-full" />
            ) : (
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">קריאות פתוחות</span>
                <Badge variant="secondary" className="text-lg px-3" data-testid="status-maintenance-open">
                  {openMaintenanceCount}
                </Badge>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
