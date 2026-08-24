import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../api/client";
import { Statistics as Stats } from "../types";
import { useLanguage } from "../context/LanguageContext";
import StatCard from "../components/StatCard";
import { formatCurrency } from "../utils/format";

// Categorical palette — distinguishable in both light and dark, and
// consistent across every chart on this page.
const SERIES = ["#2563eb", "#059669", "#d97706", "#7c3aed", "#0891b2", "#db2777", "#65a30d"];

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
      <h2 className="mb-4 text-sm font-semibold text-slate-700">{title}</h2>
      {children}
    </div>
  );
}

export default function Statistics() {
  const { t, tEnum, lang } = useLanguage();
  const [months, setMonths] = useState(12);
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    api.get<Stats>("/stats", { params: { months } }).then((res) => setStats(res.data));
  }, [months]);

  if (!stats) return <p className="text-slate-400">{t("common.loading")}</p>;

  const revenueData = stats.revenue.monthly.map((row) => ({
    month: row.month.slice(2), // "26-08"
    [t("statistics.billed")]: row.billed,
    [t("statistics.collected")]: row.collected,
  }));

  const agingData = [
    { name: t("statistics.agingCurrent"), value: stats.aging.current },
    { name: t("statistics.aging1to30"), value: stats.aging.days1to30 },
    { name: t("statistics.aging31to60"), value: stats.aging.days31to60 },
    { name: t("statistics.aging60plus"), value: stats.aging.days60plus },
  ].filter((row) => row.value > 0);

  const typeData = stats.portfolio.byType.map((row) => ({ name: tEnum(row.type), value: row.count }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">{t("statistics.title")}</h1>
          <p className="text-sm text-slate-400">{t("statistics.subtitle")}</p>
        </div>
        <select
          value={months}
          onChange={(e) => setMonths(Number(e.target.value))}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        >
          {[6, 12, 24].map((m) => (
            <option key={m} value={m}>
              {m} {t("statistics.months")}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={t("statistics.occupancyRate")}
          value={`${stats.occupancy.rate.toFixed(1)}%`}
          hint={`${stats.occupancy.occupied} ${t("statistics.occupied")} · ${stats.occupancy.vacant} ${t("statistics.vacant")}`}
          icon="🏠"
        />
        <StatCard
          label={t("statistics.collectionRate")}
          value={`${stats.revenue.collectionRate.toFixed(1)}%`}
          hint={`${formatCurrency(stats.revenue.totalCollected, lang)} / ${formatCurrency(stats.revenue.totalBilled, lang)}`}
          icon="💵"
        />
        <StatCard
          label={t("statistics.contractedRent")}
          value={formatCurrency(stats.revenue.contractedMonthlyRent, lang)}
          hint={`${t("statistics.averageRent")}: ${formatCurrency(stats.revenue.averageRent, lang)}`}
          icon="📄"
        />
        <StatCard
          label={t("statistics.multiUnitTenants")}
          value={String(stats.tenants.multiUnitTenants)}
          hint={t("statistics.multiUnitHint")}
          icon="👥"
        />
      </div>

      <Panel title={t("statistics.billedVsCollected")}>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={revenueData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="month" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} />
            <Tooltip formatter={(val: number) => formatCurrency(val, lang)} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey={t("statistics.billed")} fill={SERIES[0]} radius={[4, 4, 0, 0]} />
            <Bar dataKey={t("statistics.collected")} fill={SERIES[1]} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Panel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title={t("statistics.receivablesAging")}>
          {agingData.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={agingData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={false}>
                  {agingData.map((_, i) => (
                    <Cell key={i} fill={SERIES[i % SERIES.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val: number) => formatCurrency(val, lang)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-slate-400">{t("common.noResults")}</p>
          )}
        </Panel>

        <Panel title={t("statistics.portfolioMix")}>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={typeData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={false}>
                {typeData.map((_, i) => (
                  <Cell key={i} fill={SERIES[i % SERIES.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title={t("statistics.utilitySpend")}>
          <div className="space-y-3">
            {stats.utilityByType.map((row) => {
              const max = Math.max(...stats.utilityByType.map((r) => r.total), 1);
              return (
                <div key={row.type}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="text-slate-600">{tEnum(row.type)}</span>
                    <span className="text-slate-700">
                      {formatCurrency(row.total, lang)}
                      {row.unpaid > 0 && (
                        <span className="text-xs text-amber-600">
                          {" "}
                          · {formatCurrency(row.unpaid, lang)} {t("statistics.unpaidLabel")}
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-brand-500"
                      style={{ width: `${(row.total / max) * 100}%` }}
                    />
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {row.count} {t("statistics.bills")}
                  </p>
                </div>
              );
            })}
            {stats.utilityByType.length === 0 && <p className="text-sm text-slate-400">{t("common.noResults")}</p>}
          </div>
        </Panel>

        <Panel title={t("statistics.leadSources")}>
          <div className="space-y-3">
            {stats.tenants.bySource.map((row) => {
              const max = Math.max(...stats.tenants.bySource.map((r) => r.count), 1);
              return (
                <div key={row.source}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="text-slate-600">{row.source}</span>
                    <span className="text-slate-700">{row.count}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${(row.count / max) * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm">
            <div>
              <p className="text-xs text-slate-400">{t("statistics.expiringSoon")}</p>
              <p className="font-semibold text-slate-800">{stats.tenants.expiringIn30Days}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400">{t("dashboard.activeLeases")}</p>
              <p className="font-semibold text-slate-800">{stats.tenants.activeLeases}</p>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
