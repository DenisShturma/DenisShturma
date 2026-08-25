import { Fragment, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api/client";
import { Lease } from "../types";
import { useLanguage } from "../context/LanguageContext";
import Badge from "../components/Badge";
import DocumentList from "../components/DocumentList";
import PaymentPanel from "../components/PaymentPanel";
import { downloadDocx } from "../components/ExportButton";
import { formatDate } from "../utils/format";

type LeaseResponse = Lease & { confirmationsRequired: number };

export default function LeaseDetail() {
  const { id } = useParams();
  const { t, lang } = useLanguage();
  const [lease, setLease] = useState<LeaseResponse | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  async function load() {
    const res = await api.get<LeaseResponse>(`/leases/${id}`);
    setLease(res.data);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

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
            <Link to={`/clients/${lease.tenantId}/portfolio`} className="text-sm text-brand-600 hover:underline">
              {lease.tenant?.name} · {t("portfolio.viewPortfolio")}
            </Link>
            <div className="mt-2 flex gap-2">
              <Badge value={lease.status} />
              <Badge value={lease.frequency} />
            </div>
          </div>
          <div className="text-right">
            <p className="text-2xl font-semibold text-brand-700">
              {lease.rentAmount.toLocaleString()} {lease.currency}
            </p>
            <p className="text-xs text-slate-400">
              {formatDate(lease.startDate, lang)} – {formatDate(lease.endDate, lang)} ({lease.durationMonths} {t("common.months")})
            </p>
            {lease.depositAmount != null && (
              <p className="text-xs text-slate-400">
                {t("leases.depositAmount")}: {lease.depositAmount.toLocaleString()} {lease.currency}
              </p>
            )}
            <button
              onClick={() => downloadDocx(`/leases/${lease.id}/agreement.docx`, `lease-agreement-${lease.code ?? lease.id}.docx`)}
              className="mt-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              📄 {t("leases.downloadAgreement")}
            </button>
          </div>
        </div>
        {lease.notarizationRequired && (
          <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-700">⚠️ {t("leases.notarizationWarning")}</p>
        )}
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
                {lease.payments?.map((payment) => {
                  const isOpen = expanded === payment.id;
                  const confirmCount = payment.confirmations?.length ?? 0;
                  return (
                    <Fragment key={payment.id}>
                      <tr>
                        <td className="py-2 pr-4 text-slate-600">{payment.periodLabel}</td>
                        <td className="py-2 pr-4 text-slate-600">{formatDate(payment.dueDate, lang)}</td>
                        <td className="py-2 pr-4 font-medium text-slate-700">
                          {payment.amount.toLocaleString()} {lease.currency}
                        </td>
                        <td className="py-2 pr-4">
                          <div className="flex items-center gap-2">
                            <Badge value={payment.status} />
                            {payment.status !== "PAID" && confirmCount > 0 && (
                              <span className="text-xs text-slate-400">
                                {confirmCount}/{lease.confirmationsRequired}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2 text-right">
                          <div className="flex justify-end gap-3">
                            <button
                              onClick={() =>
                                downloadDocx(
                                  `/leases/${lease.id}/payments/${payment.id}/invoice.docx`,
                                  `invoice-${payment.periodLabel}.docx`
                                )
                              }
                              className="text-xs font-medium text-slate-500 hover:underline"
                            >
                              {t("leases.downloadInvoice")}
                            </button>
                            <button
                              onClick={() =>
                                downloadDocx(
                                  `/leases/${lease.id}/payments/${payment.id}/act.docx`,
                                  `act-${payment.periodLabel}.docx`
                                )
                              }
                              className="text-xs font-medium text-slate-500 hover:underline"
                            >
                              {t("leases.downloadAct")}
                            </button>
                            <button
                              onClick={() => setExpanded(isOpen ? null : payment.id)}
                              className="text-xs font-medium text-brand-600 hover:underline"
                            >
                              {isOpen ? t("common.close") : t("payments.managePayment")}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr>
                          <td colSpan={5} className="pb-4">
                            <PaymentPanel
                              kind="rent"
                              leaseId={lease.id}
                              paymentId={payment.id}
                              status={payment.status}
                              proofs={payment.proofs ?? []}
                              confirmations={payment.confirmations ?? []}
                              confirmationsRequired={lease.confirmationsRequired}
                              onChange={load}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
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
