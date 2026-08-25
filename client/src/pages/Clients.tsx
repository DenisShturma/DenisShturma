import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { Client } from "../types";
import { useLanguage } from "../context/LanguageContext";
import Modal from "../components/Modal";
import Badge from "../components/Badge";
import Avatar from "../components/Avatar";
import ExportButton from "../components/ExportButton";
import { formatCurrency } from "../utils/format";

const ENTITY_TYPES = ["TOV", "FOP_GROUP_2", "FOP_GROUP_3", "INDIVIDUAL"];

const EMPTY_FORM = {
  name: "",
  email: "",
  phone: "",
  type: "BUYER",
  status: "LEAD",
  budgetMin: "",
  budgetMax: "",
  source: "",
  notes: "",
  entityType: "INDIVIDUAL",
  taxId: "",
  vatPayer: false,
  vatNumber: "",
};

export default function Clients() {
  const { t, tEnum, lang } = useLanguage();
  const [clients, setClients] = useState<Client[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function load() {
    const params: Record<string, string> = {};
    if (search) params.search = search;
    if (statusFilter) params.status = statusFilter;
    if (typeFilter) params.type = typeFilter;
    const res = await api.get<Client[]>("/clients", { params });
    setClients(res.data);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, statusFilter, typeFilter]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post("/clients", {
        ...form,
        budgetMin: form.budgetMin ? Number(form.budgetMin) : null,
        budgetMax: form.budgetMax ? Number(form.budgetMax) : null,
        taxId: form.taxId || null,
        vatNumber: form.vatPayer ? form.vatNumber || null : null,
      });
      setShowModal(false);
      setForm(EMPTY_FORM);
      load();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm(t("clients.deleteConfirm"))) return;
    await api.delete(`/clients/${id}`);
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">{t("clients.title")}</h1>
          <p className="text-sm text-slate-400">{t("clients.subtitle")}</p>
        </div>
        <div className="flex gap-2">
          <ExportButton entity="clients" query={{ search, status: statusFilter, type: typeFilter }} />
          <button
            onClick={() => setShowModal(true)}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            + {t("clients.addClient")}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          placeholder={t("clients.searchPlaceholder")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-64 rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        >
          <option value="">{t("clients.allStatuses")}</option>
          {["LEAD", "ACTIVE", "CLOSED", "LOST"].map((s) => (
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
          <option value="">{t("clients.allTypes")}</option>
          {["BUYER", "SELLER", "RENTER", "LANDLORD"].map((ct) => (
            <option key={ct} value={ct}>
              {ct}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-400">
            <tr>
              <th className="px-5 py-3">{t("clients.client")}</th>
              <th className="px-5 py-3">{t("clients.type")}</th>
              <th className="px-5 py-3">{t("clients.status")}</th>
              <th className="px-5 py-3">{t("portfolio.unitsRented")}</th>
              <th className="px-5 py-3">{t("clients.budget")}</th>
              <th className="px-5 py-3">{t("clients.agent")}</th>
              <th className="px-5 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {clients.map((client) => (
              <tr key={client.id} className="hover:bg-slate-50">
                <td className="px-5 py-3">
                  <Link to={`/clients/${client.id}`} className="font-medium text-slate-800 hover:text-brand-600">
                    {client.name}
                  </Link>
                  <p className="text-xs text-slate-400">{client.email || client.phone || "—"}</p>
                </td>
                <td className="px-5 py-3">
                  <Badge value={client.type} />
                </td>
                <td className="px-5 py-3">
                  <Badge value={client.status} />
                </td>
                <td className="px-5 py-3">
                  {client.leases && client.leases.length > 0 ? (
                    <Link
                      to={`/clients/${client.id}/portfolio`}
                      className="text-sm font-medium text-brand-600 hover:underline"
                      title={client.leases.map((l) => l.property.referenceCode).join(", ")}
                    >
                      {client.leases.length}{" "}
                      {client.leases.length === 1 ? t("portfolio.unit") : t("portfolio.units_plural")}
                      <span className="ml-1 text-xs font-normal text-slate-400">
                        {formatCurrency(
                          client.leases.reduce((sum, l) => sum + l.rentAmount, 0),
                          lang
                        )}
                      </span>
                    </Link>
                  ) : (
                    <span className="text-sm text-slate-400">—</span>
                  )}
                </td>
                <td className="px-5 py-3 text-slate-600">
                  {client.budgetMin || client.budgetMax
                    ? `${formatCurrency(client.budgetMin, lang)} - ${formatCurrency(client.budgetMax, lang)}`
                    : "—"}
                </td>
                <td className="px-5 py-3">
                  {client.agent && <Avatar name={client.agent.name} color={client.agent.avatarColor} size={26} />}
                </td>
                <td className="px-5 py-3 text-right">
                  <button
                    onClick={() => handleDelete(client.id)}
                    className="text-xs font-medium text-rose-500 hover:underline"
                  >
                    {t("common.delete")}
                  </button>
                </td>
              </tr>
            ))}
            {clients.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-6 text-center text-slate-400">
                  {t("clients.noClients")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <Modal title={t("clients.newClient")} onClose={() => setShowModal(false)}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("clients.name")}</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("clients.email")}</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("clients.phone")}</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("clients.type")}</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  {["BUYER", "SELLER", "RENTER", "LANDLORD"].map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("clients.status")}</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  {["LEAD", "ACTIVE", "CLOSED", "LOST"].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("clients.budgetMin")}</label>
                <input
                  type="number"
                  min="0"
                  value={form.budgetMin}
                  onChange={(e) => setForm({ ...form, budgetMin: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("clients.budgetMax")}</label>
                <input
                  type="number"
                  min="0"
                  value={form.budgetMax}
                  onChange={(e) => setForm({ ...form, budgetMax: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("clients.entityType")}</label>
                <select
                  value={form.entityType}
                  onChange={(e) => setForm({ ...form, entityType: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  {ENTITY_TYPES.map((et) => (
                    <option key={et} value={et}>
                      {tEnum(et)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("clients.taxId")}</label>
                <input
                  value={form.taxId}
                  onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className={form.vatPayer ? "grid grid-cols-2 gap-4" : ""}>
              <label className="flex items-center gap-2 pt-2 text-sm text-slate-600">
                <input
                  type="checkbox"
                  checked={form.vatPayer}
                  onChange={(e) => setForm({ ...form, vatPayer: e.target.checked })}
                />
                {t("companies.vatPayer")}
              </label>
              {form.vatPayer && (
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-600">{t("companies.vatNumber")}</label>
                  <input
                    value={form.vatNumber}
                    onChange={(e) => setForm({ ...form, vatNumber: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              )}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("clients.source")}</label>
              <input
                placeholder="e.g. Website, Referral, OLX"
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("common.notes")}</label>
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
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
