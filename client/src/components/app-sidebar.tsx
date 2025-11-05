import { useAuth } from "@/hooks/useAuth";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { FileText, LayoutDashboard, History, LogOut, FileInput } from "lucide-react";
import { Link, useLocation } from "wouter";
import { Badge } from "@/components/ui/badge";

export function AppSidebar() {
  const { user } = useAuth();
  const [location] = useLocation();

  const creatorItems = [
    {
      title: "Dashboard",
      url: "/",
      icon: LayoutDashboard,
    },
    {
      title: "My Documents",
      url: "/documents",
      icon: FileText,
    },
    {
      title: "Activity Log",
      url: "/activity",
      icon: History,
    },
  ];

  const approverItems = [
    {
      title: "Dashboard",
      url: "/",
      icon: LayoutDashboard,
    },
    {
      title: "Documents",
      url: "/documents",
      icon: FileText,
    },
    {
      title: "Activity Log",
      url: "/activity",
      icon: History,
    },
  ];

  const issuerItems = [
    {
      title: "Dashboard",
      url: "/",
      icon: LayoutDashboard,
    },
    {
      title: "Pending Issuance",
      url: "/issuance",
      icon: FileInput,
    },
    {
      title: "All Documents",
      url: "/documents",
      icon: FileText,
    },
    {
      title: "Activity Log",
      url: "/activity",
      icon: History,
    },
  ];

  const menuItems = user?.role === 'creator' 
    ? creatorItems 
    : user?.role === 'approver'
    ? approverItems
    : issuerItems;

  const getRoleLabel = (role: string) => {
    if (role === 'creator') return 'Creator';
    if (role === 'approver') return 'Approver';
    if (role === 'issuer') return 'Issuer (MR)';
    return role;
  };

  return (
    <Sidebar>
      <SidebarHeader className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-lg shadow-primary/20">
            <FileText className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-base font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">DMS</h2>
            <p className="text-xs text-muted-foreground">Documents</p>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton 
                    asChild
                    data-active={location === item.url}
                    className="data-[active=true]:bg-sidebar-accent"
                    data-testid={`sidebar-${item.title.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    <Link href={item.url}>
                      <item.icon className="w-4 h-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-3 border-t border-sidebar-border">
        <div className="space-y-2">
          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-gradient-to-br from-sidebar-accent/50 to-sidebar-accent/30 border border-sidebar-border/50">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white text-xs font-bold shadow-md flex-shrink-0">
              {user?.firstName?.[0] || user?.email?.[0]?.toUpperCase() || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-sidebar-foreground truncate" data-testid="text-user-name">
                {user?.firstName && user?.lastName 
                  ? `${user.firstName} ${user.lastName}` 
                  : user?.email}
              </p>
              <Badge variant="secondary" className="text-[10px] mt-0.5 px-1.5 py-0" data-testid="badge-user-role">
                {user?.role ? getRoleLabel(user.role) : 'User'}
              </Badge>
            </div>
          </div>
          <button 
            onClick={async () => {
              await fetch("/api/logout", { method: "POST", credentials: "include" });
              window.location.href = "/";
            }}
            className="flex items-center gap-2 p-2 rounded-lg hover-elevate active-elevate-2 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors w-full text-left border border-transparent hover:border-border"
            data-testid="button-logout"
          >
            <LogOut className="w-4 h-4" />
            <span>Log Out</span>
          </button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
