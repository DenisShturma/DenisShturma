import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api/client";
import { ClientPortfolio as Portfolio } from "../types";
import { useLanguage } from "../context/LanguageContext";
import Badge from "../components/Badge";
import StatCard from "../components/StatCard";
import Avatar from "../components/Avatar";
import { formatCurrency, formatDate } from "../utils/format";

export default function ClientPortfolio() {
  const { id } = useParams();
  const { t, lang } = useLanguage();
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);

  useEffect(() => {
    api.get<Portfolio>(`/clients/${id}/portfolio`).then((res) => setPortfolio(res.data));
  }, [id]);

  if (!portfolio) return <p className="text-slate-400">{t("common.loading")}</p>;

  const { client, leases, utilityBills, totals } = portfolio;

  return (
    <div className="space-y-6">
      <Link to={`/clients/${id}`} className="text-sm text-brand-600 hover:underline">
        ← {t("portfolio.backToClient")}
      </Link>

      <div className="flex items-center gap-4 rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <Avatar name={client.name} size={48} />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold text-slate-800">{client.name}</h1>
          <p className="text-sm text-slate-400">
            {client.email || t("clients.noEmail")} · {client.phone || t("clients.noPhone")}
          </p>
          <div className="mt-2 flex gap-2">
            <Badge value={client.type} />
            <Badge value={client.status} />
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wide text-slate-400">{t("portfolio.title")}</p>
          <p className="text-2xl font-semibold text-brand-700">
            {totals.propertyCount} {totals.propertyCount === 1 ? t("portfolio.unit") : t("portfolio.units_plural")}
          </p>
          <p className="text-xs text-slate-400">
            {totals.activeLeaseCount} {t("portfolio.activeLeases")}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("portfolio.monthlyRent")} value={formatCurrency(totals.monthlyRent, lang)} icon="🏦" />
        <StatCard label={t("portfolio.totalPaid")} value={formatCurrency(totals.totalPaid, lang)} icon="✅" />
        <StatCard
          label={t("portfolio.outstanding")}
          value={formatCurrency(totals.outstanding, lang)}
          hint={`${totals.overdueCount} ${t("portfolio.overdue").toLowerCase()} · ${formatCurrency(totals.overdueAmount, lang)}`}
          icon="⚠️"
        />
        <StatCard label={t("portfolio.depositsHeld")} value={formatCurrency(totals.depositsHeld, lang)} icon="🔒" />
      </div>

      <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h2 className="mb-4 text-sm font-semibold text-slate-700">{t("portfolio.units")}</h2>
        <div className="space-y-3">
          {leases.length === 0 && <p className="text-sm text-slate-400">{t("portfolio.noUnits")}</p>}
          {leases.map((lease) => {
            const progress = lease.totalCount ? (lease.paidCount / lease.totalCount) * 100 : 0;
            return (
              <div key={lease.id} className="rounded-lg border border-slate-100 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-xs text-slate-400">{lease.property.referenceCode}</p>
                    <Link
                      to={`/properties/${lease.property.id}`}
                      className="font-medium text-slate-800 hover:text-brand-600"
                    >
                      {lease.property.title}
                    </Link>
                    <p className="text-xs text-slate-400">
                      {lease.property.address}, {lease.property.city}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Badge value={lease.status} />
                      <Badge value={lease.property.type} />
                      <Link to={`/leases/${lease.id}`} className="text-xs font-medium text-brand-600 hover:underline">
                        {lease.code || t("leases.leaseDetails")} →
                      </Link>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-semibold text-brand-700">{formatCurrency(lease.rentAmount, lang)}</p>
                    <p className="text-xs text-slate-400">
                      {formatDate(lease.startDate, lang)} – {formatDate(lease.endDate, lang)}
                    </p>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                    <span>
                      {t("portfolio.paymentProgress")}: {lease.paidCount}/{lease.totalCount}
                    </span>
                    <span>
                      {formatCurrency(lease.paidAmount, lang)}
                      {lease.outstandingAmount > 0 && (
                        <span className="text-amber-600">
                          {" "}
                          · {formatCurrency(lease.outstandingAmount, lang)} {t("portfolio.outstanding").toLowerCase()}
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${progress}%` }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-700">{t("portfolio.utilityBills")}</h2>
          <span className="text-sm text-slate-500">
            {t("portfolio.utilityOutstanding")}: {formatCurrency(totals.utilityOutstanding, lang)}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-400">
              <tr>
                <th className="py-2 pr-4">{t("utilities.property")}</th>
                <th className="py-2 pr-4">{t("utilities.type")}</th>
                <th className="py-2 pr-4">{t("utilities.period")}</th>
                <th className="py-2 pr-4">{t("utilities.amount")}</th>
                <th className="py-2">{t("utilities.status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {utilityBills.map((bill) => (
                <tr key={bill.id}>
                  <td className="py-2 pr-4 font-mono text-xs text-slate-500">{bill.property?.referenceCode}</td>
                  <td className="py-2 pr-4">
                    <Badge value={bill.type} />
                  </td>
                  <td className="py-2 pr-4 text-slate-600">{bill.period}</td>
                  <td className="py-2 pr-4 text-slate-600">{formatCurrency(bill.amount, lang)}</td>
                  <td className="py-2">
                    <Badge value={bill.status} />
                  </td>
                </tr>
              ))}
              {utilityBills.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-slate-400">
                    {t("utilities.noBills")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
