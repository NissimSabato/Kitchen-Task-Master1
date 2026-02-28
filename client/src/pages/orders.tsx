import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useOrders, useCreateOrder, useUpdateOrder, useDeleteOrder, useSendToKitchen, type OrderWithItems } from "@/hooks/use-orders";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  ClipboardList, Plus, Trash2, Send, CheckCircle2,
  X, UtensilsCrossed, Clock, Utensils, Minus,
  Receipt, Banknote, CreditCard, ArrowRightLeft, ShieldCheck,
  Users, Percent
} from "lucide-react";
import type { MenuItem, MenuCategory } from "@shared/schema";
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
  const [items, setItems] = useState<OrderItem[]>([]);
  const [menuCatFilter, setMenuCatFilter] = useState<number | null>(null);

  const { data: menuCategories = [] } = useQuery<MenuCategory[]>({ queryKey: ["/api/menu/categories"] });
  const { data: menuItems = [] } = useQuery<MenuItem[]>({ queryKey: ["/api/menu/items"] });

  const filteredMenu = menuCatFilter
    ? menuItems.filter((m) => m.categoryId === menuCatFilter && m.isAvailable)
    : menuItems.filter((m) => m.isAvailable);

  const addFromMenu = (menuItem: MenuItem) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.dishName === menuItem.name);
      if (existing) return prev.map((i) => i.dishName === menuItem.name ? { ...i, quantity: i.quantity + 1 } : i);
      return [...prev, { dishName: menuItem.name, quantity: 1, notes: "" }];
    });
  };

  const removeItem = (i: number) => setItems((p) => p.filter((_, idx) => idx !== i));
  const changeQty = (i: number, delta: number) => {
    setItems((p) => p.map((item, idx) => {
      if (idx !== i) return item;
      const q = Math.max(1, item.quantity + delta);
      return { ...item, quantity: q };
    }));
  };

  const handleSubmit = () => {
    if (!tableNumber) return;
    if (!items.length) { toast({ title: "יש להוסיף לפחות מנה אחת", variant: "destructive" }); return; }
    createOrder.mutate(
      { tableNumber: Number(tableNumber), customerName: customerName || undefined, notes: notes || undefined, status: "open", items },
      {
        onSuccess: () => {
          toast({ title: `הזמנה לשולחן ${tableNumber} נוצרה!` });
          onClose();
          setTableNumber(""); setCustomerName(""); setNotes(""); setItems([]); setMenuCatFilter(null);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="bg-card border-card-border text-foreground max-w-2xl max-h-[92vh] flex flex-col overflow-hidden p-0" dir="rtl">
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-primary" /> הזמנה חדשה
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col flex-1 overflow-hidden">
          {/* Table + Customer */}
          <div className="grid grid-cols-2 gap-3 px-5 pt-4 pb-3 shrink-0">
            <div>
              <Label className="text-xs text-muted-foreground">מספר שולחן *</Label>
              <Input type="number" value={tableNumber} onChange={(e) => setTableNumber(e.target.value)}
                placeholder="1" className="bg-background border-input mt-1 h-11" data-testid="input-table-number" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">שם לקוח</Label>
              <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)}
                placeholder="אופציונלי" className="bg-background border-input mt-1 h-11" />
            </div>
          </div>

          {/* Menu category pills */}
          <div className="px-5 shrink-0">
            <Label className="text-xs text-muted-foreground mb-2 block">בחר מהתפריט</Label>
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-2">
              <button onClick={() => setMenuCatFilter(null)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${!menuCatFilter ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                הכל
              </button>
              {menuCategories.map((c) => (
                <button key={c.id} onClick={() => setMenuCatFilter(c.id)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${menuCatFilter === c.id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          {/* Menu items grid */}
          <div className="flex-1 overflow-y-auto px-5 pb-2">
            <div className="grid grid-cols-2 gap-2 pb-2">
              {filteredMenu.map((m) => (
                <button key={m.id} onClick={() => addFromMenu(m)}
                  className="flex items-center gap-2 p-2.5 rounded-xl border border-card-border bg-muted/30 hover:bg-primary/10 hover:border-primary/40 transition-all text-right active:scale-95"
                  data-testid={`button-menu-select-${m.id}`}>
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <Utensils className="w-4 h-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold truncate">{m.name}</p>
                    <p className="text-[11px] text-primary font-black">₪{(m.price / 100).toFixed(0)}</p>
                  </div>
                  <Plus className="w-4 h-4 text-primary shrink-0" />
                </button>
              ))}
              {filteredMenu.length === 0 && (
                <div className="col-span-2 py-8 text-center text-muted-foreground text-sm">אין מנות בקטגוריה זו</div>
              )}
            </div>
          </div>

          {/* Selected items */}
          {items.length > 0 && (
            <div className="px-5 pb-3 border-t border-border pt-3 shrink-0">
              <p className="text-xs font-semibold text-muted-foreground mb-2">פריטים שנבחרו ({items.length})</p>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {items.map((item, i) => (
                  <div key={i} className="flex items-center gap-2 bg-muted/30 rounded-lg px-3 py-1.5">
                    <span className="flex-1 text-sm font-medium truncate">{item.dishName}</span>
                    <button onClick={() => changeQty(i, -1)} className="w-6 h-6 rounded flex items-center justify-center hover:bg-muted transition-colors">
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-sm font-black w-6 text-center">{item.quantity}</span>
                    <button onClick={() => changeQty(i, 1)} className="w-6 h-6 rounded flex items-center justify-center hover:bg-primary/10 text-primary transition-colors">
                      <Plus className="w-3 h-3" />
                    </button>
                    <button onClick={() => removeItem(i)} className="w-6 h-6 rounded flex items-center justify-center hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Notes + Submit */}
          <div className="px-5 pb-5 space-y-3 shrink-0 border-t border-border pt-3">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)}
              placeholder="אלרגיות, בקשות מיוחדות..." className="bg-background border-input resize-none h-14" rows={2} />
            <div className="flex gap-2">
              <Button onClick={handleSubmit} className="flex-1 h-11" disabled={!tableNumber || createOrder.isPending} data-testid="button-create-order">
                <ClipboardList className="w-4 h-4 ml-1" /> צור הזמנה {items.length > 0 ? `(${items.length} פריטים)` : ""}
              </Button>
              <Button variant="outline" onClick={onClose} className="border-border h-11 px-4">ביטול</Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const PAYMENT_METHODS = [
  { value: "cash",     label: "מזומן",    icon: Banknote },
  { value: "card",     label: "כרטיס",    icon: CreditCard },
  { value: "app",      label: "אפליקציה", icon: ArrowRightLeft },
];

function BillDialog({ order, onClose }: { order: OrderWithItems; onClose: () => void }) {
  const { toast } = useToast();
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [splitCount, setSplitCount] = useState(1);
  const [discountType, setDiscountType] = useState<"percent" | "fixed">("percent");
  const [discountValue, setDiscountValue] = useState(0);
  const [serviceCharge, setServiceCharge] = useState(false);
  const [cancellingItemId, setCancellingItemId] = useState<number | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const updateOrder = useUpdateOrder();
  const { data: menuItems = [] } = useQuery<MenuItem[]>({ queryKey: ["/api/menu/items"] });

  const cancelItemMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason: string }) => {
      const res = await apiRequest("PATCH", `/api/order-items/${id}`, { isCancelled: true, cancelReason: reason });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
      toast({ title: "הפריט בוטל בהצלחה" });
      setCancellingItemId(null);
      setCancelReason("");
    },
    onError: () => toast({ title: "שגיאה בביטול הפריט", variant: "destructive" }),
  });

  const activeItems = useMemo(() => {
    return order.items.map((item) => {
      const menuItem = menuItems.find((m) => m.name === item.dishName);
      const unitPrice = item.price ?? menuItem?.price ?? 0;
      return { ...item, unitPrice, lineTotal: unitPrice * item.quantity };
    });
  }, [order.items, menuItems]);

  const subtotal = activeItems.reduce((s, i) => i.isCancelled ? s : s + i.lineTotal, 0);

  const calculatedDiscount = useMemo(() => {
    if (discountType === "percent") {
      return Math.round(subtotal * (discountValue / 100));
    }
    return discountValue * 100; // to agorot
  }, [subtotal, discountType, discountValue]);

  const serviceChargeAmount = serviceCharge ? Math.round(subtotal * 0.1) : 0;
  const total = Math.max(0, subtotal - calculatedDiscount + serviceChargeAmount);
  const perPerson = splitCount > 1 ? Math.round(total / splitCount) : total;

  const payMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/pos/orders", {
        tableNumber: String(order.tableNumber),
        customerName: order.customerName ?? null,
        notes: order.notes ?? null,
        paymentMethod,
        subtotal,
        tipAmount: serviceChargeAmount,
        taxAmount: 0,
        total,
        status: "paid",
        paidAt: new Date().toISOString(),
        items: JSON.stringify(activeItems.filter(i => !i.isCancelled).map((i) => ({
          id: i.id,
          name: i.dishName,
          quantity: i.quantity,
          price: i.unitPrice,
        }))),
      });
      if (!res.ok) throw new Error("שגיאה ביצירת חשבון");
      await res.json();
      queryClient.invalidateQueries({ queryKey: ["/api/pos/orders"] });
    },
    onSuccess: () => {
      updateOrder.mutate({ id: order.id, status: "closed" });
      toast({ title: `✅ תשלום בוצע! שולחן ${order.tableNumber} — ₪${(total / 100).toFixed(0)}` });
      onClose();
    },
    onError: () => toast({ title: "שגיאה בעיבוד התשלום", variant: "destructive" }),
  });

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md p-0 overflow-hidden flex flex-col max-h-[90vh]" dir="rtl">
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-primary" />
            חשבון — שולחן {order.tableNumber}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Items */}
          <div className="space-y-2">
            {activeItems.map((item) => (
              <div key={item.id} className="flex flex-col gap-1 py-1 border-b border-border/50 last:border-0">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    {item.isCancelled ? (
                      <span className="text-muted-foreground line-through">{item.quantity}× {item.dishName}</span>
                    ) : (
                      <>
                        <span className="text-foreground font-medium">{item.quantity}× {item.dishName}</span>
                        <button
                          onClick={() => setCancellingItemId(item.id)}
                          className="p-1 hover:bg-destructive/10 rounded text-muted-foreground hover:text-destructive transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                  <span className={`${item.isCancelled ? "text-muted-foreground line-through" : "text-foreground font-medium"} text-xs sm:text-sm`}>
                    {item.unitPrice ? `₪${(item.lineTotal / 100).toFixed(0)}` : "—"}
                  </span>
                </div>

                {cancellingItemId === item.id && (
                  <div className="mt-2 p-2 bg-destructive/5 rounded-lg border border-destructive/20 space-y-2">
                    <Label className="text-[10px] text-destructive uppercase font-bold tracking-wider">סיבת ביטול</Label>
                    <Textarea
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="למה המנה מבוטלת?"
                      className="h-16 text-xs bg-background"
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="destructive"
                        className="flex-1 h-8 text-xs"
                        onClick={() => cancelItemMutation.mutate({ id: item.id, reason: cancelReason })}
                        disabled={cancelItemMutation.isPending}
                      >
                        אשר ביטול
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="flex-1 h-8 text-xs"
                        onClick={() => { setCancellingItemId(null); setCancelReason(""); }}
                      >
                        חזור
                      </Button>
                    </div>
                  </div>
                )}

                {item.isCancelled && item.cancelReason && (
                  <div className="text-[10px] text-muted-foreground italic">
                    בוטל: {item.cancelReason}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Split Bill Section */}
          <div className="pt-2 border-t border-border/40">
            <div className="flex items-center justify-between mb-2">
              <Label className="text-xs flex items-center gap-1.5 text-muted-foreground">
                <Users className="w-3.5 h-3.5" /> פיצול שווה
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min="1"
                  value={splitCount}
                  onChange={(e) => setSplitCount(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-16 h-8 text-center text-sm font-bold bg-background"
                />
              </div>
            </div>
            {splitCount > 1 && (
              <div className="bg-primary/5 border border-primary/20 rounded-lg p-2 text-center">
                <span className="text-xs text-muted-foreground">לתשלום לאדם: </span>
                <span className="text-sm font-black text-primary">₪{(perPerson / 100).toFixed(0)}</span>
              </div>
            )}
          </div>

          {/* Discount Section */}
          <div className="pt-2 border-t border-border/40 space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">הנחה</Label>
              <div className="flex items-center gap-1 bg-muted rounded-md p-0.5">
                <button
                  onClick={() => setDiscountType("percent")}
                  className={`px-2 py-1 rounded text-[10px] font-bold transition-all ${discountType === "percent" ? "bg-background text-primary shadow-sm" : "text-muted-foreground"}`}
                >
                  %
                </button>
                <button
                  onClick={() => setDiscountType("fixed")}
                  className={`px-2 py-1 rounded text-[10px] font-bold transition-all ${discountType === "fixed" ? "bg-background text-primary shadow-sm" : "text-muted-foreground"}`}
                >
                  ₪
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Input
                  type="number"
                  min="0"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="h-9 pr-7 text-left font-bold"
                />
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  {discountType === "percent" ? <Percent className="w-3.5 h-3.5" /> : "₪"}
                </div>
              </div>
              {calculatedDiscount > 0 && (
                <div className="text-xs font-medium text-destructive">
                  -₪{(calculatedDiscount / 100).toFixed(0)}
                </div>
              )}
            </div>
          </div>

          {/* Service Charge */}
          <div className="pt-2 border-t border-border/40 flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">דמי שירות 10%</Label>
            <Switch
              checked={serviceCharge}
              onCheckedChange={setServiceCharge}
              className="data-[state=checked]:bg-primary"
            />
          </div>

          {/* Calculations Summary */}
          <div className="pt-3 border-t border-border space-y-1">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>סיכום ביניים</span>
              <span>₪{(subtotal / 100).toFixed(0)}</span>
            </div>
            {calculatedDiscount > 0 && (
              <div className="flex justify-between text-xs text-destructive">
                <span>הנחה</span>
                <span>-₪{(calculatedDiscount / 100).toFixed(0)}</span>
              </div>
            )}
            {serviceCharge && (
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>דמי שירות</span>
                <span>₪{(serviceChargeAmount / 100).toFixed(0)}</span>
              </div>
            )}
            <div className="pt-2 flex justify-between items-center">
              <span className="font-bold text-foreground">סה״כ לתשלום</span>
              <span className="text-3xl font-black text-primary">₪{(total / 100).toFixed(0)}</span>
            </div>
          </div>

          {/* Payment Method */}
          <div className="pt-2 border-t border-border/40">
            <Label className="text-[10px] text-muted-foreground mb-2 block uppercase font-bold tracking-wider">אמצעי תשלום</Label>
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_METHODS.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  onClick={() => setPaymentMethod(value)}
                  className={`flex flex-col items-center gap-1.5 py-3 rounded-xl border text-[11px] font-black transition-all active:scale-95 ${
                    paymentMethod === value
                      ? "bg-primary text-primary-foreground border-primary shadow-lg shadow-primary/20"
                      : "bg-muted/40 text-muted-foreground border-border hover:border-primary/50"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter className="px-5 pb-5 shrink-0 flex flex-row gap-2 sm:space-x-0">
          <Button
            onClick={() => payMutation.mutate()}
            disabled={payMutation.isPending || !paymentMethod}
            className="flex-1 h-12 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-lg shadow-lg shadow-emerald-900/20 active:scale-95 transition-all"
            data-testid="button-confirm-payment"
          >
            {payMutation.isPending ? "מעבד..." : "סגור חשבון ✓"}
          </Button>
          <Button
            variant="outline"
            onClick={onClose}
            className="h-12 px-6 rounded-xl border-border text-muted-foreground font-bold hover:bg-muted"
          >
            ביטול
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function OrderCard({ order }: { order: OrderWithItems }) {
  const updateOrder = useUpdateOrder();
  const deleteOrder = useDeleteOrder();
  const sendToKitchen = useSendToKitchen();
  const { toast } = useToast();
  const [showBill, setShowBill] = useState(false);
  const cfg = STATUS_CONFIG[order.status as OrderStatus] ?? STATUS_CONFIG.open;

  const handleSendToKitchen = () => {
    sendToKitchen.mutate(order.id, {
      onSuccess: (data: any) => {
        toast({ title: `${data.tasks?.length ?? 0} משימות נשלחו למטבח!` });
      },
    });
  };

  const handleServed = () => updateOrder.mutate({ id: order.id, status: "served" });

  return (
    <>
      {showBill && <BillDialog order={order} onClose={() => setShowBill(false)} />}
      <Card className={`border ${cfg.bg} ${cfg.border} overflow-hidden`} data-testid={`order-card-${order.id}`}>
        {/* Status stripe at top */}
        <div className={`h-1 w-full ${
          order.status === "open" ? "bg-blue-500" :
          order.status === "cooking" ? "bg-orange-500" :
          order.status === "served" ? "bg-emerald-500" : "bg-slate-600"
        }`} />
        <div className="p-4">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-foreground text-xl">שולחן {order.tableNumber}</span>
                <Badge className={`text-xs ${cfg.color} bg-transparent border border-current`}>{cfg.label}</Badge>
              </div>
              {order.customerName && (
                <div className="text-xs text-muted-foreground mt-0.5">{order.customerName}</div>
              )}
              <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                <Clock className="w-3 h-3" /> {formatTime(order.createdAt)}
              </div>
            </div>
            <button onClick={() => deleteOrder.mutate(order.id)} className="shrink-0 p-1" data-testid={`button-delete-order-${order.id}`}>
              <Trash2 className="w-4 h-4 text-muted-foreground hover:text-destructive" />
            </button>
          </div>

          {/* Items */}
          <div className="space-y-1.5 mb-3">
            {order.items.map((item, i) => (
              <div key={item.id ?? i} className="flex items-center gap-2 text-sm">
                <span className="w-6 h-6 rounded-full bg-primary/20 text-primary text-xs font-black flex items-center justify-center shrink-0">
                  {item.quantity}
                </span>
                <span className="text-foreground flex-1">{item.dishName}</span>
                {item.notes && <span className="text-xs text-muted-foreground truncate max-w-[80px]">({item.notes})</span>}
                {item.taskId && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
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
              className="w-full h-12 flex items-center justify-center gap-2 bg-orange-700 hover:bg-orange-600 rounded-xl text-white font-bold text-sm transition-all active:scale-95"
              onClick={handleSendToKitchen}
              disabled={sendToKitchen.isPending}
              data-testid={`button-send-kitchen-${order.id}`}
            >
              <Send className="w-4 h-4" /> {sendToKitchen.isPending ? "שולח..." : "שלח למטבח"}
            </button>
          )}
          {order.status === "cooking" && (
            <button
              className="w-full h-12 flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-600 rounded-xl text-white font-bold text-sm transition-all active:scale-95"
              onClick={handleServed}
              data-testid={`button-served-${order.id}`}
            >
              <CheckCircle2 className="w-4 h-4" /> סמן כהוגש
            </button>
          )}
          {order.status === "served" && (
            <button
              className="w-full h-12 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 rounded-xl text-white font-black text-base transition-all active:scale-95"
              onClick={() => setShowBill(true)}
              data-testid={`button-bill-${order.id}`}
            >
              <Receipt className="w-5 h-5" /> חשבון
            </button>
          )}
        </div>
      </Card>
    </>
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
