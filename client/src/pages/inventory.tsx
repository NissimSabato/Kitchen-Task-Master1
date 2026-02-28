import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Plus,
  ArrowUpRight,
  ArrowDownLeft,
  Settings2,
  Trash2,
  Package,
  Truck,
  AlertTriangle,
  Search,
  ShoppingBag,
  Clock,
  CheckCircle2,
  Send,
  Minus,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  insertInventorySchema,
  insertSupplierSchema,
  insertInventoryTransactionSchema,
  type InventoryItem,
  type Supplier,
  type InventoryTransaction,
  type SupplierOrder,
} from "@shared/schema";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

export default function InventoryPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");

  const { data: inventory = [], isLoading: loadingInventory } = useQuery<InventoryItem[]>({
    queryKey: ["/api/inventory"],
  });

  const { data: suppliers = [], isLoading: loadingSuppliers } = useQuery<Supplier[]>({
    queryKey: ["/api/suppliers"],
  });

  const createItemMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/inventory", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/inventory"] });
      toast({ title: "פריט נוסף בהצלחה" });
    },
  });

  const updateItemMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) =>
      apiRequest("PUT", `/api/inventory/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/inventory"] });
      toast({ title: "פריט עודכן בהצלחה" });
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/inventory/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/inventory"] });
      toast({ title: "פריט נמחק" });
    },
  });

  const createTransactionMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/inventory/transactions", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/inventory"] });
      queryClient.invalidateQueries({ queryKey: ["/api/inventory/transactions"] });
      toast({ title: "תנועה נרשמה בהצלחה" });
    },
  });

  const createSupplierMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/suppliers", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/suppliers"] });
      toast({ title: "ספק נוסף בהצלחה" });
    },
  });

  const updateSupplierMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) =>
      apiRequest("PUT", `/api/suppliers/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/suppliers"] });
      toast({ title: "ספק עודכן בהצלחה" });
    },
  });

  const deleteSupplierMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/suppliers/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/suppliers"] });
      toast({ title: "ספק נמחק" });
    },
  });

  const { data: supplierOrdersList = [] } = useQuery<(SupplierOrder & { items: any[] })[]>({
    queryKey: ["/api/supplier-orders"],
  });

  const createSupplierOrderMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/supplier-orders", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/supplier-orders"] });
      toast({ title: "הזמנה נשלחה לספק" });
    },
  });

  const updateSupplierOrderMutation = useMutation({
    mutationFn: async ({ id, ...data }: any) => {
      const res = await apiRequest("PATCH", `/api/supplier-orders/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/supplier-orders"] });
      toast({ title: "הזמנה עודכנה" });
    },
  });

  const deleteSupplierOrderMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/supplier-orders/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/supplier-orders"] });
      toast({ title: "הזמנה נמחקה" });
    },
  });

  const filteredInventory = inventory.filter((item) =>
    item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.category?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredSuppliers = suppliers.filter((s) =>
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.category?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6" dir="rtl">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">מלאי וספקים</h1>
          <p className="text-muted-foreground">ניהול מלאי המטבח ורשימת ספקים</p>
        </div>

        <div className="flex w-full md:w-auto gap-2">
          <div className="relative flex-1 md:w-64">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="חיפוש..."
              className="pr-9"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              data-testid="input-inventory-search"
            />
          </div>
        </div>
      </div>

      <Tabs defaultValue="inventory" className="w-full">
        <TabsList className="grid w-full max-w-xl grid-cols-3">
          <TabsTrigger value="inventory" data-testid="tab-inventory">
            <Package className="h-4 w-4 ml-2" />
            מלאי
          </TabsTrigger>
          <TabsTrigger value="suppliers" data-testid="tab-suppliers">
            <Truck className="h-4 w-4 ml-2" />
            ספקים
          </TabsTrigger>
          <TabsTrigger value="supplier-orders" data-testid="tab-supplier-orders">
            <ShoppingBag className="h-4 w-4 ml-2" />
            הזמנות לספקים
          </TabsTrigger>
        </TabsList>

        <TabsContent value="inventory" className="mt-6 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold">רשימת מלאי</h2>
            <div className="flex gap-2">
               <InventoryItemDialog 
                suppliers={suppliers} 
                onSubmit={(data) => createItemMutation.mutate(data)}
                isPending={createItemMutation.isPending}
              />
            </div>
          </div>

          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">שם פריט</TableHead>
                  <TableHead className="text-right">כמות</TableHead>
                  <TableHead className="text-right">עלות ליח'</TableHead>
                  <TableHead className="text-right">ספק</TableHead>
                  <TableHead className="text-left">פעולות</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingInventory ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8">טוען מלאי...</TableCell></TableRow>
                ) : filteredInventory.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8">לא נמצאו פריטים</TableCell></TableRow>
                ) : (
                  filteredInventory.map((item) => {
                    const isLow = item.quantity <= item.minQuantity;
                    return (
                    <TableRow key={item.id} className={isLow ? "bg-destructive/5" : ""} data-testid={`row-inventory-${item.id}`}>
                      <TableCell className="font-bold py-4">
                        <div className="flex items-center gap-2">
                          {item.name}
                          {isLow && (
                            <Badge variant="destructive" className="text-[10px] px-1.5 py-0.5" data-testid={`status-low-stock-${item.id}`}>
                              ⚠ נמוך
                            </Badge>
                          )}
                        </div>
                        {item.category && <div className="text-xs text-muted-foreground font-normal mt-0.5">{item.category}</div>}
                      </TableCell>
                      <TableCell className="py-4">
                        <span className={`font-bold text-base ${isLow ? "text-destructive" : "text-foreground"}`}>
                          {item.quantity}
                        </span>
                        <span className="text-muted-foreground text-xs mr-1">{item.unit}</span>
                        <div className="text-[10px] text-muted-foreground">מינ׳: {item.minQuantity}</div>
                      </TableCell>
                      <TableCell className="py-4 text-sm">₪{((item.costPerUnit || 0) / 100).toFixed(2)}</TableCell>
                      <TableCell className="py-4 text-sm text-muted-foreground">
                        {suppliers.find(s => s.id === item.supplierId)?.name || "-"}
                      </TableCell>
                      <TableCell className="py-4">
                        <div className="flex items-center gap-1.5">
                          <TransactionDialog 
                            item={item} 
                            type="in" 
                            onSubmit={(data) => createTransactionMutation.mutate(data)}
                            isPending={createTransactionMutation.isPending}
                          />
                          <TransactionDialog 
                            item={item} 
                            type="out" 
                            onSubmit={(data) => createTransactionMutation.mutate(data)}
                            isPending={createTransactionMutation.isPending}
                          />
                          <InventoryItemDialog 
                            item={item}
                            suppliers={suppliers}
                            onSubmit={(data) => updateItemMutation.mutate({ id: item.id, data })}
                            isPending={updateItemMutation.isPending}
                          />
                          {user?.role === "admin" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive hover:bg-destructive/10"
                              onClick={() => {
                                if (confirm("למחוק פריט זה?")) {
                                  deleteItemMutation.mutate(item.id);
                                }
                              }}
                              data-testid={`button-delete-item-${item.id}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );})
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="suppliers" className="mt-6 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold">רשימת ספקים</h2>
            <SupplierDialog 
              onSubmit={(data) => createSupplierMutation.mutate(data)}
              isPending={createSupplierMutation.isPending}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {loadingSuppliers ? (
              <div className="col-span-full text-center py-8">טוען ספקים...</div>
            ) : filteredSuppliers.length === 0 ? (
              <div className="col-span-full text-center py-8">לא נמצאו ספקים</div>
            ) : (
              filteredSuppliers.map((supplier) => (
                <Card key={supplier.id} className="hover-elevate" data-testid={`card-supplier-${supplier.id}`}>
                  <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
                    <div>
                      <CardTitle className="text-lg">{supplier.name}</CardTitle>
                      <CardDescription>{supplier.category}</CardDescription>
                    </div>
                    <div className="flex gap-1">
                      <SupplierDialog 
                        supplier={supplier}
                        onSubmit={(data) => updateSupplierMutation.mutate({ id: supplier.id, data })}
                        isPending={updateSupplierMutation.isPending}
                      />
                      {user?.role === "admin" && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive"
                          onClick={() => {
                            if (confirm("האם אתה בטוח שברצונך למחוק ספק זה?")) {
                              deleteSupplierMutation.mutate(supplier.id);
                            }
                          }}
                          data-testid={`button-delete-supplier-${supplier.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="text-sm space-y-1">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">איש קשר:</span>
                        <span>{supplier.contactName || "-"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">טלפון:</span>
                        <span>{supplier.phone || "-"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">אימייל:</span>
                        <span className="truncate max-w-[150px]">{supplier.email || "-"}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        {/* ========= SUPPLIER ORDERS TAB ========= */}
        <TabsContent value="supplier-orders" className="mt-6">
          <SupplierOrdersTab
            suppliers={suppliers}
            inventory={inventory}
            orders={supplierOrdersList}
            onCreate={(data) => createSupplierOrderMutation.mutate(data)}
            onUpdate={(id, data) => updateSupplierOrderMutation.mutate({ id, ...data })}
            onDelete={(id) => { if (confirm("למחוק הזמנה זו?")) deleteSupplierOrderMutation.mutate(id); }}
            isCreating={createSupplierOrderMutation.isPending}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ========= Supplier Orders Tab Component =========

const ORDER_STATUS: Record<string, { label: string; color: string; icon: any }> = {
  pending:  { label: "ממתין",   color: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",  icon: Clock },
  sent:     { label: "נשלח",    color: "bg-blue-500/10 text-blue-500 border-blue-500/20",        icon: Send },
  received: { label: "התקבל",   color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", icon: CheckCircle2 },
  cancelled:{ label: "בוטל",   color: "bg-destructive/10 text-destructive border-destructive/20", icon: Trash2 },
};

function SupplierOrdersTab({
  suppliers, inventory, orders, onCreate, onUpdate, onDelete, isCreating
}: {
  suppliers: Supplier[];
  inventory: InventoryItem[];
  orders: (SupplierOrder & { items: any[] })[];
  onCreate: (data: any) => void;
  onUpdate: (id: number, data: any) => void;
  onDelete: (id: number) => void;
  isCreating: boolean;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [supplierId, setSupplierId] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [orderItems, setOrderItems] = useState<{ inventoryId: number; itemName: string; quantity: number; unit: string; costPerUnit: number }[]>([]);

  const selectedSupplier = suppliers.find((s) => s.id === Number(supplierId));

  const addOrderItem = (invItem: InventoryItem) => {
    setOrderItems((prev) => {
      const exists = prev.find((i) => i.inventoryId === invItem.id);
      if (exists) return prev.map((i) => i.inventoryId === invItem.id ? { ...i, quantity: i.quantity + 1 } : i);
      return [...prev, { inventoryId: invItem.id, itemName: invItem.name, quantity: 1, unit: invItem.unit, costPerUnit: invItem.costPerUnit ?? 0 }];
    });
  };

  const removeOrderItem = (inventoryId: number) => setOrderItems((p) => p.filter((i) => i.inventoryId !== inventoryId));
  const changeQty = (inventoryId: number, delta: number) => {
    setOrderItems((p) => p.map((i) => i.inventoryId === inventoryId ? { ...i, quantity: Math.max(1, i.quantity + delta) } : i));
  };

  const totalCost = orderItems.reduce((sum, i) => sum + i.quantity * i.costPerUnit, 0);

  const handleCreate = () => {
    if (!supplierId) return;
    const sup = suppliers.find((s) => s.id === Number(supplierId));
    onCreate({
      supplierId: Number(supplierId),
      supplierName: sup?.name ?? "",
      status: "pending",
      totalCost,
      notes: notes || null,
      items: orderItems,
    });
    setDialogOpen(false);
    setSupplierId(""); setNotes(""); setOrderItems([]);
  };

  const supplierInventory = supplierId
    ? inventory.filter((i) => i.supplierId === Number(supplierId))
    : inventory;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-semibold">הזמנות לספקים</h2>
        <Button onClick={() => setDialogOpen(true)} className="gap-2" data-testid="button-create-supplier-order">
          <Plus className="w-4 h-4" /> הזמנה חדשה
        </Button>
      </div>

      {orders.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground">
            <ShoppingBag className="w-12 h-12 mx-auto mb-3 opacity-20" />
            <p>אין הזמנות לספקים עדיין</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const cfg = ORDER_STATUS[order.status] ?? ORDER_STATUS.pending;
            const Icon = cfg.icon;
            return (
              <Card key={order.id} data-testid={`card-supplier-order-${order.id}`}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold">{order.supplierName || "ספק לא ידוע"}</span>
                        <Badge className={`text-xs gap-1 ${cfg.color}`}>
                          <Icon className="w-3 h-3" />
                          {cfg.label}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {order.items.length} פריטים · סה"כ: ₪{((order.totalCost ?? 0) / 100).toFixed(0)}
                      </p>
                      {order.notes && <p className="text-xs text-muted-foreground/70 mt-1">{order.notes}</p>}
                      <div className="flex flex-wrap gap-1 mt-2">
                        {order.items.slice(0, 5).map((item, idx) => (
                          <Badge key={idx} variant="outline" className="text-xs">
                            {item.itemName} ×{item.quantity}{item.unit}
                          </Badge>
                        ))}
                        {order.items.length > 5 && <Badge variant="outline" className="text-xs">+{order.items.length - 5}</Badge>}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1 shrink-0">
                      {order.status === "pending" && (
                        <Button size="sm" variant="outline" className="h-8 text-xs border-blue-500/30 text-blue-400 hover:bg-blue-500/10"
                          onClick={() => onUpdate(order.id, { status: "sent" })} data-testid={`button-mark-sent-${order.id}`}>
                          <Send className="w-3 h-3 ml-1" /> שלח
                        </Button>
                      )}
                      {order.status === "sent" && (
                        <Button size="sm" variant="outline" className="h-8 text-xs border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
                          onClick={() => onUpdate(order.id, { status: "received" })} data-testid={`button-mark-received-${order.id}`}>
                          <CheckCircle2 className="w-3 h-3 ml-1" /> התקבל
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" className="h-8 text-xs text-destructive hover:bg-destructive/10"
                        onClick={() => onDelete(order.id)} data-testid={`button-delete-supplier-order-${order.id}`}>
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Order Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col overflow-hidden p-0" dir="rtl">
          <DialogHeader className="px-5 pt-5 pb-3 border-b border-border shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-primary" /> הזמנה חדשה לספק
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-col flex-1 overflow-hidden">
            <div className="px-5 pt-4 pb-3 shrink-0 space-y-3">
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">ספק *</Label>
                <Select value={supplierId} onValueChange={setSupplierId}>
                  <SelectTrigger data-testid="select-supplier-order-supplier">
                    <SelectValue placeholder="בחר ספק" />
                  </SelectTrigger>
                  <SelectContent>
                    {suppliers.map((s) => (
                      <SelectItem key={s.id} value={s.id.toString()}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">הערות</Label>
                <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="הוראות מיוחדות..." className="h-9" />
              </div>
            </div>

            <div className="px-5 shrink-0">
              <Label className="text-xs text-muted-foreground mb-2 block">פריטי מלאי להזמנה</Label>
              <div className="max-h-40 overflow-y-auto space-y-1 border border-border rounded-lg p-2">
                {supplierInventory.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-4">
                    {supplierId ? "אין פריטים לספק זה" : "בחר ספק לראות פריטים"}
                  </p>
                ) : supplierInventory.map((item) => (
                  <button key={item.id} onClick={() => addOrderItem(item)}
                    className="w-full flex items-center justify-between px-2 py-1.5 rounded hover:bg-primary/10 transition-colors text-right gap-2"
                    data-testid={`button-add-order-item-${item.id}`}>
                    <span className="text-sm">{item.name}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-muted-foreground">{item.unit}</span>
                      <Plus className="w-3.5 h-3.5 text-primary" />
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {orderItems.length > 0 && (
              <div className="px-5 mt-3 shrink-0">
                <Label className="text-xs text-muted-foreground mb-2 block">פריטים שנבחרו</Label>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {orderItems.map((item) => (
                    <div key={item.inventoryId} className="flex items-center gap-2 bg-muted/30 rounded px-2 py-1.5">
                      <span className="flex-1 text-sm truncate">{item.itemName}</span>
                      <button onClick={() => changeQty(item.inventoryId, -1)} className="w-6 h-6 flex items-center justify-center rounded hover:bg-muted">
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="text-sm font-bold w-6 text-center">{item.quantity}</span>
                      <button onClick={() => changeQty(item.inventoryId, 1)} className="w-6 h-6 flex items-center justify-center rounded hover:bg-primary/10 text-primary">
                        <Plus className="w-3 h-3" />
                      </button>
                      <span className="text-xs text-muted-foreground">{item.unit}</span>
                      <button onClick={() => removeOrderItem(item.inventoryId)} className="w-6 h-6 flex items-center justify-center text-muted-foreground hover:text-destructive">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-2">סה"כ משוער: ₪{(totalCost / 100).toFixed(0)}</p>
              </div>
            )}

            <div className="px-5 py-4 border-t border-border shrink-0 mt-auto">
              <div className="flex gap-2">
                <Button onClick={handleCreate} disabled={!supplierId || orderItems.length === 0 || isCreating}
                  className="flex-1 h-11" data-testid="button-submit-supplier-order">
                  <ShoppingBag className="w-4 h-4 ml-1" />
                  {isCreating ? "שולח..." : `שלח הזמנה (${orderItems.length} פריטים)`}
                </Button>
                <Button variant="outline" onClick={() => setDialogOpen(false)} className="h-11 px-4">ביטול</Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function InventoryItemDialog({ item, suppliers, onSubmit, isPending }: { 
  item?: InventoryItem, 
  suppliers: Supplier[],
  onSubmit: (data: any) => void,
  isPending: boolean
}) {
  const [open, setOpen] = useState(false);
  const form = useForm({
    resolver: zodResolver(insertInventorySchema),
    defaultValues: item ? {
      ...item,
      costPerUnit: (item.costPerUnit || 0) / 100,
    } : {
      name: "",
      unit: "יח'",
      quantity: 0,
      minQuantity: 0,
      costPerUnit: 0,
      category: "",
      supplierId: undefined,
    },
  });

  const handleSubmit = (values: any) => {
    onSubmit({
      ...values,
      costPerUnit: Math.round(values.costPerUnit * 100),
      supplierId: values.supplierId ? parseInt(values.supplierId) : null,
    });
    setOpen(false);
    form.reset();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {item ? (
          <Button variant="ghost" size="icon" data-testid={`button-edit-item-${item.id}`}>
            <Settings2 className="h-4 w-4" />
          </Button>
        ) : (
          <Button className="gap-2" data-testid="button-add-item">
            <Plus className="h-4 w-4" />
            פריט חדש
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]" dir="rtl">
        <DialogHeader>
          <DialogTitle>{item ? "עריכת פריט" : "הוספת פריט חדש"}</DialogTitle>
          <DialogDescription>
            מלא את פרטי הפריט כאן. לחץ על שמירה לסיום.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>שם הפריט</FormLabel>
                  <FormControl>
                    <Input {...field} data-testid="input-item-name" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>קטגוריה</FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value || ""} data-testid="input-item-category" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="unit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>יחידת מידה</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-item-unit">
                          <SelectValue placeholder="בחר יחידה" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="kg">kg</SelectItem>
                        <SelectItem value="ליטר">ליטר</SelectItem>
                        <SelectItem value="יח'">יח'</SelectItem>
                        <SelectItem value="גרם">גרם</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="quantity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>כמות נוכחית</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" {...field} onChange={e => field.onChange(parseFloat(e.target.value))} data-testid="input-item-quantity" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="minQuantity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>כמות מינימום</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" {...field} onChange={e => field.onChange(parseFloat(e.target.value))} data-testid="input-item-min-quantity" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="costPerUnit"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>עלות ליחידה (₪)</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" {...field} onChange={e => field.onChange(parseFloat(e.target.value))} data-testid="input-item-cost" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="supplierId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>ספק</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value?.toString()}>
                    <FormControl>
                      <SelectTrigger data-testid="select-item-supplier">
                        <SelectValue placeholder="בחר ספק" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {suppliers.map(s => (
                        <SelectItem key={s.id} value={s.id.toString()}>{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending} data-testid="button-save-item">שמור</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function TransactionDialog({ item, type, onSubmit, isPending }: { 
  item: InventoryItem, 
  type: "in" | "out", 
  onSubmit: (data: any) => void,
  isPending: boolean
}) {
  const [open, setOpen] = useState(false);
  const form = useForm({
    resolver: zodResolver(insertInventoryTransactionSchema),
    defaultValues: {
      inventoryId: item.id,
      type: type,
      quantity: 1,
      reason: "",
    },
  });

  const handleSubmit = (values: any) => {
    onSubmit(values);
    setOpen(false);
    form.reset();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button 
          variant="outline" 
          size="sm" 
          className={type === "in" ? "text-emerald-500 border-emerald-500/20" : "text-orange-500 border-orange-500/20"}
          data-testid={type === "in" ? `button-add-stock-${item.id}` : `button-reduce-stock-${item.id}`}
        >
          {type === "in" ? <Plus className="h-4 w-4 ml-1" /> : <ArrowDownLeft className="h-4 w-4 ml-1" />}
          {type === "in" ? "הוסף" : "הפחת"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]" dir="rtl">
        <DialogHeader>
          <DialogTitle>{type === "in" ? "הוספת מלאי" : "הפחתת מלאי"} - {item.name}</DialogTitle>
          <DialogDescription>
            הזן כמות {type === "in" ? "להוספה" : "להפחתה"} וסיבה.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="quantity"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>כמות ({item.unit})</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" {...field} onChange={e => field.onChange(parseFloat(e.target.value))} data-testid="input-transaction-quantity" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>סיבה</FormLabel>
                  <FormControl>
                    <Input {...field} value={field.value || ""} placeholder="לדוגמה: משלוח חדש, קלקול..." data-testid="input-transaction-reason" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending} data-testid="button-save-transaction">רשום תנועה</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function SupplierDialog({ supplier, onSubmit, isPending }: { 
  supplier?: Supplier, 
  onSubmit: (data: any) => void,
  isPending: boolean
}) {
  const [open, setOpen] = useState(false);
  const form = useForm({
    resolver: zodResolver(insertSupplierSchema),
    defaultValues: supplier || {
      name: "",
      contactName: "",
      phone: "",
      email: "",
      category: "",
      notes: "",
    },
  });

  const handleSubmit = (values: any) => {
    onSubmit(values);
    setOpen(false);
    form.reset();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {supplier ? (
          <Button variant="ghost" size="icon" data-testid={`button-edit-supplier-${supplier.id}`}>
            <Settings2 className="h-4 w-4" />
          </Button>
        ) : (
          <Button className="gap-2" data-testid="button-add-supplier">
            <Plus className="h-4 w-4" />
            ספק חדש
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]" dir="rtl">
        <DialogHeader>
          <DialogTitle>{supplier ? "עריכת ספק" : "הוספת ספק חדש"}</DialogTitle>
          <DialogDescription>
            מלא את פרטי הספק כאן. לחץ על שמירה לסיום.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>שם הספק</FormLabel>
                  <FormControl>
                    <Input {...field} data-testid="input-supplier-name" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>קטגוריה</FormLabel>
                  <FormControl>
                    <Input {...field} value={field.value || ""} placeholder="לדוגמה: ירקות, בשר, משקאות..." data-testid="input-supplier-category" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="contactName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>איש קשר</FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value || ""} data-testid="input-supplier-contact" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>טלפון</FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value || ""} data-testid="input-supplier-phone" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>אימייל</FormLabel>
                  <FormControl>
                    <Input type="email" {...field} value={field.value || ""} data-testid="input-supplier-email" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending} data-testid="button-save-supplier">שמור</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
