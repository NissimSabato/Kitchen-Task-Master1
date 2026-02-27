import { useState } from "react";
import { useOrders, useCreateOrder, useUpdateOrder, useDeleteOrder, useSendToKitchen, type OrderWithItems } from "@/hooks/use-orders";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  ClipboardList, Plus, Trash2, ChefHat, Send, CheckCircle2,
  Table2, X, UtensilsCrossed, Clock
} from "lucide-react";
import { format } from "date-fns";

type OrderStatus = "open" | "cooking" | "served" | "closed";

const STATUS_CONFIG: Record<OrderStatus, { label: string; color: string; bg: string; border: string }> = {
  open:    { label: "פתוחה",    color: "text-blue-400",    bg: "bg-blue-950/40",    border: "border-blue-800" },
  cooking: { label: "במטבח",    color: "text-orange-400",  bg: "bg-orange-950/40",  border: "border-orange-800" },
  served:  { label: "הוגש",     color: "text-emerald-400", bg: "bg-emerald-950/40", border: "border-emerald-800" },
  closed:  { label: "סגורה",    color: "text-slate-400",   bg: "bg-slate-800/40",   border: "border-slate-700" },
};

function formatTime(date: Date | string | null) {
  if (!date) return "";
  try { return format(new Date(date), "HH:mm"); } catch { return ""; }
}

interface OrderItem {
  dishName: string;
  quantity: number;
  notes: string;
}

function NewOrderDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const createOrder = useCreateOrder();
  const { toast } = useToast();
  const [tableNumber, setTableNumber] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<OrderItem[]>([{ dishName: "", quantity: 1, notes: "" }]);

  const addItem = () => setItems((p) => [...p, { dishName: "", quantity: 1, notes: "" }]);
  const removeItem = (i: number) => setItems((p) => p.filter((_, idx) => idx !== i));
  const updateItem = (i: number, field: keyof OrderItem, value: string | number) => {
    setItems((p) => p.map((item, idx) => idx === i ? { ...item, [field]: value } : item));
  };

  const handleSubmit = () => {
    if (!tableNumber) return;
    const validItems = items.filter((i) => i.dishName.trim());
    if (!validItems.length) return;
    createOrder.mutate(
      {
        tableNumber: Number(tableNumber),
        customerName: customerName || undefined,
        notes: notes || undefined,
        status: "open",
        items: validItems,
      },
      {
        onSuccess: () => {
          toast({ title: `הזמנה לשולחן ${tableNumber} נוצרה!` });
          onClose();
          setTableNumber("");
          setCustomerName("");
          setNotes("");
          setItems([{ dishName: "", quantity: 1, notes: "" }]);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="bg-card border-card-border text-foreground max-w-lg max-h-[90vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-primary" /> הזמנה חדשה
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>מספר שולחן *</Label>
              <Input
                type="number"
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
                placeholder="1"
                className="bg-background border-input mt-1 h-11"
                data-testid="input-table-number"
              />
            </div>
            <div>
              <Label>שם לקוח</Label>
              <Input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="אופציונלי"
                className="bg-background border-input mt-1 h-11"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label>פריטים *</Label>
              <Button type="button" size="sm" variant="outline" onClick={addItem} className="h-7 text-xs border-border">
                <Plus className="w-3.5 h-3.5 ml-1" /> הוסף
              </Button>
            </div>
            <div className="space-y-2">
              {items.map((item, i) => (
                <div key={i} className="flex gap-2 items-start">
                  <Input
                    value={item.dishName}
                    onChange={(e) => updateItem(i, "dishName", e.target.value)}
                    placeholder="שם המנה"
                    className="bg-background border-input h-10 flex-1"
                    data-testid={`input-dish-name-${i}`}
                  />
                  <Input
                    type="number"
                    value={item.quantity}
                    onChange={(e) => updateItem(i, "quantity", Number(e.target.value))}
                    className="bg-background border-input h-10 w-16 shrink-0 text-center"
                    min={1}
                  />
                  <button onClick={() => removeItem(i)} className="mt-2 shrink-0">
                    <X className="w-4 h-4 text-muted-foreground hover:text-destructive" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <Label>הערות</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="אלרגיות, בקשות מיוחדות..."
              className="bg-background border-input mt-1 resize-none"
              rows={2}
            />
          </div>

          <div className="flex gap-2 pt-2">
            <Button onClick={handleSubmit} className="flex-1" disabled={!tableNumber || createOrder.isPending} data-testid="button-create-order">
              <ClipboardList className="w-4 h-4 ml-1" /> צור הזמנה
            </Button>
            <Button variant="outline" onClick={onClose} className="border-border">ביטול</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function OrderCard({ order }: { order: OrderWithItems }) {
  const updateOrder = useUpdateOrder();
  const deleteOrder = useDeleteOrder();
  const sendToKitchen = useSendToKitchen();
  const { toast } = useToast();
  const cfg = STATUS_CONFIG[order.status as OrderStatus] ?? STATUS_CONFIG.open;

  const handleSendToKitchen = () => {
    sendToKitchen.mutate(order.id, {
      onSuccess: (data: any) => {
        toast({ title: `${data.tasks?.length ?? 0} משימות נשלחו למטבח!` });
      },
    });
  };

  const handleServed = () => updateOrder.mutate({ id: order.id, status: "served" });
  const handleClose = () => updateOrder.mutate({ id: order.id, status: "closed" });

  return (
    <Card className={`p-4 border ${cfg.bg} ${cfg.border}`} data-testid={`order-card-${order.id}`}>
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-black text-foreground text-lg">שולחן {order.tableNumber}</span>
            <Badge className={`text-xs ${cfg.color} bg-transparent border border-current`}>{cfg.label}</Badge>
          </div>
          {order.customerName && (
            <div className="text-xs text-muted-foreground mt-0.5">{order.customerName}</div>
          )}
          <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
            <Clock className="w-3 h-3" /> {formatTime(order.createdAt)}
          </div>
        </div>
        <button onClick={() => deleteOrder.mutate(order.id)} className="shrink-0" data-testid={`button-delete-order-${order.id}`}>
          <Trash2 className="w-4 h-4 text-muted-foreground hover:text-destructive" />
        </button>
      </div>

      {/* Items */}
      <div className="space-y-1 mb-3">
        {order.items.map((item, i) => (
          <div key={item.id ?? i} className="flex items-center gap-2 text-sm">
            <span className="w-6 h-6 rounded-full bg-primary/20 text-primary text-xs font-bold flex items-center justify-center shrink-0">
              {item.quantity}
            </span>
            <span className="text-foreground">{item.dishName}</span>
            {item.notes && <span className="text-xs text-muted-foreground">({item.notes})</span>}
            {item.taskId && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mr-auto" />}
          </div>
        ))}
      </div>

      {order.notes && (
        <div className="text-xs text-muted-foreground bg-muted/40 rounded-lg p-2 mb-3">
          💬 {order.notes}
        </div>
      )}

      {/* Actions */}
      {order.status === "open" && (
        <button
          className="w-full h-11 mt-1 flex items-center justify-center gap-2 bg-orange-700 hover:bg-orange-600 rounded-lg text-white font-bold text-sm transition-all active:scale-95"
          onClick={handleSendToKitchen}
          disabled={sendToKitchen.isPending}
          data-testid={`button-send-kitchen-${order.id}`}
        >
          <Send className="w-4 h-4" /> {sendToKitchen.isPending ? "שולח..." : "שלח למטבח"}
        </button>
      )}
      {order.status === "cooking" && (
        <button
          className="w-full h-11 mt-1 flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-600 rounded-lg text-white font-bold text-sm transition-all active:scale-95"
          onClick={handleServed}
          data-testid={`button-served-${order.id}`}
        >
          <CheckCircle2 className="w-4 h-4" /> סמן כהוגש
        </button>
      )}
      {order.status === "served" && (
        <button
          className="w-full h-10 mt-1 flex items-center justify-center gap-2 bg-muted hover:bg-muted/80 rounded-lg text-muted-foreground font-medium text-sm transition-all border border-border"
          onClick={handleClose}
        >
          סגור הזמנה
        </button>
      )}
    </Card>
  );
}

export default function Orders() {
  const { data: orders, isLoading } = useOrders();
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("open");

  const statusFilters = [
    { value: "all", label: "הכל" },
    { value: "open", label: "פתוחות" },
    { value: "cooking", label: "במטבח" },
    { value: "served", label: "הוגש" },
    { value: "closed", label: "סגורות" },
  ];

  const filteredOrders = statusFilter === "all"
    ? (orders ?? [])
    : (orders ?? []).filter((o) => o.status === statusFilter);

  const openCount = orders?.filter((o) => o.status === "open").length ?? 0;
  const cookingCount = orders?.filter((o) => o.status === "cooking").length ?? 0;
  const servedCount = orders?.filter((o) => o.status === "served").length ?? 0;

  return (
    <div className="p-3 sm:p-4 lg:p-6 h-full overflow-auto" dir="rtl">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 sm:mb-6 gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center shrink-0">
            <ClipboardList className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-black text-foreground">הזמנות שולחנות</h1>
            <p className="text-xs text-muted-foreground hidden sm:block">ניהול הזמנות מטבח</p>
          </div>
        </div>
        <Button size="sm" className="shrink-0 h-10 px-3 sm:px-4" onClick={() => setNewOrderOpen(true)} data-testid="button-new-order">
          <Plus className="w-4 h-4" />
          <span className="mr-1 hidden sm:inline">הזמנה חדשה</span>
          <span className="mr-1 sm:hidden">חדש</span>
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-4">
        {[
          { label: "פתוחות", value: openCount, color: "text-blue-400" },
          { label: "במטבח", value: cookingCount, color: "text-orange-400" },
          { label: "הוגשו", value: servedCount, color: "text-emerald-400" },
        ].map((s) => (
          <Card key={s.label} className="p-2.5 sm:p-3 bg-card border-card-border text-center">
            <div className={`text-xl sm:text-2xl font-black ${s.color}`}>{s.value}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
          </Card>
        ))}
      </div>

      {/* Status filter */}
      <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
        {statusFilters.map((f) => (
          <button
            key={f.value}
            onClick={() => setStatusFilter(f.value)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              statusFilter === f.value
                ? "bg-primary text-primary-foreground"
                : "bg-muted/60 text-muted-foreground hover:bg-muted"
            }`}
            data-testid={`filter-order-${f.value}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Orders grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-48 rounded-xl" />)}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 text-muted-foreground text-center">
          <UtensilsCrossed className="w-16 h-16 mb-4 opacity-20" />
          <h3 className="text-lg font-bold text-foreground mb-1">אין הזמנות</h3>
          <p className="text-sm">לחץ על &quot;הזמנה חדשה&quot; כדי להתחיל</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredOrders.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </div>
      )}

      <NewOrderDialog open={newOrderOpen} onClose={() => setNewOrderOpen(false)} />
    </div>
  );
}
