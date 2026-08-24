import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api/client";
import { Lease } from "../types";
import { useLanguage } from "../context/LanguageContext";
import Badge from "../components/Badge";
import DocumentList from "../components/DocumentList";
import { formatCurrency, formatDate } from "../utils/format";

export default function LeaseDetail() {
  const { id } = useParams();
  const { t, lang } = useLanguage();
  const [lease, setLease] = useState<Lease | null>(null);

  async function load() {
    const res = await api.get<Lease>(`/leases/${id}`);
    setLease(res.data);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function markPaid(paymentId: string) {
    await api.patch(`/leases/${id}/payments/${paymentId}`, { status: "PAID", method: "BANK_TRANSFER" });
    load();
  }

  if (!lease) return <p className="text-slate-400">{t("common.loading")}</p>;

  return (
    <div className="space-y-6">
      <Link to="/leases" className="text-sm text-brand-600 hover:underline">
        ← {t("leases.backToLeases")}
      </Link>

      <div className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-slate-800">{lease.code || t("leases.leaseDetails")}</h1>
            <p className="text-sm text-slate-400">
              {lease.property?.title} — {lease.property?.address}
            </p>
            <p className="text-sm text-slate-500">{lease.tenant?.name}</p>
            <div className="mt-2 flex gap-2">
              <Badge value={lease.status} />
              <Badge value={lease.frequency} />
            </div>
          </div>
          <div className="text-right">
            <p className="text-2xl font-semibold text-brand-700">{formatCurrency(lease.rentAmount, lang)}</p>
            <p className="text-xs text-slate-400">
              {formatDate(lease.startDate, lang)} – {formatDate(lease.endDate, lang)}
            </p>
            {lease.depositAmount != null && (
              <p className="text-xs text-slate-400">
                {t("leases.depositAmount")}: {formatCurrency(lease.depositAmount, lang)}
              </p>
            )}
          </div>
        </div>
        {lease.terms && <p className="mt-4 text-sm text-slate-600">{lease.terms}</p>}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100 lg:col-span-2">
          <h2 className="mb-4 text-sm font-semibold text-slate-700">{t("leases.paymentSchedule")}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-slate-400">
                <tr>
                  <th className="py-2 pr-4">{t("leases.period")}</th>
                  <th className="py-2 pr-4">{t("leases.due")}</th>
                  <th className="py-2 pr-4">{t("leases.amount")}</th>
                  <th className="py-2 pr-4">{t("leases.status")}</th>
                  <th className="py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lease.payments?.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-4 text-slate-600">{p.periodLabel}</td>
                    <td className="py-2 pr-4 text-slate-600">{formatDate(p.dueDate, lang)}</td>
                    <td className="py-2 pr-4 font-medium text-slate-700">{formatCurrency(p.amount, lang)}</td>
                    <td className="py-2 pr-4">
                      <Badge value={p.status} />
                    </td>
                    <td className="py-2 text-right">
                      {p.status !== "PAID" && (
                        <button
                          onClick={() => markPaid(p.id)}
                          className="text-xs font-medium text-brand-600 hover:underline"
                        >
                          {t("common.markPaid")}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {(!lease.payments || lease.payments.length === 0) && (
                  <tr>
                    <td colSpan={5} className="py-4 text-center text-slate-400">
                      {t("leases.noPayments")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <DocumentList leaseId={lease.id} documents={lease.documents ?? []} onChange={load} />
      </div>
    </div>
  );
}
