import {
  createFileRoute,
  Link,
  Outlet,
  redirect,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import {
  ClipboardList,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  SlidersHorizontal,
  UserRoundCog,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const ADMIN_NAV = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/applications", label: "Applications", icon: ClipboardList },
  { to: "/users", label: "Users", icon: UserRoundCog, adminOnly: true },
  { to: "/squad", label: "Squad manager", icon: Users },
  { to: "/manage-programmes", label: "Programmes", icon: GraduationCap },
  { to: "/content", label: "Content studio", icon: FileText },
  { to: "/page-settings", label: "Contact & SEO", icon: SlidersHorizontal },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user)
      throw redirect({ to: "/auth", search: { redirect: location.pathname, mode: "sign-in" } });
    const { data: isStaff, error: roleError } = await supabase.rpc("is_staff", {
      _user_id: data.user.id,
    });
    if (roleError || !isStaff) throw redirect({ to: "/portal" });
    const { data: roles, error: rolesError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id);
    const canManageUsers =
      !rolesError &&
      (roles ?? []).some((entry) => entry.role === "admin" || entry.role === "owner");
    return { user: data.user, canManageUsers };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { user, canManageUsers } = Route.useRouteContext();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const nav = ADMIN_NAV.filter(({ adminOnly }) => !adminOnly || canManageUsers);

  useEffect(() => {
    setSidebarCollapsed(window.localStorage.getItem("buruj-admin-sidebar") === "collapsed");
  }, []);

  useEffect(() => {
    window.localStorage.setItem("buruj-admin-sidebar", sidebarCollapsed ? "collapsed" : "expanded");
  }, [sidebarCollapsed]);

  async function signOut() {
    await supabase.auth.signOut();
    await navigate({ to: "/auth", search: { redirect: "/dashboard", mode: "sign-in" } });
  }

  function isActive(to: string) {
    return pathname === to || (to !== "/dashboard" && pathname.startsWith(`${to}/`));
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50 text-slate-900">
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-slate-200 bg-white transition-[width] duration-200 lg:flex ${sidebarCollapsed ? "w-20" : "w-64"}`}
      >
        <div
          className={`flex h-20 items-center border-b border-slate-100 ${sidebarCollapsed ? "justify-center px-3" : "justify-between px-6"}`}
        >
          <Link to="/dashboard" className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-navy text-sm font-black text-gold">
              B
            </span>
            <span className={sidebarCollapsed ? "sr-only" : undefined}>
              <span className="block text-sm font-bold tracking-tight text-slate-950">
                Buruj Academy
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
                Staff workspace
              </span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-950"
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>
        <nav
          className={`flex-1 space-y-1 py-5 ${sidebarCollapsed ? "px-3" : "px-3"}`}
          aria-label="Admin navigation"
        >
          <p
            className={`pb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 ${sidebarCollapsed ? "sr-only" : "px-3"}`}
          >
            Workspace
          </p>
          {nav.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              title={sidebarCollapsed ? label : undefined}
              className={`flex items-center rounded-xl py-2.5 text-sm font-medium transition ${sidebarCollapsed ? "justify-center px-0" : "gap-3 px-3"} ${isActive(to) ? "bg-navy text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"}`}
            >
              <Icon className={`h-4 w-4 ${isActive(to) ? "text-gold" : "text-slate-400"}`} />
              <span className={sidebarCollapsed ? "sr-only" : undefined}>{label}</span>
            </Link>
          ))}
        </nav>
        <div className={`border-t border-slate-100 ${sidebarCollapsed ? "p-3" : "p-4"}`}>
          <p className={sidebarCollapsed ? "sr-only" : "truncate text-xs text-slate-500"}>
            {user.email}
          </p>
          <button
            type="button"
            onClick={signOut}
            className={`mt-3 inline-flex items-center text-sm font-semibold text-slate-600 hover:text-slate-950 ${sidebarCollapsed ? "w-full justify-center" : "gap-2"}`}
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
            <span className={sidebarCollapsed ? "sr-only" : undefined}>Sign out</span>
          </button>
        </div>
      </aside>

      <div
        className={`transition-[padding] duration-200 ${sidebarCollapsed ? "lg:pl-20" : "lg:pl-64"}`}
      >
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur lg:hidden">
          <div className="flex h-16 items-center justify-between px-4">
            <Link to="/dashboard" className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-navy text-sm font-black text-gold">
                B
              </span>
              <span className="text-sm font-bold">Buruj Admin</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((open) => !open)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
          {mobileOpen ? (
            <nav
              className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-slate-100 px-3 py-3"
              aria-label="Mobile admin navigation"
            >
              {nav.map(({ to, label, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${isActive(to) ? "bg-navy text-white" : "text-slate-600"}`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              ))}
              <button
                type="button"
                onClick={signOut}
                className="mt-2 flex w-full items-center gap-3 border-t border-slate-100 px-3 py-3 text-sm font-semibold text-slate-600"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </nav>
          ) : null}
        </header>
        <div className="hidden h-16 items-center justify-between border-b border-slate-200 bg-white px-8 lg:flex">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-950"
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
            <p className="text-sm font-medium text-slate-500">
              {ADMIN_NAV.find((item) => isActive(item.to))?.label ?? "Staff workspace"}
            </p>
          </div>
          <p className="text-xs text-slate-500">
            Signed in as <span className="font-semibold text-slate-700">{user.email}</span>
          </p>
        </div>
        <Outlet />
      </div>
    </div>
  );
}
