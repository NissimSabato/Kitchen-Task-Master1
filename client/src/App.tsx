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

const PAGE_TITLES: Record<string, string> = {
  "/": "לוח המטבח",
  "/chat": "צ'אט צוות",
  "/admin": "פאנל מנהל",
  "/orders": "הזמנות שולחנות",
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
        <AuthGate />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
