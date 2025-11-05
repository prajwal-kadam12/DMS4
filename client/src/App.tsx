import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { NotificationPanel } from "@/components/notification-panel";
import { useAuth } from "@/hooks/useAuth";
import NotFound from "@/pages/not-found";
import Landing from "@/pages/landing";
import CreatorDashboard from "@/pages/creator-dashboard";
import ApproverDashboard from "@/pages/approver-dashboard";
import IssuerDashboard from "@/pages/issuer-dashboard";
import DocumentForm from "@/pages/document-form";
import DocumentsList from "@/pages/documents-list";
import ActivityLogPage from "@/pages/activity-log";

function Router() {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Switch>
        <Route path="/" component={Landing} />
        <Route component={Landing} />
      </Switch>
    );
  }

  const getDashboard = () => {
    if (user?.role === "approver") return ApproverDashboard;
    if (user?.role === "issuer") return IssuerDashboard;
    return CreatorDashboard;
  };

  return (
    <Switch>
      <Route path="/" component={getDashboard()} />
      <Route path="/documents" component={DocumentsList} />
      <Route path="/documents/new" component={DocumentForm} />
      <Route path="/activity" component={ActivityLogPage} />
      <Route path="/issuance" component={IssuerDashboard} />
      <Route component={NotFound} />
    </Switch>
  );
}

function AppContent() {
  const { isAuthenticated, isLoading } = useAuth();

  const style = {
    "--sidebar-width": "20rem",
    "--sidebar-width-icon": "4rem",
  };

  if (isLoading || !isAuthenticated) {
    return (
      <>
        <Toaster />
        <Router />
      </>
    );
  }

  return (
    <>
      <SidebarProvider style={style as React.CSSProperties}>
        <div className="flex h-screen w-full">
          <AppSidebar />
          <div className="flex flex-col flex-1 overflow-hidden">
            <header className="flex items-center justify-between px-4 md:px-6 py-3 md:py-4 border-b border-border bg-background">
              <SidebarTrigger data-testid="button-sidebar-toggle" />
              <NotificationPanel />
            </header>
            <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 bg-background">
              <div className="max-w-7xl mx-auto">
                <Router />
              </div>
            </main>
          </div>
        </div>
      </SidebarProvider>
      <Toaster />
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AppContent />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
