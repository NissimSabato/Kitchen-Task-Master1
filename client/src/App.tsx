import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { useAuth } from "@/hooks/use-auth";
import { useWebSocket } from "@/hooks/use-websocket";
import { Skeleton } from "@/components/ui/skeleton";
import NotFound from "@/pages/not-found";
import Login from "@/pages/login";
import PendingApproval from "@/pages/pending";
import Dashboard from "@/pages/dashboard";
import Chat from "@/pages/chat";
import Admin from "@/pages/admin";
import Orders from "@/pages/orders";
import Menu from "@/pages/menu";
import Inventory from "@/pages/inventory";
import Pos from "@/pages/pos";
import Shifts from "@/pages/shifts";
import Maintenance from "@/pages/maintenance";
import Reports from "@/pages/reports";
import Cameras from "@/pages/cameras";
import Waiter from "@/pages/waiter";
import KitchenOrders from "@/pages/kitchen-orders";
import QRMenu from "@/pages/qr-menu";

const PAGE_TITLES: Record<string, string> = {
  "/": "לוח משימות מטבח",
  "/kitchen-orders": "הזמנות מטבח",
  "/chat": "צ'אט צוות",
  "/admin": "פאנל מנהל",
  "/orders": "הזמנות שולחנות",
  "/menu": "ניהול תפריט",
  "/inventory": "מלאי וספקים",
  "/pos": "קופה",
  "/shifts": "משמרות ונוכחות",
  "/maintenance": "תחזוקה",
  "/reports": "דוחות וניתוח",
  "/cameras": "מצלמות",
  "/waiter": "מסך מלצר",
};

function AppLayout() {
  useWebSocket();
  const [location] = useLocation();
  const pageTitle = PAGE_TITLES[location] ?? "";

  return (
    <SidebarProvider>
      <div className="flex h-screen w-full overflow-hidden">
        <AppSidebar />
        <div className="flex flex-col flex-1 min-w-0">
          <header className="flex items-center gap-3 px-3 sm:px-4 py-3 border-b border-border shrink-0 h-14">
            <SidebarTrigger data-testid="button-sidebar-toggle" className="shrink-0" />
            {pageTitle && (
              <span className="font-bold text-foreground text-base truncate" dir="rtl">
                {pageTitle}
              </span>
            )}
          </header>
          <main className="flex-1 overflow-hidden">
            <Switch>
              <Route path="/" component={Dashboard} />
              <Route path="/chat" component={Chat} />
              <Route path="/admin" component={Admin} />
              <Route path="/orders" component={Orders} />
              <Route path="/menu" component={Menu} />
              <Route path="/inventory" component={Inventory} />
              <Route path="/pos" component={Pos} />
              <Route path="/shifts" component={Shifts} />
              <Route path="/maintenance" component={Maintenance} />
              <Route path="/reports" component={Reports} />
              <Route path="/cameras" component={Cameras} />
              <Route path="/waiter" component={Waiter} />
              <Route path="/kitchen-orders" component={KitchenOrders} />
              <Route component={NotFound} />
            </Switch>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function AuthGate() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="space-y-3 w-64">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </div>
    );
  }

  if (!user) return <Login />;

  const status = (user as any).approvalStatus;
  if (status === "pending") return <PendingApproval />;
  if (status === "rejected") return <PendingApproval rejected />;

  return <AppLayout />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Switch>
          <Route path="/qr" component={QRMenu} />
          <Route path="/menu/public" component={QRMenu} />
          <Route>
            <AuthGate />
          </Route>
        </Switch>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
