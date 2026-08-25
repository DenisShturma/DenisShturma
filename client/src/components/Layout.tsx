import { NavLink, Outlet } from "react-router-dom";
import clsx from "clsx";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import Avatar from "./Avatar";
import LanguageSwitcher from "./LanguageSwitcher";

export default function Layout() {
  const { user, logout } = useAuth();
  const { t } = useLanguage();

  const NAV_ITEMS = [
    { to: "/", label: t("nav.dashboard"), icon: "📊", end: true },
    { to: "/statistics", label: t("nav.statistics"), icon: "📈" },
    { to: "/properties", label: t("nav.properties"), icon: "🏠" },
    { to: "/buildings", label: t("nav.buildings"), icon: "🏢" },
    { to: "/map", label: t("nav.map"), icon: "🗺️" },
    { to: "/leases", label: t("nav.leases"), icon: "📄" },
    { to: "/utilities", label: t("nav.utilities"), icon: "💡" },
    { to: "/clients", label: t("nav.clients"), icon: "👥" },
    { to: "/deals", label: t("nav.deals"), icon: "🤝" },
    { to: "/tasks", label: t("nav.tasks"), icon: "✅" },
  ];

  const isAdmin = user?.role === "ADMIN";

  const ADMIN_NAV_ITEMS = [
    { to: "/providers", label: t("nav.providers"), icon: "🔌" },
    ...(isAdmin ? [{ to: "/companies", label: t("nav.companies"), icon: "🏛️" }] : []),
    ...(isAdmin ? [{ to: "/team", label: t("nav.team"), icon: "🛡️" }] : []),
    ...(isAdmin ? [{ to: "/templates", label: t("nav.templates"), icon: "📝" }] : []),
    { to: "/settings", label: t("nav.settings"), icon: "⚙️" },
  ];

  return (
    <div className="flex h-screen bg-slate-50">
      <aside className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white">
        <div className="flex items-center gap-2 px-5 py-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white font-bold">
            R
          </div>
          <span className="text-lg font-semibold text-slate-800">Realty CRM</span>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                clsx(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  isActive ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100"
                )
              }
            >
              <span>{item.icon}</span>
              {item.label}
            </NavLink>
          ))}

          <div className="!mt-4 border-t border-slate-100 pt-3">
            {ADMIN_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  clsx(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isActive ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100"
                  )
                }
              >
                <span>{item.icon}</span>
                {item.label}
              </NavLink>
            ))}
          </div>
        </nav>

        <div className="border-t border-slate-100 p-4">
          <div className="mb-3">
            <LanguageSwitcher />
          </div>

          {user && (
            <>
              <div className="flex items-center gap-3">
                <Avatar name={user.name} color={user.avatarColor} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800">{user.name}</p>
                  <p className="truncate text-xs text-slate-400">{user.role}</p>
                </div>
              </div>
              <button
                onClick={logout}
                className="mt-3 w-full rounded-lg border border-slate-200 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
              >
                {t("auth.signOut")}
              </button>
            </>
          )}
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-7xl px-6 py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
