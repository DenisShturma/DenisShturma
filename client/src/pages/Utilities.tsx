import { FormEvent, useEffect, useState } from "react";
import { api } from "../api/client";
import { Property, UtilityBill } from "../types";
import { useLanguage } from "../context/LanguageContext";
import Modal from "../components/Modal";
import Badge from "../components/Badge";
import { formatCurrency, formatDate } from "../utils/format";

const EMPTY_FORM = { propertyId: "", type: "ELECTRICITY", period: "", amount: "", dueDate: "" };
const UTILITY_TYPES = ["ELECTRICITY", "WATER", "GAS", "HEATING", "INTERNET", "TRASH", "OTHER"];

export default function Utilities() {
  const { t, lang } = useLanguage();
  const [bills, setBills] = useState<UtilityBill[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function load() {
    const params: Record<string, string> = {};
    if (statusFilter) params.status = statusFilter;
    if (typeFilter) params.type = typeFilter;
    const [billsRes, propertiesRes] = await Promise.all([
      api.get<UtilityBill[]>("/utility-bills", { params }),
      api.get<{ data: Property[] }>("/properties", { params: { pageSize: 100 } }),
    ]);
    setBills(billsRes.data);
    setProperties(propertiesRes.data.data);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, typeFilter]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post("/utility-bills", {
        propertyId: form.propertyId,
        type: form.type,
        period: form.period,
        amount: Number(form.amount),
        dueDate: new Date(form.dueDate).toISOString(),
      });
      setShowModal(false);
      setForm(EMPTY_FORM);
      load();
    } finally {
      setSaving(false);
    }
  }

  async function markPaid(id: string) {
    await api.patch(`/utility-bills/${id}/pay`);
    load();
  }

  async function handleDelete(id: string) {
    if (!confirm(t("utilities.deleteConfirm"))) return;
    await api.delete(`/utility-bills/${id}`);
    load();
  }

  const outstanding = bills.filter((b) => b.status !== "PAID");
  const outstandingTotal = outstanding.reduce((sum, b) => sum + b.amount, 0);
  const overdueCount = bills.filter((b) => b.status === "OVERDUE").length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">{t("utilities.title")}</h1>
          <p className="text-sm text-slate-400">{t("utilities.subtitle")}</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          + {t("utilities.newBill")}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
          <p className="text-sm text-slate-500">{t("utilities.outstandingTotal")}</p>
          <p className="text-xl font-semibold text-slate-800">{formatCurrency(outstandingTotal, lang)}</p>
        </div>
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
          <p className="text-sm text-slate-500">{t("utilities.overdueCount")}</p>
          <p className="text-xl font-semibold text-rose-600">{overdueCount}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        >
          <option value="">{t("utilities.allStatuses")}</option>
          {["UNPAID", "PAID", "OVERDUE"].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        >
          <option value="">{t("utilities.allTypes")}</option>
          {UTILITY_TYPES.map((tp) => (
            <option key={tp} value={tp}>
              {tp}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-5 py-3">{t("utilities.property")}</th>
                <th className="px-5 py-3">{t("utilities.type")}</th>
                <th className="px-5 py-3">{t("utilities.period")}</th>
                <th className="px-5 py-3">{t("utilities.amount")}</th>
                <th className="px-5 py-3">{t("utilities.dueDate")}</th>
                <th className="px-5 py-3">{t("utilities.status")}</th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bills.map((bill) => (
                <tr key={bill.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3 text-slate-700">
                    <p className="font-medium">{bill.property?.referenceCode}</p>
                    <p className="text-xs text-slate-400">{bill.property?.title}</p>
                  </td>
                  <td className="px-5 py-3">
                    <Badge value={bill.type} />
                  </td>
                  <td className="px-5 py-3 text-slate-600">{bill.period}</td>
                  <td className="px-5 py-3 text-slate-600">{formatCurrency(bill.amount, lang)}</td>
                  <td className="px-5 py-3 text-slate-600">{formatDate(bill.dueDate, lang)}</td>
                  <td className="px-5 py-3">
                    <Badge value={bill.status} />
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="flex justify-end gap-3">
                      {bill.status !== "PAID" && (
                        <button onClick={() => markPaid(bill.id)} className="text-xs font-medium text-brand-600 hover:underline">
                          {t("common.markPaid")}
                        </button>
                      )}
                      <button onClick={() => handleDelete(bill.id)} className="text-xs font-medium text-rose-500 hover:underline">
                        {t("common.delete")}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {bills.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-6 text-center text-slate-400">
                    {t("utilities.noBills")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <Modal title={t("utilities.newBill")} onClose={() => setShowModal(false)}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("utilities.property")}</label>
              <select
                required
                value={form.propertyId}
                onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">{t("utilities.selectProperty")}</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.referenceCode ? `${p.referenceCode} — ` : ""}
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("utilities.type")}</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  {UTILITY_TYPES.map((tp) => (
                    <option key={tp} value={tp}>
                      {tp}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("utilities.period")}</label>
                <input
                  required
                  placeholder="2026-08"
                  value={form.period}
                  onChange={(e) => setForm({ ...form, period: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("utilities.amount")}</label>
                <input
                  required
                  type="number"
                  min="0"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("utilities.dueDate")}</label>
                <input
                  required
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {saving ? t("common.saving") : t("common.create")}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
