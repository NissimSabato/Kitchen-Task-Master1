import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { 
  Card, CardContent, CardHeader, CardTitle, CardFooter 
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { 
  Plus, Minus, ShoppingCart, Trash2, CreditCard, Banknote, 
  ArrowRightLeft, Utensils, Clock, User, Hash, AlertCircle
} from "lucide-react";
import { type MenuItem, type MenuCategory, type PosOrder } from "@shared/schema";
import { format } from "date-fns";

interface CartItem extends MenuItem {
  quantity: number;
}

export default function PosCashier() {
  const { toast } = useToast();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [tableNumber, setTableNumber] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [notes, setNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [tipPercent, setTipPercent] = useState<number | null>(null);
  const [customTip, setCustomTip] = useState("");
  const [mobileView, setMobileView] = useState<"menu" | "cart">("menu");

  const { data: categories } = useQuery<MenuCategory[]>({
    queryKey: ["/api/menu/categories"],
  });

  const { data: items } = useQuery<MenuItem[]>({
    queryKey: ["/api/menu/items"],
  });

  const { data: recentOrders } = useQuery<PosOrder[]>({
    queryKey: ["/api/pos/orders"],
  });

  const createOrderMutation = useMutation({
    mutationFn: async (order: any) => {
      const res = await apiRequest("POST", "/api/pos/orders", order);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pos/orders"] });
      toast({ title: "ההזמנה בוצעה בהצלחה" });
      setCart([]);
      setTableNumber("");
      setCustomerName("");
      setNotes("");
      setTipPercent(null);
      setCustomTip("");
    },
  });

  const updateOrderMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const res = await apiRequest("PATCH", `/api/pos/orders/${id}`, { status });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pos/orders"] });
      toast({ title: "הזמנה בוטלה" });
    },
  });

  const addToCart = (item: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      if (existing) {
        return prev.map((i) =>
          i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { ...item, quantity: 1 }];
    });
    if (window.innerWidth < 768) setMobileView("cart");
  };

  const removeFromCart = (itemId: number) => {
    setCart((prev) => prev.filter((i) => i.id !== itemId));
  };

  const updateQuantity = (itemId: number, delta: number) => {
    setCart((prev) =>
      prev.map((i) => {
        if (i.id === itemId) {
          const newQty = Math.max(1, i.quantity + delta);
          return { ...i, quantity: newQty };
        }
        return i;
      })
    );
  };

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const tipAmount = tipPercent 
    ? Math.round(subtotal * (tipPercent / 100)) 
    : (Math.round(parseFloat(customTip) * 100) || 0);
  const total = subtotal + tipAmount;

  const handleCheckout = () => {
    if (cart.length === 0) {
      toast({ title: "הסל ריק", variant: "destructive" });
      return;
    }
    if (!tableNumber) {
      toast({ title: "נא להזין מספר שולחן", variant: "destructive" });
      return;
    }

    createOrderMutation.mutate({
      tableNumber,
      customerName,
      items: JSON.stringify(cart.map(i => ({ 
        id: i.id, 
        name: i.name, 
        price: i.price, 
        quantity: i.quantity 
      }))),
      subtotal,
      tipAmount,
      total,
      paymentMethod,
      status: "paid",
      notes,
    });
  };

  const formatPrice = (agorot: number) => `₪${(agorot / 100).toFixed(2)}`;

  return (
    <div className="flex flex-col h-full bg-background p-2 sm:p-4 gap-3 sm:gap-4 overflow-hidden" dir="rtl">
      {/* Mobile tab bar */}
      <div className="flex md:hidden gap-2 shrink-0">
        <button
          onClick={() => setMobileView("menu")}
          className={`flex-1 h-11 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all ${
            mobileView === "menu"
              ? "bg-primary text-primary-foreground"
              : "bg-card border border-card-border text-muted-foreground"
          }`}
          data-testid="button-mobile-menu-view"
        >
          <Utensils className="w-4 h-4" />
          תפריט
        </button>
        <button
          onClick={() => setMobileView("cart")}
          className={`flex-1 h-11 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all relative ${
            mobileView === "cart"
              ? "bg-primary text-primary-foreground"
              : "bg-card border border-card-border text-muted-foreground"
          }`}
          data-testid="button-mobile-cart-view"
        >
          <ShoppingCart className="w-4 h-4" />
          עגלה
          {cart.length > 0 && (
            <span className="absolute top-1 right-2 w-5 h-5 rounded-full bg-destructive text-white text-[10px] font-black flex items-center justify-center">
              {cart.length}
            </span>
          )}
        </button>
      </div>

      <div className="flex flex-1 gap-4 overflow-hidden">
        {/* Left: Menu Items */}
        <div className={`flex-[2] flex flex-col gap-4 overflow-hidden ${mobileView !== "menu" ? "hidden md:flex" : "flex"}`}>
          <Card className="flex-1 flex flex-col overflow-hidden border-card-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-xl font-bold flex items-center gap-2">
                <Utensils className="w-5 h-5 text-primary" /> תפריט
              </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 overflow-hidden p-0">
              <Tabs defaultValue="all" className="h-full flex flex-col">
                <div className="px-6 border-b">
                  <TabsList className="bg-transparent h-12 gap-2 overflow-x-auto justify-start no-scrollbar">
                    <TabsTrigger value="all" className="data-[state=active]:bg-primary/10">הכל</TabsTrigger>
                    {categories?.map((cat) => (
                      <TabsTrigger key={cat.id} value={cat.id.toString()} className="data-[state=active]:bg-primary/10">
                        {cat.name}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </div>

                <div className="flex-1 overflow-hidden">
                  <TabsContent value="all" className="h-full m-0">
                    <ScrollArea className="h-full p-3">
                      <div className="flex flex-col gap-2">
                        {items?.map((item) => (
                          <MenuItemCard key={item.id} item={item} onAdd={addToCart} />
                        ))}
                        {!items?.length && (
                          <div className="py-16 text-center text-muted-foreground">
                            <Utensils className="w-10 h-10 mx-auto mb-3 opacity-20" />
                            <p>אין פריטים בתפריט</p>
                          </div>
                        )}
                      </div>
                    </ScrollArea>
                  </TabsContent>
                  {categories?.map((cat) => (
                    <TabsContent key={cat.id} value={cat.id.toString()} className="h-full m-0">
                      <ScrollArea className="h-full p-3">
                        <div className="flex flex-col gap-2">
                          {items?.filter(i => i.categoryId === cat.id).map((item) => (
                            <MenuItemCard key={item.id} item={item} onAdd={addToCart} />
                          ))}
                        </div>
                      </ScrollArea>
                    </TabsContent>
                  ))}
                </div>
              </Tabs>
            </CardContent>
          </Card>
        </div>

        {/* Right: Current Order */}
        <div className={`flex-1 flex flex-col gap-4 overflow-hidden md:min-w-[320px] ${mobileView !== "cart" ? "hidden md:flex" : "flex"}`}>
          <Card className="flex-1 flex flex-col overflow-hidden border-card-border">
            <CardHeader className="pb-2 border-b">
              <CardTitle className="text-xl font-bold flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-primary" /> הזמנה נוכחית
              </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 overflow-hidden p-0 flex flex-col">
              <ScrollArea className="flex-1 px-4 py-2">
                {cart.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
                    <AlertCircle className="w-8 h-8 mb-2 opacity-20" />
                    <p>הסל ריק</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {cart.map((item) => (
                      <div key={item.id} className="rounded-xl border border-card-border bg-muted/30 overflow-hidden">
                        <div className="flex items-center gap-2 px-3 py-2">
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-sm truncate">{item.name}</p>
                            <p className="text-xs text-muted-foreground">{formatPrice(item.price)} ליח'</p>
                          </div>
                          <span className="font-black text-primary text-sm min-w-[52px] text-center">
                            {formatPrice(item.price * item.quantity)}
                          </span>
                          <button
                            className="p-1.5 text-destructive/60 hover:text-destructive transition-colors"
                            onClick={() => removeFromCart(item.id)}
                            data-testid={`button-remove-${item.id}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="flex border-t border-card-border">
                          <button
                            className="flex-1 h-10 flex items-center justify-center text-lg font-bold text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                            onClick={() => updateQuantity(item.id, -1)}
                            data-testid={`button-qty-minus-${item.id}`}
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <div className="flex-[1.5] h-10 flex items-center justify-center font-black text-lg border-x border-card-border">
                            {item.quantity}
                          </div>
                          <button
                            className="flex-1 h-10 flex items-center justify-center text-lg font-bold text-primary hover:bg-primary/10 transition-colors"
                            onClick={() => updateQuantity(item.id, 1)}
                            data-testid={`button-qty-plus-${item.id}`}
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>

              <div className="p-4 bg-muted/30 border-t space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">מספר שולחן</Label>
                    <Input 
                      value={tableNumber} 
                      onChange={(e) => setTableNumber(e.target.value)} 
                      placeholder="שולחן" 
                      className="h-9"
                      data-testid="input-pos-table"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">שם לקוח (אופציונלי)</Label>
                    <Input 
                      value={customerName} 
                      onChange={(e) => setCustomerName(e.target.value)} 
                      placeholder="שם" 
                      className="h-9"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">אמצעי תשלום</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { value: "cash", label: "מזומן", icon: Banknote },
                      { value: "card", label: "אשראי", icon: CreditCard },
                      { value: "transfer", label: "העברה", icon: ArrowRightLeft },
                    ].map(({ value, label, icon: Icon }) => (
                      <button
                        key={value}
                        onClick={() => setPaymentMethod(value)}
                        className={`h-12 flex flex-col items-center justify-center gap-1 rounded-lg border text-xs font-bold transition-all active:scale-95 ${
                          paymentMethod === value
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-card border-card-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
                        }`}
                        data-testid={`button-payment-${value}`}
                      >
                        <Icon className="w-4 h-4" />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">טיפ</Label>
                  <div className="flex gap-2">
                    {[10, 15].map((p) => (
                      <Button 
                        key={p} 
                        variant={tipPercent === p ? "default" : "outline"} 
                        size="sm" 
                        className="flex-1 h-8 text-xs"
                        onClick={() => {
                          setTipPercent(p);
                          setCustomTip("");
                        }}
                      >
                        +{p}%
                      </Button>
                    ))}
                    <Input 
                      placeholder="אחר" 
                      value={customTip} 
                      onChange={(e) => {
                        setCustomTip(e.target.value);
                        setTipPercent(null);
                      }}
                      className="h-8 flex-[1.5] text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">הערות</Label>
                  <Textarea 
                    value={notes} 
                    onChange={(e) => setNotes(e.target.value)} 
                    placeholder="הערות להזמנה..." 
                    className="h-16 resize-none"
                  />
                </div>

                <Separator />

                <div className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">סכום ביניים:</span>
                    <span>{formatPrice(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">טיפ:</span>
                    <span>{formatPrice(tipAmount)}</span>
                  </div>
                  <div className="flex justify-between text-lg font-black">
                    <span>סה&quot;כ לתשלום:</span>
                    <span className="text-primary">{formatPrice(total)}</span>
                  </div>
                </div>
              </div>
            </CardContent>
            <CardFooter className="p-3 border-t">
              <button
                className={`w-full h-16 rounded-xl flex items-center justify-center gap-3 font-black text-xl transition-all active:scale-95 ${
                  cart.length === 0 || createOrderMutation.isPending
                    ? "bg-muted text-muted-foreground cursor-not-allowed"
                    : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-900/30"
                }`}
                onClick={handleCheckout}
                disabled={createOrderMutation.isPending || cart.length === 0}
                data-testid="button-pos-pay"
              >
                <CreditCard className="w-6 h-6" />
                {createOrderMutation.isPending ? "מעבד..." : `שלם ${formatPrice(total)}`}
              </button>
            </CardFooter>
          </Card>
        </div>
      </div>

      {/* Bottom: Recent Orders */}
      <Card className="h-[250px] flex flex-col overflow-hidden border-card-border">
        <CardHeader className="py-3 border-b">
          <CardTitle className="text-lg font-bold flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary" /> הזמנות אחרונות
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 p-0 overflow-hidden">
          <ScrollArea className="h-full">
            <Table>
              <TableHeader className="sticky top-0 bg-card z-10">
                <TableRow>
                  <TableHead className="w-[80px] text-right"># ID</TableHead>
                  <TableHead className="text-right">שולחן</TableHead>
                  <TableHead className="text-right">לקוח</TableHead>
                  <TableHead className="text-right">סכום</TableHead>
                  <TableHead className="text-right">תשלום</TableHead>
                  <TableHead className="text-right">סטטוס</TableHead>
                  <TableHead className="text-right">תאריך</TableHead>
                  <TableHead className="text-left">פעולות</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentOrders?.slice(0, 20).map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-mono text-xs">#{order.id}</TableCell>
                    <TableCell className="font-bold">שולחן {order.tableNumber}</TableCell>
                    <TableCell>{order.customerName || "-"}</TableCell>
                    <TableCell className="font-black">{formatPrice(order.total)}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="gap-1 font-normal">
                        {order.paymentMethod === "cash" && <Banknote className="w-3 h-3" />}
                        {order.paymentMethod === "card" && <CreditCard className="w-3 h-3" />}
                        {order.paymentMethod === "transfer" && <ArrowRightLeft className="w-3 h-3" />}
                        {order.paymentMethod === "cash" ? "מזומן" : order.paymentMethod === "card" ? "אשראי" : "העברה"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge className={
                        order.status === "paid" ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" :
                        order.status === "cancelled" ? "bg-destructive/10 text-destructive border-destructive/20" :
                        "bg-blue-500/10 text-blue-500 border-blue-500/20"
                      }>
                        {order.status === "paid" ? "שולם" : order.status === "cancelled" ? "בוטל" : "פתוח"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {order.createdAt ? format(new Date(order.createdAt), "dd/MM/yyyy HH:mm") : "-"}
                    </TableCell>
                    <TableCell>
                      {order.status === "open" && (
                        <Button 
                          size="sm" 
                          variant="ghost" 
                          className="text-destructive h-8 px-2 hover:bg-destructive/10"
                          onClick={() => updateOrderMutation.mutate({ id: order.id, status: "cancelled" })}
                        >
                          בטל
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}

function MenuItemCard({ item, onAdd }: { item: MenuItem; onAdd: (item: MenuItem) => void }) {
  const formatPrice = (agorot: number) => `₪${(agorot / 100).toFixed(0)}`;
  const available = item.isAvailable !== false;

  return (
    <button
      className={`w-full text-right rounded-xl border transition-all active:scale-95 overflow-hidden ${
        available
          ? "border-card-border bg-card hover:border-primary/50 hover:bg-primary/5 cursor-pointer"
          : "border-border bg-muted/20 opacity-50 cursor-not-allowed"
      }`}
      onClick={() => available && onAdd(item)}
      disabled={!available}
      data-testid={`card-menu-item-${item.id}`}
    >
      <div className="p-3 flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
          <Utensils className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm truncate">{item.name}</p>
          {item.preparationTime && (
            <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
              <Clock className="w-2.5 h-2.5" /> {item.preparationTime} דק'
            </p>
          )}
        </div>
        <div className="shrink-0">
          <span className="text-primary font-black text-base">{formatPrice(item.price)}</span>
          {!available && <p className="text-[10px] text-destructive">אזל</p>}
        </div>
      </div>
    </button>
  );
}
