import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { 
  Plus, Edit2, Trash2, MoreVertical, 
  Utensils, Check, X, AlertCircle,
  Loader2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter 
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { 
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue 
} from "@/components/ui/select";
import { 
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertMenuItemSchema, insertMenuCategorySchema, type MenuItem, type MenuCategory } from "@shared/schema";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

export default function MenuPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false);
  const [isItemDialogOpen, setIsItemDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<MenuCategory | null>(null);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);

  const isAdmin = user?.role === "admin";

  const { data: categories = [], isLoading: isLoadingCategories } = useQuery<MenuCategory[]>({
    queryKey: ["/api/menu/categories"],
  });

  const { data: items = [], isLoading: isLoadingItems } = useQuery<MenuItem[]>({
    queryKey: ["/api/menu/items"],
  });

  const createCategoryMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/menu/categories", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/menu/categories"] });
      setIsCategoryDialogOpen(false);
      toast({ title: "קטגוריה נוצרה בהצלחה" });
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await apiRequest("PUT", `/api/menu/categories/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/menu/categories"] });
      setIsCategoryDialogOpen(false);
      setEditingCategory(null);
      toast({ title: "קטגוריה עודכנה בהצלחה" });
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/menu/categories/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/menu/categories"] });
      if (selectedCategoryId === editingCategory?.id) setSelectedCategoryId(null);
      toast({ title: "קטגוריה נמחקה" });
    },
  });

  const createItemMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/menu/items", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/menu/items"] });
      setIsItemDialogOpen(false);
      toast({ title: "מנה נוצרה בהצלחה" });
    },
  });

  const updateItemMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await apiRequest("PUT", `/api/menu/items/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/menu/items"] });
      setIsItemDialogOpen(false);
      setEditingItem(null);
      toast({ title: "מנה עודכנה בהצלחה" });
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/menu/items/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/menu/items"] });
      toast({ title: "מנה נמחקה" });
    },
  });

  const toggleAvailabilityMutation = useMutation({
    mutationFn: async ({ id, isAvailable }: { id: number; isAvailable: boolean }) => {
      const res = await apiRequest("PUT", `/api/menu/items/${id}`, { isAvailable });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/menu/items"] });
    },
  });

  const filteredItems = selectedCategoryId 
    ? items.filter(item => item.categoryId === selectedCategoryId)
    : items;

  const currentCategory = categories.find(c => c.id === selectedCategoryId);

  return (
    <div className="flex flex-col h-full bg-background" dir="rtl">
      <div className="flex items-center justify-between p-4 border-b">
        <h1 className="text-2xl font-bold text-foreground">ניהול תפריט</h1>
        {isAdmin && (
          <Button 
            onClick={() => {
              setEditingItem(null);
              setIsItemDialogOpen(true);
            }}
            className="gap-2 bg-primary hover:bg-primary/90"
            data-testid="button-add-item-fab"
          >
            <Plus className="w-4 h-4" />
            מנה חדשה
          </Button>
        )}
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left Panel: Categories */}
        <div className="w-64 border-l bg-card/50 overflow-y-auto p-4 space-y-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">קטגוריות</h2>
            {isAdmin && (
              <Button 
                size="icon" 
                variant="ghost" 
                className="h-8 w-8"
                onClick={() => {
                  setEditingCategory(null);
                  setIsCategoryDialogOpen(true);
                }}
                data-testid="button-add-category"
              >
                <Plus className="w-4 h-4" />
              </Button>
            )}
          </div>
          
          <div className="space-y-1">
            <Button
              variant={selectedCategoryId === null ? "secondary" : "ghost"}
              className="w-full justify-start gap-2"
              onClick={() => setSelectedCategoryId(null)}
              data-testid="button-category-all"
            >
              <Utensils className="w-4 h-4" />
              <span>הכל</span>
              <Badge variant="secondary" className="mr-auto">{items.length}</Badge>
            </Button>
            
            {categories.map((category) => (
              <div key={category.id} className="group flex items-center gap-1">
                <Button
                  variant={selectedCategoryId === category.id ? "secondary" : "ghost"}
                  className="flex-1 justify-start gap-2 truncate"
                  onClick={() => setSelectedCategoryId(category.id)}
                  data-testid={`button-category-${category.id}`}
                >
                  <span>{category.name}</span>
                  <Badge variant="secondary" className="mr-auto">
                    {items.filter(i => i.categoryId === category.id).length}
                  </Badge>
                </Button>
                
                {isAdmin && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon" variant="ghost" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity">
                        <MoreVertical className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => {
                        setEditingCategory(category);
                        setIsCategoryDialogOpen(true);
                      }}>
                        <Edit2 className="w-4 h-4 ml-2" /> ערוך
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        className="text-destructive"
                        onClick={() => deleteCategoryMutation.mutate(category.id)}
                      >
                        <Trash2 className="w-4 h-4 ml-2" /> מחק
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Right Panel: Items */}
        <div className="flex-1 overflow-y-auto p-6 bg-background">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-foreground">
              {currentCategory ? currentCategory.name : "כל המנות"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {filteredItems.length} מנות נמצאו
            </p>
          </div>

          {isLoadingItems ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 border-2 border-dashed rounded-lg">
              <Utensils className="w-12 h-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">אין מנות בקטגוריה זו</p>
              {isAdmin && (
                <Button 
                  variant="outline" 
                  className="mt-4"
                  onClick={() => setIsItemDialogOpen(true)}
                >
                  הוסף מנה ראשונה
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredItems.map((item) => (
                <Card key={item.id} className={`overflow-hidden transition-all ${!item.isAvailable ? 'opacity-60 grayscale-[0.5]' : ''}`}>
                  <CardHeader className="p-4 pb-2">
                    <div className="flex justify-between items-start gap-2">
                      <CardTitle className="text-lg font-bold leading-tight">{item.name}</CardTitle>
                      {isAdmin && (
                        <div className="flex gap-1">
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            className="h-8 w-8"
                            onClick={() => {
                              setEditingItem(item);
                              setIsItemDialogOpen(true);
                            }}
                            data-testid={`button-edit-item-${item.id}`}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </Button>
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            className="h-8 w-8 text-destructive"
                            onClick={() => {
                              if (confirm("האם אתה בטוח שברצונך למחוק מנה זו?")) {
                                deleteItemMutation.mutate(item.id);
                              }
                            }}
                            data-testid={`button-delete-item-${item.id}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="p-4 pt-0 space-y-3">
                    <p className="text-sm text-muted-foreground line-clamp-2 h-10">
                      {item.description || "אין תיאור למנה זו"}
                    </p>
                    
                    <div className="flex items-center justify-between">
                      <div className="text-lg font-bold text-primary">
                        ₪{(item.price / 100).toFixed(2)}
                      </div>
                      <div className="flex items-center gap-2">
                        <Label htmlFor={`available-${item.id}`} className="text-xs cursor-pointer">
                          {item.isAvailable ? "זמין" : "לא זמין"}
                        </Label>
                        <Switch 
                          id={`available-${item.id}`}
                          checked={item.isAvailable}
                          onCheckedChange={(checked) => {
                            toggleAvailabilityMutation.mutate({ id: item.id, isAvailable: checked });
                          }}
                          data-testid={`switch-availability-${item.id}`}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {item.preparationTime && (
                        <Badge variant="outline" className="text-[10px] px-1.5">
                          {item.preparationTime} דק' הכנה
                        </Badge>
                      )}
                      {item.allergens && item.allergens.split(',').map((allergen, idx) => (
                        <Badge key={idx} variant="secondary" className="text-[10px] px-1.5 bg-destructive/10 text-destructive border-none">
                          {allergen.trim()}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Category Dialog */}
      <Dialog open={isCategoryDialogOpen} onOpenChange={setIsCategoryDialogOpen}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>{editingCategory ? "עריכת קטגוריה" : "הוספת קטגוריה"}</DialogTitle>
          </DialogHeader>
          <CategoryForm 
            category={editingCategory} 
            onSubmit={(data) => {
              if (editingCategory) {
                updateCategoryMutation.mutate({ id: editingCategory.id, data });
              } else {
                createCategoryMutation.mutate(data);
              }
            }}
            isLoading={createCategoryMutation.isPending || updateCategoryMutation.isPending}
          />
        </DialogContent>
      </Dialog>

      {/* Item Dialog */}
      <Dialog open={isItemDialogOpen} onOpenChange={setIsItemDialogOpen}>
        <DialogContent className="max-w-2xl" dir="rtl">
          <DialogHeader>
            <DialogTitle>{editingItem ? "עריכת מנה" : "הוספת מנה חדשה"}</DialogTitle>
          </DialogHeader>
          <ItemForm 
            item={editingItem} 
            categories={categories}
            onSubmit={(data) => {
              if (editingItem) {
                updateItemMutation.mutate({ id: editingItem.id, data });
              } else {
                createItemMutation.mutate(data);
              }
            }}
            isLoading={createItemMutation.isPending || updateItemMutation.isPending}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CategoryForm({ category, onSubmit, isLoading }: { category: MenuCategory | null, onSubmit: (data: any) => void, isLoading: boolean }) {
  const form = useForm({
    resolver: zodResolver(insertMenuCategorySchema),
    defaultValues: {
      name: category?.name || "",
      icon: category?.icon || "utensils",
      sortOrder: category?.sortOrder || 0,
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>שם הקטגוריה</FormLabel>
              <FormControl>
                <Input {...field} placeholder="למשל: עיקריות, שתייה..." data-testid="input-category-name" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <DialogFooter>
          <Button type="submit" disabled={isLoading} className="w-full" data-testid="button-save-category">
            {isLoading && <Loader2 className="w-4 h-4 ml-2 animate-spin" />}
            שמור
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

function ItemForm({ item, categories, onSubmit, isLoading }: { item: MenuItem | null, categories: MenuCategory[], onSubmit: (data: any) => void, isLoading: boolean }) {
  const form = useForm({
    resolver: zodResolver(insertMenuItemSchema),
    defaultValues: {
      name: item?.name || "",
      description: item?.description || "",
      price: item?.price || 0,
      cost: item?.cost || 0,
      categoryId: item?.categoryId || (categories[0]?.id || undefined),
      isAvailable: item?.isAvailable ?? true,
      preparationTime: item?.preparationTime || 15,
      allergens: item?.allergens || "",
    }
  });

  // Helper for price display (agorot to shekel for input)
  const [shekelPrice, setShekelPrice] = useState(item ? item.price / 100 : 0);
  const [shekelCost, setShekelCost] = useState(item ? (item.cost || 0) / 100 : 0);

  const handleShekelPriceChange = (val: string) => {
    const num = parseFloat(val) || 0;
    setShekelPrice(num);
    form.setValue("price", Math.round(num * 100));
  };

  const handleShekelCostChange = (val: string) => {
    const num = parseFloat(val) || 0;
    setShekelCost(num);
    form.setValue("cost", Math.round(num * 100));
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem className="col-span-2">
                <FormLabel>שם המנה</FormLabel>
                <FormControl>
                  <Input {...field} data-testid="input-item-name" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem className="col-span-2">
                <FormLabel>תיאור</FormLabel>
                <FormControl>
                  <Textarea {...field} className="resize-none" data-testid="input-item-description" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormItem>
            <FormLabel>מחיר (₪)</FormLabel>
            <FormControl>
              <Input 
                type="number" 
                step="0.1" 
                value={shekelPrice} 
                onChange={(e) => handleShekelPriceChange(e.target.value)}
                data-testid="input-item-price"
              />
            </FormControl>
          </FormItem>
          <FormItem>
            <FormLabel>עלות (₪)</FormLabel>
            <FormControl>
              <Input 
                type="number" 
                step="0.1" 
                value={shekelCost} 
                onChange={(e) => handleShekelCostChange(e.target.value)}
                data-testid="input-item-cost"
              />
            </FormControl>
          </FormItem>
          <FormField
            control={form.control}
            name="categoryId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>קטגוריה</FormLabel>
                <Select 
                  onValueChange={(val) => field.onChange(parseInt(val))} 
                  defaultValue={field.value?.toString()}
                >
                  <FormControl>
                    <SelectTrigger data-testid="select-item-category">
                      <SelectValue placeholder="בחר קטגוריה" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {categories.map(c => (
                      <SelectItem key={c.id} value={c.id.toString()}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="preparationTime"
            render={({ field }) => (
              <FormItem>
                <FormLabel>זמן הכנה (דקות)</FormLabel>
                <FormControl>
                  <Input 
                    type="number" 
                    {...field} 
                    onChange={e => field.onChange(parseInt(e.target.value))} 
                    data-testid="input-item-prep-time"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="allergens"
            render={({ field }) => (
              <FormItem className="col-span-2">
                <FormLabel>אלרגנים (מופרדים בפסיק)</FormLabel>
                <FormControl>
                  <Input {...field} placeholder="גלוטן, לקטוז, בוטנים..." data-testid="input-item-allergens" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="isAvailable"
            render={({ field }) => (
              <FormItem className="flex items-center justify-between rounded-lg border p-3 col-span-2">
                <div className="space-y-0.5">
                  <FormLabel>זמין במלאי</FormLabel>
                </div>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    data-testid="switch-item-available"
                  />
                </FormControl>
              </FormItem>
            )}
          />
        </div>
        <DialogFooter>
          <Button type="submit" disabled={isLoading} className="w-full" data-testid="button-save-item">
            {isLoading && <Loader2 className="w-4 h-4 ml-2 animate-spin" />}
            שמור מנה
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
