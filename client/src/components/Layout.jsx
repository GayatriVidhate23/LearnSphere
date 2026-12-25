import { useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  BookOpen,
  ClipboardCheck,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  User,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { formatRoleLabel, getInitials } from "../utils/formatters";
import Badge from "./Badge";

const getNavItemsForRole = (role) => {
  if (role === "admin") {
    return [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/admin/users", label: "Manage Users", icon: Users },
      { to: "/courses", label: "All Courses", icon: BookOpen },
      { to: "/assignments", label: "Assignments", icon: FileText },
      { to: "/submissions", label: "Submissions", icon: ClipboardCheck },
      { to: "/profile", label: "Profile", icon: User },
    ];
  }

  if (role === "instructor") {
    return [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/courses", label: "My Courses", icon: BookOpen },
      { to: "/assignments", label: "Assignments", icon: FileText },
      { to: "/submissions", label: "Evaluations", icon: ClipboardCheck },
      { to: "/profile", label: "Profile", icon: User },
    ];
  }

  return [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/courses", label: "Courses", icon: BookOpen },
    { to: "/assignments", label: "Assignments", icon: FileText },
    { to: "/submissions", label: "My Submissions", icon: ClipboardCheck },
    { to: "/profile", label: "Profile", icon: User },
  ];
};

const getPageTitle = (pathname, navItems) => {
  if (pathname.includes("/lessons/")) return "Lesson Player";
  if (pathname.startsWith("/courses/")) return "Course Details";
  const matched = navItems.find((item) => pathname.startsWith(item.to));
  return matched ? matched.label : "Dashboard";
};

const Layout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const navItems = getNavItemsForRole(user?.role);
  const pageTitle = getPageTitle(location.pathname, navItems);

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-dvh w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <Link
            to="/dashboard"
            className="flex items-center gap-2.5"
            onClick={() => setSidebarOpen(false)}
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-bold tracking-tight text-slate-900 leading-tight">
                LearnSphere
              </span>
              <span className="block text-[11px] font-medium text-indigo-600">
                Learn. Track. Achieve.
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav
          className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
          aria-label="Main navigation"
        >
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`
              }
            >
              <Icon className="h-4.5 w-4.5 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-3 space-y-2">
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Shield className="h-3.5 w-3.5 text-indigo-600" />
              Role
            </span>
            <Badge
              value={user?.role}
              label={formatRoleLabel(user?.role)}
            />
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-4.5 w-4.5 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-lg font-semibold text-slate-900 sm:text-xl">
              {pageTitle}
            </h1>
          </div>

          <Link
            to="/profile"
            className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 transition hover:bg-slate-50"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
              {getInitials(user?.name)}
            </div>
            <div className="hidden text-left sm:block">
              <p className="text-sm font-medium leading-tight text-slate-800">
                {user?.name}
              </p>
              <p className="text-xs leading-tight text-slate-500">
                {formatRoleLabel(user?.role)} • {user?.email}
              </p>
            </div>
          </Link>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;
