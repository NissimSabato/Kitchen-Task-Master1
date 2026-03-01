import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useWebSocket } from "@/hooks/use-websocket";
import { useOrders, useSendToKitchen, type OrderWithItems } from "@/hooks/use-orders";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  UtensilsCrossed, Clock, ChevronRight, Plus, Minus, X, 
  Trash2, Send, Receipt, Banknote, CreditCard, ArrowRightLeft, 
  ShieldCheck, AlertTriangle, MessageSquare, LayoutGrid, Map
} from "lucide-react";
import type { MenuItem, MenuCategory } from "@shared/schema";
import { format } from "date-fns";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";

// --- Types ---

type OrderStatus = "open" | "cooking" | "served" | "closed";

interface CartItem {
  dishName: string;
  price: number;
  quantity: number;
  notes: string;
  course: number;
}

// --- Components ---

function BillDialog({ order, onClose }: { order: OrderWithItems; onClose: () => void }) {
  const { toast } = useToast();
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [discountType, setDiscountType] = useState<"percent" | "fixed">("percent");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [serviceCharge, setServiceCharge] = useState(false);
  const [splitCount, setSplitCount] = useState(1);

  const { data: menuItems = [] } = useQuery<MenuItem[]>({ queryKey: ["/api/menu/items"] });

  const activeItems = order.items.filter(i => !i.isCancelled);
  
  const lineItems = activeItems.map((item) => {
    const menuItem = menuItems.find((m) => m.name === item.dishName);
    const unitPrice = item.price ?? menuItem?.price ?? 0;
    return { ...item, unitPrice, lineTotal: unitPrice * item.quantity };
  });

  const subtotal = lineItems.reduce((s, i) => s + i.lineTotal, 0);
  const discountVal = discountType === "percent" ? (subtotal * discountAmount / 100) : (discountAmount * 100);
  const afterDiscount = Math.max(0, subtotal - discountVal);
  const serviceVal = serviceCharge ? (afterDiscount * 0.1) : 0;
  const total = Math.round(afterDiscount + serviceVal);

  const payMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/pos/orders", {
        tableNumber: String(order.tableNumber),
        customerName: order.customerName ?? null,
        notes: order.notes ?? null,
        paymentMethod,
        subtotal,
        discountAmount: Math.round(discountVal),
        serviceChargeAmount: Math.round(serviceVal),
        total,
        status: "paid",
        paidAt: new Date().toISOString(),
        items: JSON.stringify(lineItems.map((i) => ({
          id: i.id,
          name: i.dishName,
          quantity: i.quantity,
          price: i.unitPrice,
        }))),
      });
      if (!res.ok) throw new Error("שגיאה ביצירת חשבון");
      
      await apiRequest("PUT", `/api/orders/${order.id}`, { status: "closed" });
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/pos/orders"] });
    },
    onSuccess: () => {
      toast({ title: `שולחן ${order.tableNumber} נסגר בהצלחה` });
      onClose();
    },
    onError: () => toast({ title: "שגיאה בעיבוד התשלום", variant: "destructive" }),
  });

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md p-0 overflow-hidden" dir="rtl">
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border">
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-primary" />
            חשבון — שולחן {order.tableNumber}
          </DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[60vh] px-5 py-4">
          <div className="space-y-3">
            <div className="space-y-1.5">
              {lineItems.map((item, i) => (
                <div key={i} className="flex items-center justify-between text-sm">
                  <span className="text-foreground">{item.quantity}× {item.dishName}</span>
                  <span className="text-foreground font-medium">₪{(item.lineTotal / 100).toFixed(1)}</span>
                </div>
              ))}
            </div>

            <div className="border-t border-border pt-3 space-y-2">
              <div className="flex justify-between text-sm">
                <span>סיכום ביניים</span>
                <span>₪{(subtotal / 100).toFixed(1)}</span>
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">הנחה</Label>
                <div className="flex gap-2">
                  <div className="flex rounded-md border border-input overflow-hidden shrink-0">
                    <button 
                      onClick={() => setDiscountType("percent")}
                      className={`px-3 py-1 text-xs ${discountType === "percent" ? "bg-primary text-white" : "bg-muted"}`}
                    >%</button>
                    <button 
                      onClick={() => setDiscountType("fixed")}
                      className={`px-3 py-1 text-xs ${discountType === "fixed" ? "bg-primary text-white" : "bg-muted"}`}
                    >₪</button>
                  </div>
                  <Input 
                    type="number" 
                    value={discountAmount} 
                    onChange={e => setDiscountAmount(Number(e.target.value))}
                    className="h-8"
                  />
                </div>
                {discountVal > 0 && (
                  <div className="flex justify-between text-sm text-destructive">
                    <span>הנחה:</span>
                    <span>-₪{(discountVal / 100).toFixed(1)}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Switch checked={serviceCharge} onCheckedChange={setServiceCharge} />
                  <Label className="text-sm">דמי שירות (10%)</Label>
                </div>
                {serviceVal > 0 && <span className="text-sm">₪{(serviceVal / 100).toFixed(1)}</span>}
              </div>

              <div className="space-y-2 pt-2 border-t border-dashed">
                <div className="flex items-center justify-between">
                  <Label className="text-sm">פיצול חשבון</Label>
                  <Input 
                    type="number" 
                    min={1}
                    value={splitCount} 
                    onChange={e => setSplitCount(Math.max(1, Number(e.target.value)))}
                    className="h-8 w-20"
                  />
                </div>
                {splitCount > 1 && (
                  <div className="bg-primary/10 p-2 rounded-md text-center">
                    <span className="text-primary font-bold">₪{(total / splitCount / 100).toFixed(1)} לאדם</span>
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-border pt-3 flex justify-between items-center">
              <span className="font-bold text-foreground">סה״כ לתשלום</span>
              <span className="text-2xl font-black text-primary">₪{(total / 100).toFixed(1)}</span>
            </div>

            <div>
              <Label className="text-xs text-muted-foreground mb-2 block">אמצעי תשלום</Label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "cash", label: "מזומן", icon: Banknote },
                  { id: "card", label: "כרטיס", icon: CreditCard },
                  { id: "app", label: "אפליקציה", icon: ArrowRightLeft },
                ].map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setPaymentMethod(m.id)}
                    className={`flex flex-col items-center gap-1 py-3 rounded-xl border text-xs font-bold transition-all ${
                      paymentMethod === m.id
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-muted/40 text-muted-foreground border-border hover:border-primary/50"
                    }`}
                  >
                    <m.icon className="w-5 h-5" />
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </ScrollArea>
        <div className="px-5 pb-5 pt-3 flex gap-2">
          <Button
            onClick={() => payMutation.mutate()}
            disabled={payMutation.isPending}
            className="flex-1 h-12 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-base"
            data-testid="button-close-bill"
          >
            <ShieldCheck className="w-5 h-5 ml-2" />
            {payMutation.isPending ? "מעבד..." : "סגור חשבון ✓"}
          </Button>
          <Button variant="outline" onClick={onClose} className="h-12 px-4">
            ביטול
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function WaiterPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  useWebSocket();
  const [now, setNow] = useState(new Date());
  const [kitchenReadyTable, setKitchenReadyTable] = useState<number | null>(null);
  const [waiterCalledTable, setWaiterCalledTable] = useState<number | null>(null);
  const [selectedTable, setSelectedTable] = useState<number | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [activeTab, setActiveTab] = useState<number | null>(null);
  const [itemNoteModal, setItemNoteModal] = useState<{index?: number, dishName?: string, price?: number} | null>(null);
  const [cancelModal, setCancelModal] = useState<{itemId: number, dishName: string} | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [showBill, setShowBill] = useState(false);

  const { data: orders = [], refetch: refetchOrders } = useOrders();
  const { data: categories = [] } = useQuery<MenuCategory[]>({ queryKey: ["/api/menu/categories"] });
  const { data: menuItems = [] } = useQuery<MenuItem[]>({ queryKey: ["/api/menu/items"] });
  const { data: restaurantTables = [] } = useQuery<any[]>({ queryKey: ["/api/restaurant-tables"] });
  const [viewMode, setViewMode] = useState<"map" | "grid">("map");
  
  const sendToKitchen = useSendToKitchen();

  // Effects
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleKitchenReady = (e: any) => {
      const { tableNumber } = e.detail;
      setKitchenReadyTable(tableNumber);
      
      try {
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.frequency.value = 880; gain.gain.value = 0.3;
        osc.start(); setTimeout(() => osc.stop(), 300);
      } catch (err) {}
    };
    window.addEventListener('kitchen-ready', handleKitchenReady);
    return () => window.removeEventListener('kitchen-ready', handleKitchenReady);
  }, []);

  useEffect(() => {
    const handleWaiterCalled = (e: any) => {
      const { tableNumber } = e.detail;
      setWaiterCalledTable(tableNumber);
      try {
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.frequency.value = 660; gain.gain.value = 0.3;
        osc.start(); setTimeout(() => { osc.frequency.value = 880; }, 150);
        setTimeout(() => osc.stop(), 350);
      } catch (_) {}
    };
    window.addEventListener('waiter-called', handleWaiterCalled);
    return () => window.removeEventListener('waiter-called', handleWaiterCalled);
  }, []);

  // Polling
  useEffect(() => {
    const timer = setInterval(() => refetchOrders(), 8000);
    return () => clearInterval(timer);
  }, [refetchOrders]);

  // Derived
  const activeOrder = useMemo(() => 
    orders.find(o => o.tableNumber === selectedTable && o.status !== 'closed'),
  [orders, selectedTable]);

  useEffect(() => {
    if (activeOrder && activeOrder.status === 'open') {
      // Sync cart with draft order items if it's a draft
      setCart(activeOrder.items.map(i => ({
        dishName: i.dishName,
        price: i.price ?? 0,
        quantity: i.quantity,
        notes: i.notes ?? "",
        course: i.course ?? 1
      })));
    } else if (!activeOrder) {
      setCart([]);
    }
  }, [activeOrder]);

  const filteredItems = useMemo(() => {
    if (!activeTab && categories.length > 0) setActiveTab(categories[0].id);
    return menuItems.filter(m => m.categoryId === activeTab && m.isAvailable);
  }, [menuItems, activeTab, categories]);

  const addToCart = (item: MenuItem, notes = "", course = 1) => {
    setCart(prev => {
      const existing = prev.find(i => i.dishName === item.name && i.course === course);
      if (existing) {
        return prev.map(i => i === existing ? { ...i, quantity: i.quantity + 1, notes: notes || i.notes } : i);
      }
      return [...prev, { dishName: item.name, price: item.price, quantity: 1, notes, course }];
    });
  };

  const updateCartQty = (index: number, delta: number) => {
    setCart(prev => prev.map((item, i) => {
      if (i === index) {
        return { ...item, quantity: Math.max(1, item.quantity + delta) };
      }
      return item;
    }));
  };

  const removeFromCart = (index: number) => {
    setCart(prev => prev.filter((_, i) => i !== index));
  };

  const updateCartCourse = (index: number, course: number) => {
    setCart(prev => prev.map((item, i) => {
      if (i === index) return { ...item, course };
      return item;
    }));
  };

  const handleSaveDraft = async () => {
    if (cart.length === 0) return;
    try {
      if (activeOrder) {
        await apiRequest("POST", `/api/orders/${activeOrder.id}/add-items`, { items: cart });
      } else {
        await apiRequest("POST", "/api/orders", {
          tableNumber: selectedTable,
          status: "open",
          items: cart
        });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
      toast({ title: "הזמנה נשמרה כטיוטה" });
      setSelectedTable(null);
    } catch (e) {
      toast({ title: "שגיאה בשמירת טיוטה", variant: "destructive" });
    }
  };

  const handleSendToKitchen = async () => {
    if (cart.length === 0) return;
    try {
      let orderId = activeOrder?.id;
      if (!orderId) {
        const res = await apiRequest("POST", "/api/orders", {
          tableNumber: selectedTable,
          status: "open",
          items: cart
        });
        const order = await res.json();
        orderId = order.id;
      } else if (activeOrder.status === 'open' && cart.length > 0) {
        await apiRequest("POST", `/api/orders/${orderId}/add-items`, { items: cart });
      }

      await apiRequest("POST", `/api/orders/${orderId}/send-to-kitchen`);
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
      toast({ title: "הזמנה נשלחה למטבח! 🚀" });
      setSelectedTable(null);
    } catch (e) {
      toast({ title: "שגיאה בשליחה למטבח", variant: "destructive" });
    }
  };

  const handleAddMoreToKitchen = async () => {
    if (cart.length === 0) return;
    try {
      await apiRequest("POST", `/api/orders/${activeOrder!.id}/add-items`, { items: cart });
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
      toast({ title: "מנות נוספו ונשלחו למטבח!" });
      setCart([]); // Clear temporary cart after adding to active kitchen order
    } catch (e) {
      toast({ title: "שגיאה בהוספת מנות", variant: "destructive" });
    }
  };

  const cancelItem = async () => {
    if (!cancelModal) return;
    try {
      await apiRequest("PATCH", `/api/order-items/${cancelModal.itemId}`, {
        isCancelled: true,
        cancelReason
      });
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
      setCancelModal(null);
      setCancelReason("");
      toast({ title: "מנה בוטלה" });
    } catch (e) {
      toast({ title: "שגיאה בביטול מנה", variant: "destructive" });
    }
  };

  // --- Views ---

  if (selectedTable === null) {
    return (
      <div className="flex flex-col h-full bg-background" dir="rtl">
        {/* Top Bar */}
        <header className="flex items-center justify-between p-4 border-b border-border bg-card sticky top-0 z-50">
          <div>
            <h1 className="text-xl font-black text-primary">מסך מלצר</h1>
            <p className="text-xs text-muted-foreground">{format(now, "HH:mm:ss")}</p>
          </div>
          <div className="text-left">
            <span className="text-sm font-bold">{user?.firstName} {user?.lastName}</span>
          </div>
        </header>

        {waiterCalledTable && (
          <div className="bg-green-600 text-white p-3 flex items-center justify-between animate-pulse">
            <span className="font-bold">🍽️ צקר קורא — שולחן {waiterCalledTable} מוכן לאיסוף!</span>
            <button onClick={() => setWaiterCalledTable(null)}><X className="w-5 h-5" /></button>
          </div>
        )}
        {kitchenReadyTable && (
          <div className="bg-orange-500 text-white p-3 flex items-center justify-between animate-pulse">
            <span className="font-bold">🔔 שולחן {kitchenReadyTable} מוכן להגשה!</span>
            <button onClick={() => setKitchenReadyTable(null)}><X className="w-5 h-5" /></button>
          </div>
        )}

        <main className="flex-1 overflow-auto flex flex-col">
          {/* Toolbar */}
          <div className="flex items-center justify-between px-4 pt-3 pb-2 gap-2">
            <div className="flex items-center gap-3">
              <h2 className="text-base font-bold">בחר שולחן</h2>
              {/* Legend */}
              <div className="hidden sm:flex items-center gap-2 text-[10px]">
                {[
                  { color: "bg-emerald-500", label: "פנוי" },
                  { color: "bg-yellow-500",  label: "טיוטה" },
                  { color: "bg-orange-500",  label: "במטבח" },
                  { color: "bg-blue-500",    label: "הוגש" },
                ].map(s => (
                  <span key={s.label} className="flex items-center gap-1">
                    <span className={`w-2.5 h-2.5 rounded-full ${s.color}`} />
                    {s.label}
                  </span>
                ))}
              </div>
            </div>
            {/* View toggle */}
            <div className="flex rounded-lg border border-border overflow-hidden shrink-0">
              <button
                onClick={() => setViewMode("map")}
                data-testid="view-map"
                className={`px-2 py-1.5 flex items-center gap-1 text-xs font-bold transition-all ${viewMode === "map" ? "bg-primary text-white" : "text-muted-foreground hover:bg-muted"}`}
              >
                <Map className="w-3.5 h-3.5" /> מפה
              </button>
              <button
                onClick={() => setViewMode("grid")}
                data-testid="view-grid"
                className={`px-2 py-1.5 flex items-center gap-1 text-xs font-bold transition-all ${viewMode === "grid" ? "bg-primary text-white" : "text-muted-foreground hover:bg-muted"}`}
              >
                <LayoutGrid className="w-3.5 h-3.5" /> גריד
              </button>
            </div>
          </div>

          {viewMode === "map" && restaurantTables.length > 0 ? (
            /* ── Floor Plan View ── */
            <div className="flex-1 px-4 pb-4">
              <div
                className="relative w-full rounded-xl border border-border bg-slate-950/60"
                style={{ aspectRatio: "16/9" }}
              >
                <div className="absolute inset-0 opacity-10 pointer-events-none rounded-xl"
                  style={{ backgroundImage: "radial-gradient(circle, #94a3b8 1px, transparent 1px)", backgroundSize: "5% 5%" }} />
                {restaurantTables.map((table: any) => {
                  const order = orders.find(o => o.tableNumber === table.number && o.status !== 'closed');
                  let bg = "bg-emerald-500/15 border-emerald-500";
                  let statusLabel = "פנוי";
                  let textColor = "text-emerald-300";
                  if (order) {
                    if (order.status === 'open')    { bg = "bg-yellow-500/15 border-yellow-500";  statusLabel = "טיוטה";  textColor = "text-yellow-300"; }
                    if (order.status === 'cooking') { bg = "bg-orange-500/15 border-orange-500";  statusLabel = "במטבח";  textColor = "text-orange-300"; }
                    if (order.status === 'served')  { bg = "bg-blue-500/15 border-blue-500";      statusLabel = "הוגש";   textColor = "text-blue-300"; }
                  }
                  const isRound = table.shape === "round";
                  return (
                    <button
                      key={table.id}
                      data-testid={`table-btn-${table.number}`}
                      onClick={() => setSelectedTable(table.number)}
                      style={{
                        position: "absolute",
                        left: `${table.x}%`,
                        top: `${table.y}%`,
                        width: `${table.width}%`,
                        height: `${table.height}%`,
                        borderRadius: isRound ? "50%" : "10px",
                      }}
                      className={`border-2 ${bg} flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-all hover:brightness-125`}
                    >
                      <span className="text-white font-black leading-tight" style={{ fontSize: "clamp(8px, 1.5vw, 16px)" }}>
                        {table.number}
                      </span>
                      <span className={`font-bold leading-tight ${textColor}`} style={{ fontSize: "clamp(6px, 1vw, 11px)" }}>
                        {statusLabel}
                      </span>
                      {table.seats && (
                        <span className="text-slate-500 leading-tight" style={{ fontSize: "clamp(5px, 0.8vw, 9px)" }}>
                          👤{table.seats}
                        </span>
                      )}
                      {table.label && (
                        <span className="text-slate-400 truncate leading-tight" style={{ fontSize: "clamp(5px, 0.8vw, 9px)", maxWidth: "90%" }}>
                          {table.label}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* ── Grid View (fallback or selected) ── */
            <div className="p-4 grid grid-cols-4 gap-3">
              {(restaurantTables.length > 0 ? restaurantTables : Array.from({ length: 20 }, (_, i) => ({ number: i + 1, seats: 4 }))).map((table: any) => {
                const n = table.number;
                const order = orders.find(o => o.tableNumber === n && o.status !== 'closed');
                let borderColor = "border-emerald-500 bg-emerald-500/5";
                let statusLabel = "פנוי";
                if (order) {
                  if (order.status === 'open')    { borderColor = "border-yellow-500 bg-yellow-500/5"; statusLabel = "טיוטה"; }
                  else if (order.status === 'cooking') { borderColor = "border-orange-500 bg-orange-500/5"; statusLabel = "במטבח"; }
                  else if (order.status === 'served')  { borderColor = "border-blue-500 bg-blue-500/5";    statusLabel = "הוגש"; }
                }
                return (
                  <button
                    key={n}
                    data-testid={`table-btn-${n}`}
                    onClick={() => setSelectedTable(n)}
                    className={`aspect-square rounded-2xl border-2 flex flex-col items-center justify-center gap-1 active:scale-95 transition-all ${borderColor}`}
                  >
                    <span className="text-2xl font-black">{n}</span>
                    <span className="text-[10px] font-bold opacity-80">{statusLabel}</span>
                    {table.seats && (
                      <span className="text-[9px] text-muted-foreground">👤{table.seats}</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background" dir="rtl">
      {showBill && activeOrder && <BillDialog order={activeOrder} onClose={() => setShowBill(false)} />}
      
      {/* Header */}
      <header className="flex items-center gap-4 p-4 border-b border-border bg-card sticky top-0 z-50">
        <Button variant="ghost" size="icon" onClick={() => setSelectedTable(null)}>
          <ChevronRight className="w-6 h-6" />
        </Button>
        <div className="flex-1">
          <h1 className="text-xl font-black">שולחן {selectedTable}</h1>
          {activeOrder && (
             <Badge variant="outline" className="text-[10px] uppercase font-black">
                {activeOrder.status === 'open' ? 'טיוטה' : activeOrder.status === 'cooking' ? 'במטבח' : 'מוכן'}
             </Badge>
          )}
        </div>
      </header>

      <main className="flex-1 overflow-hidden flex flex-col">
        {/* View content based on order status */}
        {(!activeOrder || activeOrder.status === 'open' || (activeOrder.status === 'cooking')) ? (
          <>
            {/* Category Tabs */}
            <div className="flex gap-2 p-3 overflow-x-auto no-scrollbar shrink-0 border-b">
              {categories.map(c => (
                <Button
                  key={c.id}
                  variant={activeTab === c.id ? "default" : "outline"}
                  className="rounded-full h-10 px-6 shrink-0 font-bold"
                  onClick={() => setActiveTab(c.id)}
                >
                  {c.name}
                </Button>
              ))}
            </div>

            <div className="flex-1 overflow-auto p-3">
              {/* If cooking, show current items first */}
              {activeOrder?.status === 'cooking' && (
                <div className="mb-6 space-y-2">
                  <h3 className="text-sm font-bold text-muted-foreground flex items-center gap-2">
                    <Clock className="w-4 h-4" /> מנות במטבח
                  </h3>
                  {activeOrder.items.map(item => (
                    <div key={item.id} className={`flex items-center gap-3 p-3 rounded-xl bg-card border ${item.isCancelled ? 'opacity-50 grayscale' : 'border-border'}`}>
                      <Badge variant="secondary" className="h-6 w-6 rounded-full p-0 flex items-center justify-center">{item.course}</Badge>
                      <div className="flex-1 min-w-0">
                        <p className={`font-bold ${item.isCancelled ? 'line-through' : ''}`}>{item.quantity}× {item.dishName}</p>
                        {item.notes && <p className="text-xs text-muted-foreground">({item.notes})</p>}
                      </div>
                      {!item.isCancelled && (
                        <Button 
                          variant="ghost" size="icon" className="text-destructive"
                          onClick={() => setCancelModal({ itemId: item.id, dishName: item.dishName })}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                  <div className="h-px bg-border my-4" />
                  <h3 className="text-sm font-bold text-muted-foreground flex items-center gap-2">
                    <Plus className="w-4 h-4" /> הוסף מנות חדשות
                  </h3>
                </div>
              )}

              {/* Menu Items Grid */}
              <div className="grid grid-cols-2 gap-3 pb-32">
                {filteredItems.map(m => {
                   let timer: any;
                   return (
                    <Card 
                      key={m.id} 
                      data-testid={`item-card-${m.id}`}
                      className="overflow-hidden active:scale-95 transition-all touch-none"
                      onMouseDown={() => {
                        timer = setTimeout(() => setItemNoteModal({ dishName: m.name, price: m.price }), 500);
                      }}
                      onMouseUp={() => clearTimeout(timer)}
                      onMouseLeave={() => clearTimeout(timer)}
                      onTouchStart={() => {
                        timer = setTimeout(() => setItemNoteModal({ dishName: m.name, price: m.price }), 500);
                      }}
                      onTouchEnd={() => clearTimeout(timer)}
                    >
                      <div className="p-3 flex flex-col h-full">
                        <div className="flex-1">
                          <p className="font-bold leading-tight">{m.name}</p>
                          <p className="text-[10px] text-muted-foreground line-clamp-2 mt-1">{m.description}</p>
                        </div>
                        <div className="mt-3 flex items-center justify-between">
                          <span className="text-primary font-black">₪{(m.price / 100).toFixed(0)}</span>
                          <Button 
                            size="icon" 
                            className="h-10 w-10 rounded-full"
                            onClick={(e) => { e.stopPropagation(); addToCart(m); }}
                          >
                            <Plus className="w-5 h-5" />
                          </Button>
                        </div>
                      </div>
                    </Card>
                   );
                })}
              </div>
            </div>

            {/* Sticky Cart */}
            <div className="fixed bottom-0 left-0 right-0 bg-card border-t border-border shadow-2xl p-4 max-h-[50vh] flex flex-col z-40">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-black flex items-center gap-2">
                  <UtensilsCrossed className="w-5 h-5 text-primary" />
                  הסל שלך ({cart.reduce((a, b) => a + b.quantity, 0)})
                </h3>
                {cart.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={() => setCart([])} className="text-xs">רוקן סל</Button>
                )}
              </div>
              
              <ScrollArea className="flex-1 mb-4">
                {cart.length === 0 ? (
                  <div className="py-8 text-center text-muted-foreground italic">הסל ריק — בחר מנות מהתפריט</div>
                ) : (
                  <div className="space-y-2">
                    {cart.map((item, i) => (
                      <div key={i} className="flex items-center gap-2 bg-muted/50 p-2 rounded-xl">
                        {/* Course Selector */}
                        <div className="flex flex-col gap-1 shrink-0">
                          {[1, 2, 3].map(c => (
                            <button
                              key={c}
                              onClick={() => updateCartCourse(i, c)}
                              className={`w-6 h-6 rounded-md text-[10px] font-bold flex items-center justify-center transition-all ${item.course === c ? 'bg-primary text-white' : 'bg-muted border border-border text-muted-foreground'}`}
                            >
                              ק{c}
                            </button>
                          ))}
                        </div>
                        
                        <div className="flex-1 min-w-0" onClick={() => setItemNoteModal({ ...item, index: i })}>
                          <p className="text-sm font-bold truncate">{item.dishName}</p>
                          {item.notes && <p className="text-[10px] text-muted-foreground truncate">{item.notes}</p>}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button onClick={() => updateCartQty(i, -1)} className="w-8 h-8 rounded-lg bg-card border border-border flex items-center justify-center"><Minus className="w-4 h-4" /></button>
                          <span className="w-6 text-center font-black">{item.quantity}</span>
                          <button onClick={() => updateCartQty(i, 1)} className="w-8 h-8 rounded-lg bg-card border border-border flex items-center justify-center"><Plus className="w-4 h-4" /></button>
                        </div>
                        
                        <Button variant="ghost" size="icon" onClick={() => removeFromCart(i)} className="text-muted-foreground">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>

              <div className="grid grid-cols-2 gap-3">
                {activeOrder?.status === 'cooking' ? (
                  <Button 
                    className="col-span-2 h-14 text-lg font-black bg-emerald-600 hover:bg-emerald-500"
                    disabled={cart.length === 0}
                    onClick={handleAddMoreToKitchen}
                  >
                    הוסף מנות למטבח 🚀
                  </Button>
                ) : (
                  <>
                    <Button 
                      variant="outline" 
                      className="h-14 font-bold border-primary text-primary"
                      onClick={handleSaveDraft}
                      disabled={cart.length === 0}
                    >
                      שמור כטיוטה
                    </Button>
                    <Button 
                      className="h-14 text-lg font-black bg-emerald-600 hover:bg-emerald-500"
                      onClick={handleSendToKitchen}
                      disabled={cart.length === 0}
                    >
                      שלח למטבח 🚀
                    </Button>
                  </>
                )}
              </div>
            </div>
          </>
        ) : (
          /* Served Status View */
          <div className="flex-1 flex flex-col p-4 bg-muted/30">
            <div className="bg-blue-500/20 border border-blue-500/30 text-blue-400 p-4 rounded-2xl flex items-center gap-3 mb-6">
              <ShieldCheck className="w-6 h-6" />
              <span className="font-bold">השולחן מוגש ומוכן לתשלום</span>
            </div>

            <Card className="mb-6 flex-1 overflow-auto">
               <CardHeader>
                 <CardTitle className="text-sm font-bold text-muted-foreground">סיכום הזמנה</CardTitle>
               </CardHeader>
               <CardContent className="space-y-3">
                 {activeOrder?.items.map(item => (
                   <div key={item.id} className={`flex justify-between items-center ${item.isCancelled ? 'opacity-30' : ''}`}>
                     <div>
                       <p className={`font-bold ${item.isCancelled ? 'line-through' : ''}`}>{item.quantity}× {item.dishName}</p>
                       <p className="text-xs text-muted-foreground">מנה {item.course}</p>
                     </div>
                     <span className="font-medium">₪{((item.price || 0) * item.quantity / 100).toFixed(1)}</span>
                   </div>
                 ))}
                 <div className="pt-3 border-t border-dashed flex justify-between items-center">
                   <span className="font-black">סה״כ</span>
                   <span className="text-xl font-black text-primary">₪{(activeOrder.items.reduce((s, i) => s + (i.isCancelled ? 0 : (i.price || 0) * i.quantity), 0) / 100).toFixed(1)}</span>
                 </div>
               </CardContent>
            </Card>

            <Button 
              className="h-16 text-xl font-black gap-3"
              onClick={() => setShowBill(true)}
            >
              <Receipt className="w-6 h-6" />
              💳 חשבון
            </Button>
          </div>
        )}
      </main>

      {/* Item Notes Modal */}
      <Dialog open={!!itemNoteModal} onOpenChange={() => setItemNoteModal(null)}>
        <DialogContent className="max-w-xs" dir="rtl">
          <DialogHeader>
            <DialogTitle>הערות למנה: {itemNoteModal?.dishName}</DialogTitle>
          </DialogHeader>
          <Textarea 
            placeholder="הערות מיוחדות, אלרגיות..." 
            value={itemNoteModal?.index !== undefined ? cart[itemNoteModal.index].notes : ""}
            onChange={e => {
              if (itemNoteModal?.index !== undefined) {
                setCart(prev => prev.map((it, idx) => idx === itemNoteModal.index ? { ...it, notes: e.target.value } : it));
              }
            }}
          />
          <DialogFooter>
            <Button onClick={() => {
              if (itemNoteModal?.index === undefined && itemNoteModal?.dishName) {
                addToCart({ name: itemNoteModal.dishName, price: itemNoteModal.price } as MenuItem, (document.querySelector('textarea') as HTMLTextAreaElement).value);
              }
              setItemNoteModal(null);
            }}>אישור</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Item Confirmation */}
      <Dialog open={!!cancelModal} onOpenChange={() => setCancelModal(null)}>
        <DialogContent className="max-w-xs" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="w-5 h-5" /> ביטול מנה
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm py-2">האם לבטל את המנה <strong>{cancelModal?.dishName}</strong>?</p>
          <div className="space-y-2">
            <Label className="text-xs">סיבת ביטול</Label>
            <Textarea 
              placeholder="טעות בהקלדה / לקוח התחרט..." 
              value={cancelReason}
              onChange={e => setCancelReason(e.target.value)}
            />
          </div>
          <DialogFooter className="flex gap-2">
            <Button variant="destructive" className="flex-1" onClick={cancelItem}>בטל מנה</Button>
            <Button variant="outline" className="flex-1" onClick={() => setCancelModal(null)}>חזרה</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
