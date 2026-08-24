import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api/client";
import { DashboardSummary } from "../types";
import { useLanguage } from "../context/LanguageContext";
import StatCard from "../components/StatCard";
import Badge from "../components/Badge";
import Avatar from "../components/Avatar";
import ExchangeRateWidget from "../components/ExchangeRateWidget";
import { formatCurrency, formatDate } from "../utils/format";

export default function Dashboard() {
  const { t, tEnum, lang } = useLanguage();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);

  useEffect(() => {
    api.get<DashboardSummary>("/dashboard/summary").then((res) => setSummary(res.data));
  }, []);

  if (!summary) {
    return <p className="text-slate-400">{t("common.loading")}</p>;
  }

  const chartData = summary.dealsByStage.map((row) => ({
    stage: tEnum(row.stage),
    count: row._count._all,
    value: row._sum.value ?? 0,
  }));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-slate-800">{t("dashboard.title")}</h1>
        <p className="text-sm text-slate-400">{t("dashboard.subtitle")}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label={t("dashboard.dueThisWeek")}
          value={String(summary.actionQueue.dueThisWeekRentCount + summary.actionQueue.dueThisWeekUtilityCount)}
          hint={`${summary.actionQueue.dueThisWeekRentCount} ${t("dashboard.rentDue")} · ${summary.actionQueue.dueThisWeekUtilityCount} ${t("dashboard.utilityDue")}`}
          icon="📅"
        />
        <StatCard
          label={t("dashboard.awaitingYourConfirmation")}
          value={String(summary.actionQueue.myConfirmationsCount)}
          hint={t("payments.confirm")}
          icon="✍️"
        />
        <StatCard
          label={t("dashboard.buildingOccupancy")}
          value={`${summary.buildingsOccupancy.rate.toFixed(0)}%`}
          hint={`${summary.buildingsOccupancy.occupiedUnits}/${summary.buildingsOccupancy.totalUnits}`}
          icon="🏢"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("dashboard.monthlyRentRevenue")} value={formatCurrency(summary.monthlyRentRevenue, lang)} hint={`${summary.activeLeaseCount} ${t("dashboard.activeLeases").toLowerCase()}`} icon="🏦" />
        <StatCard label={t("dashboard.totalClients")} value={String(summary.totalClients)} icon="👥" />
        <StatCard label={t("dashboard.activeListings")} value={String(summary.activeListings)} icon="🏠" />
        <StatCard label={t("dashboard.openTasks")} value={String(summary.openTasks)} icon="✅" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label={t("dashboard.overduePayments")}
          value={String(summary.overduePaymentsCount)}
          hint={formatCurrency(summary.overduePaymentsTotal, lang)}
          icon="⚠️"
        />
        <StatCard
          label={t("dashboard.overdueUtilities")}
          value={String(summary.overdueUtilityCount)}
          hint={formatCurrency(summary.overdueUtilityTotal, lang)}
          icon="🔌"
        />
        <StatCard label={t("dashboard.pipelineValue")} value={formatCurrency(summary.pipelineValue, lang)} icon="💰" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label={t("dashboard.closedWonDeals")}
          value={String(summary.closedWonCount)}
          hint={formatCurrency(summary.closedWonValue, lang)}
          icon="🏆"
        />
        <StatCard label={t("dashboard.totalCommission")} value={formatCurrency(summary.totalCommission, lang)} icon="💵" />
        <StatCard
          label={t("dashboard.avgDealSize")}
          value={formatCurrency(summary.closedWonCount ? summary.closedWonValue / summary.closedWonCount : 0, lang)}
          icon="📈"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100 lg:col-span-2">
          <h2 className="mb-4 text-sm font-semibold text-slate-700">{t("dashboard.dealsByStage")}</h2>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="stage" tick={{ fontSize: 12 }} interval={0} angle={-15} textAnchor="end" height={60} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip
                formatter={(val: number, name: string) => (name === "value" ? formatCurrency(val, lang) : val)}
              />
              <Bar dataKey="count" name="Deals" fill="#2563eb" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
          <h2 className="mb-4 text-sm font-semibold text-slate-700">{t("dashboard.expiringLeases")}</h2>
          <div className="space-y-3">
            {summary.expiringLeases.length === 0 && <p className="text-sm text-slate-400">{t("dashboard.noExpiringLeases")}</p>}
            {summary.expiringLeases.map((lease) => (
              <div key={lease.id} className="flex items-start justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-700">{lease.property.title}</p>
                  <p className="truncate text-xs text-slate-400">{lease.tenant.name}</p>
                </div>
                <span className="shrink-0 text-xs text-slate-400">{formatDate(lease.endDate, lang)}</span>
              </div>
            ))}
          </div>
          <Link to="/leases" className="mt-4 block text-center text-sm font-medium text-brand-600 hover:underline">
            {t("nav.leases")} →
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100 lg:col-span-2">
          <h2 className="mb-4 text-sm font-semibold text-slate-700">{t("dashboard.actionQueue")}</h2>
          <div className="space-y-2">
            {summary.actionQueue.myConfirmations.length === 0 && (
              <p className="text-sm text-slate-400">{t("dashboard.noActionsNeeded")}</p>
            )}
            {summary.actionQueue.myConfirmations.map((item) => (
              <Link
                key={`${item.kind}-${item.id}`}
                to={item.kind === "rent" ? `/leases/${item.leaseId}` : "/utilities"}
                className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-700">{item.label}</p>
                  <p className="text-xs text-slate-400">{t(item.kind === "rent" ? "nav.leases" : "nav.utilities")}</p>
                </div>
                <span className="shrink-0 font-medium text-slate-700">{formatCurrency(item.amount, lang)}</span>
              </Link>
            ))}
          </div>
        </div>

        <ExchangeRateWidget />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
          <h2 className="mb-4 text-sm font-semibold text-slate-700">{t("dashboard.upcomingTasks")}</h2>
          <div className="space-y-3">
            {summary.upcomingTasks.length === 0 && <p className="text-sm text-slate-400">{t("dashboard.noUpcomingTasks")}</p>}
            {summary.upcomingTasks.map((task) => (
              <div key={task.id} className="flex items-start justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-700">{task.title}</p>
                  <p className="truncate text-xs text-slate-400">
                    {task.client?.name || task.deal?.title || t("dashboard.general")}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-slate-400">{formatDate(task.dueDate, lang)}</span>
              </div>
            ))}
          </div>
          <Link to="/tasks" className="mt-4 block text-center text-sm font-medium text-brand-600 hover:underline">
            {t("dashboard.viewAllTasks")}
          </Link>
        </div>

        <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
          <h2 className="mb-4 text-sm font-semibold text-slate-700">{t("dashboard.overduePayments")}</h2>
          <div className="space-y-3">
            {summary.overduePayments.length === 0 && <p className="text-sm text-slate-400">—</p>}
            {summary.overduePayments.map((p) => (
              <div key={p.id} className="flex items-start justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-700">{p.lease.property.title}</p>
                  <p className="truncate text-xs text-slate-400">{p.lease.tenant.name}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-medium text-rose-600">{formatCurrency(p.amount, lang)}</p>
                  <p className="text-xs text-slate-400">{formatDate(p.dueDate, lang)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h2 className="mb-4 text-sm font-semibold text-slate-700">{t("dashboard.recentActivity")}</h2>
        <div className="space-y-4">
          {summary.recentActivities.length === 0 && <p className="text-sm text-slate-400">{t("dashboard.noActivity")}</p>}
          {summary.recentActivities.map((activity) => (
            <div key={activity.id} className="flex items-start gap-3">
              <Avatar name={activity.agent?.name || "?"} color={activity.agent?.avatarColor} size={28} />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-slate-700">
                  <span className="font-medium">{activity.agent?.name}</span>{" "}
                  <Badge value={activity.type} /> {activity.client?.name && <>· {activity.client.name}</>}
                </p>
                <p className="truncate text-sm text-slate-500">{activity.content}</p>
                <p className="text-xs text-slate-400">{formatDate(activity.createdAt, lang)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
