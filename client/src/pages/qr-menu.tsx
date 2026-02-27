import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Utensils, Info } from "lucide-react";
import { MenuCategory, MenuItem } from "@shared/schema";

type PublicMenuResponse = {
  categories: MenuCategory[];
  items: MenuItem[];
};

export default function QRMenu() {
  const { data, isLoading, error } = useQuery<PublicMenuResponse>({
    queryKey: ["/api/public/menu"],
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background p-4 flex flex-col items-center gap-6" dir="rtl">
        <Skeleton className="w-32 h-32 rounded-3xl" />
        <Skeleton className="h-10 w-48" />
        <div className="w-full max-w-md space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6 text-center" dir="rtl">
        <div className="space-y-4">
          <Utensils className="w-16 h-16 mx-auto text-muted-foreground opacity-20" />
          <h1 className="text-xl font-bold">משהו השתבש...</h1>
          <p className="text-muted-foreground">לא הצלחנו לטעון את התפריט כרגע. אנא נסו שוב מאוחר יותר.</p>
        </div>
      </div>
    );
  }

  const { categories, items } = data;

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center" dir="rtl">
        <img src="/luciana-icon.png" alt="Luciana Kitchen" className="w-24 h-24 mb-6 opacity-50 grayscale" />
        <h1 className="text-2xl font-bold mb-2">התפריט ריק כרגע</h1>
        <p className="text-muted-foreground">אנחנו עובדים על עדכון המנות, שווה לחזור בקרוב!</p>
      </div>
    );
  }

  // Sort categories by sortOrder
  const sortedCategories = [...categories].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  return (
    <div className="min-h-screen bg-background pb-12" dir="rtl">
      {/* Header */}
      <div className="relative pt-12 pb-8 px-6 text-center bg-gradient-to-b from-primary/5 to-transparent">
        <div className="w-24 h-24 mx-auto mb-4 rounded-3xl overflow-hidden border-2 border-primary/20 shadow-xl">
          <img src="/luciana-icon.png" alt="Luciana Kitchen" className="w-full h-full object-cover" />
        </div>
        <h1 className="text-3xl font-black tracking-tight text-foreground">
          Luciana <span className="text-primary">Kitchen</span>
        </h1>
        <p className="text-muted-foreground mt-1 font-medium">תפריט דיגיטלי</p>
      </div>

      <div className="px-4 max-w-2xl mx-auto">
        <Tabs defaultValue={sortedCategories[0]?.id.toString()} className="w-full">
          <div className="sticky top-0 z-50 bg-background/80 backdrop-blur-md py-4 -mx-4 px-4 mb-6">
            <TabsList className="w-full h-auto flex flex-wrap justify-start gap-2 bg-transparent p-0 overflow-x-auto no-scrollbar flex-nowrap whitespace-nowrap">
              {sortedCategories.map((cat) => (
                <TabsTrigger
                  key={cat.id}
                  value={cat.id.toString()}
                  className="rounded-full px-6 py-2 border data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:border-primary transition-all shadow-sm"
                  data-testid={`tab-category-${cat.id}`}
                >
                  {cat.name}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          {sortedCategories.map((cat) => (
            <TabsContent key={cat.id} value={cat.id.toString()} className="space-y-4 focus-visible:outline-none mt-0">
              {items
                .filter((item) => item.categoryId === cat.id)
                .map((item) => (
                  <Card key={item.id} className="overflow-hidden border-none shadow-md bg-card/50 backdrop-blur-sm" data-testid={`card-menu-item-${item.id}`}>
                    <div className="flex gap-4 p-4">
                      {item.imageUrl && (
                        <div className="w-24 h-24 rounded-xl overflow-hidden flex-shrink-0 border bg-muted">
                          <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start gap-2 mb-1">
                          <h3 className="font-bold text-lg leading-tight truncate text-foreground" data-testid={`text-item-name-${item.id}`}>
                            {item.name}
                          </h3>
                          <span className="font-black text-primary text-lg" data-testid={`text-item-price-${item.id}`}>
                            ₪{(item.price / 100).toFixed(2)}
                          </span>
                        </div>
                        {item.description && (
                          <p className="text-muted-foreground text-sm line-clamp-2 leading-snug mb-2" data-testid={`text-item-description-${item.id}`}>
                            {item.description}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-2 items-center">
                          {item.allergens && item.allergens.split(',').map((allergen, idx) => (
                            <Badge key={idx} variant="outline" className="text-[10px] py-0 px-1.5 font-medium border-muted-foreground/20 text-muted-foreground">
                              {allergen.trim()}
                            </Badge>
                          ))}
                          {item.preparationTime && (
                            <span className="text-[11px] text-muted-foreground flex items-center gap-1 ms-auto">
                              <Info className="w-3 h-3" />
                              {item.preparationTime} דק'
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </Card>
                ))}
            </TabsContent>
          ))}
        </Tabs>
      </div>

      <footer className="mt-12 text-center px-6 pb-8">
        <p className="text-xs text-muted-foreground opacity-50">
          &copy; {new Date().getFullYear()} Luciana Kitchen. כל הזכויות שמורות.
        </p>
      </footer>
    </div>
  );
}
