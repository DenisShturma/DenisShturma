import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { Client, Lease, Property } from "../types";
import { useLanguage } from "../context/LanguageContext";
import Modal from "../components/Modal";
import Badge from "../components/Badge";
import ExportButton from "../components/ExportButton";
import { formatCurrency, formatDate } from "../utils/format";

const EMPTY_FORM = {
  code: "",
  propertyId: "",
  tenantId: "",
  startDate: "",
  endDate: "",
  rentAmount: "",
  depositAmount: "",
  paymentDay: "1",
  frequency: "MONTHLY",
  terms: "",
};

export default function Leases() {
  const { t, lang } = useLanguage();
  const [leases, setLeases] = useState<Lease[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function load() {
    const params: Record<string, string> = {};
    if (statusFilter) params.status = statusFilter;
    const [leasesRes, propertiesRes, clientsRes] = await Promise.all([
      api.get<Lease[]>("/leases", { params }),
      api.get<{ data: Property[] }>("/properties", { params: { pageSize: 100 } }),
      api.get<Client[]>("/clients"),
    ]);
    setLeases(leasesRes.data);
    setProperties(propertiesRes.data.data);
    setClients(clientsRes.data);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post("/leases", {
        code: form.code || undefined,
        propertyId: form.propertyId,
        tenantId: form.tenantId,
        startDate: new Date(form.startDate).toISOString(),
        endDate: new Date(form.endDate).toISOString(),
        rentAmount: Number(form.rentAmount),
        depositAmount: form.depositAmount ? Number(form.depositAmount) : null,
        paymentDay: Number(form.paymentDay),
        frequency: form.frequency,
        terms: form.terms || undefined,
      });
      setShowModal(false);
      setForm(EMPTY_FORM);
      load();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm(t("leases.deleteConfirm"))) return;
    await api.delete(`/leases/${id}`);
    load();
  }

  const tenants = clients.filter((c) => c.type === "RENTER" || c.type === "LANDLORD");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">{t("leases.title")}</h1>
          <p className="text-sm text-slate-400">{t("leases.subtitle")}</p>
        </div>
        <div className="flex gap-2">
          <ExportButton entity="leases" query={{ status: statusFilter }} />
          <button
            onClick={() => setShowModal(true)}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            + {t("leases.newLease")}
          </button>
        </div>
      </div>

      <select
        value={statusFilter}
        onChange={(e) => setStatusFilter(e.target.value)}
        className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
      >
        <option value="">{t("leases.allStatuses")}</option>
        {["PENDING", "ACTIVE", "EXPIRED", "TERMINATED"].map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>

      <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-5 py-3">{t("leases.code")}</th>
                <th className="px-5 py-3">{t("leases.property")}</th>
                <th className="px-5 py-3">{t("leases.tenant")}</th>
                <th className="px-5 py-3">{t("leases.rentAmount")}</th>
                <th className="px-5 py-3">{t("leases.startDate")} – {t("leases.endDate")}</th>
                <th className="px-5 py-3">{t("leases.status")}</th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leases.map((lease) => (
                <tr key={lease.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3">
                    <Link to={`/leases/${lease.id}`} className="font-medium text-slate-800 hover:text-brand-600">
                      {lease.code || "—"}
                    </Link>
                  </td>
                  <td className="px-5 py-3 text-slate-600">{lease.property?.title}</td>
                  <td className="px-5 py-3 text-slate-600">{lease.tenant?.name}</td>
                  <td className="px-5 py-3 text-slate-600">{formatCurrency(lease.rentAmount, lang)}</td>
                  <td className="px-5 py-3 text-slate-600">
                    {formatDate(lease.startDate, lang)} – {formatDate(lease.endDate, lang)}
                  </td>
                  <td className="px-5 py-3">
                    <Badge value={lease.status} />
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      onClick={() => handleDelete(lease.id)}
                      className="text-xs font-medium text-rose-500 hover:underline"
                    >
                      {t("common.delete")}
                    </button>
                  </td>
                </tr>
              ))}
              {leases.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-6 text-center text-slate-400">
                    {t("leases.noLeases")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <Modal title={t("leases.newLease")} onClose={() => setShowModal(false)} wide>
          <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("leases.code")}</label>
              <input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("leases.frequency")}</label>
              <select
                value={form.frequency}
                onChange={(e) => setForm({ ...form, frequency: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                {["MONTHLY", "QUARTERLY", "YEARLY"].map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("leases.property")}</label>
              <select
                required
                value={form.propertyId}
                onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">{t("leases.selectProperty")}</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.referenceCode ? `${p.referenceCode} — ` : ""}
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("leases.tenant")}</label>
              <select
                required
                value={form.tenantId}
                onChange={(e) => setForm({ ...form, tenantId: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">{t("leases.selectTenant")}</option>
                {tenants.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("leases.startDate")}</label>
              <input
                required
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("leases.endDate")}</label>
              <input
                required
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("leases.rentAmount")}</label>
              <input
                required
                type="number"
                min="0"
                value={form.rentAmount}
                onChange={(e) => setForm({ ...form, rentAmount: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("leases.depositAmount")}</label>
              <input
                type="number"
                min="0"
                value={form.depositAmount}
                onChange={(e) => setForm({ ...form, depositAmount: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("leases.paymentDay")}</label>
              <input
                type="number"
                min="1"
                max="28"
                value={form.paymentDay}
                onChange={(e) => setForm({ ...form, paymentDay: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("leases.terms")}</label>
              <textarea
                rows={3}
                value={form.terms}
                onChange={(e) => setForm({ ...form, terms: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div className="col-span-2 flex justify-end gap-2 pt-2">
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
