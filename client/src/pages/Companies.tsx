import { FormEvent, useEffect, useState } from "react";
import { api } from "../api/client";
import { InternalCompany, LegalEntityType } from "../types";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import Modal from "../components/Modal";
import Badge from "../components/Badge";
import { formatDate } from "../utils/format";

const ENTITY_TYPES: LegalEntityType[] = ["TOV", "FOP_GROUP_2", "FOP_GROUP_3", "INDIVIDUAL"];

const EMPTY_FORM = {
  name: "",
  legalName: "",
  entityType: "TOV" as LegalEntityType,
  taxId: "",
  vatPayer: false,
  vatNumber: "",
  legalAddress: "",
  bankAccount: "",
  bankName: "",
  director: "",
  activeFrom: new Date().toISOString().slice(0, 10),
  activeTo: "",
};

export default function Companies() {
  const { t, tEnum, lang } = useLanguage();
  const { user: me } = useAuth();
  const [companies, setCompanies] = useState<InternalCompany[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editing, setEditing] = useState<InternalCompany | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await api.get<InternalCompany[]>("/companies");
    setCompanies(res.data);
  }

  useEffect(() => {
    load();
  }, []);

  function openCreate() {
    setForm(EMPTY_FORM);
    setShowCreate(true);
    setError(null);
  }

  function toPayload(f: typeof EMPTY_FORM) {
    return {
      name: f.name,
      legalName: f.legalName,
      entityType: f.entityType,
      taxId: f.taxId || null,
      vatPayer: f.vatPayer,
      vatNumber: f.vatPayer ? f.vatNumber || null : null,
      legalAddress: f.legalAddress || null,
      bankAccount: f.bankAccount || null,
      bankName: f.bankName || null,
      director: f.director || null,
      activeFrom: f.activeFrom ? new Date(f.activeFrom).toISOString() : undefined,
      activeTo: f.activeTo ? new Date(f.activeTo).toISOString() : null,
    };
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post("/companies", toPayload(form));
      setShowCreate(false);
      load();
    } catch (err: any) {
      setError(err.response?.data?.error ?? "Failed to create company");
    } finally {
      setSaving(false);
    }
  }

  function openEdit(company: InternalCompany) {
    setEditing(company);
    setForm({
      name: company.name,
      legalName: company.legalName,
      entityType: company.entityType,
      taxId: company.taxId ?? "",
      vatPayer: company.vatPayer,
      vatNumber: company.vatNumber ?? "",
      legalAddress: company.legalAddress ?? "",
      bankAccount: company.bankAccount ?? "",
      bankName: company.bankName ?? "",
      director: company.director ?? "",
      activeFrom: company.activeFrom.slice(0, 10),
      activeTo: company.activeTo ? company.activeTo.slice(0, 10) : "",
    });
    setError(null);
  }

  async function handleEdit(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      await api.put(`/companies/${editing.id}`, toPayload(form));
      setEditing(null);
      load();
    } catch (err: any) {
      setError(err.response?.data?.error ?? "Failed to update company");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(company: InternalCompany) {
    setError(null);
    try {
      await api.put(`/companies/${company.id}`, {
        active: !company.active,
        activeTo: company.active ? new Date().toISOString() : null,
      });
      load();
    } catch (err: any) {
      setError(err.response?.data?.error ?? "Failed to update company");
    }
  }

  async function handleDelete(id: string) {
    if (!confirm(t("companies.deleteConfirm"))) return;
    setError(null);
    try {
      await api.delete(`/companies/${id}`);
      load();
    } catch (err: any) {
      setError(err.response?.data?.error ?? t("companies.deleteBlocked"));
    }
  }

  if (me && me.role !== "ADMIN") {
    return <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-700">{t("common.adminOnly")}</p>;
  }

  const inputClass = "w-full rounded-lg border border-slate-200 px-3 py-2 text-sm";

  function CompanyForm({ onSubmit, onCancel, submitLabel }: { onSubmit: (e: FormEvent) => void; onCancel: () => void; submitLabel: string }) {
    return (
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-600">{t("companies.name")}</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-600">{t("companies.entityType")}</label>
            <select
              value={form.entityType}
              onChange={(e) => setForm({ ...form, entityType: e.target.value as LegalEntityType })}
              className={inputClass}
            >
              {ENTITY_TYPES.map((et) => (
                <option key={et} value={et}>
                  {tEnum(et)}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-600">{t("companies.legalName")}</label>
          <input required value={form.legalName} onChange={(e) => setForm({ ...form, legalName: e.target.value })} className={inputClass} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-600">{t("companies.taxId")}</label>
            <input value={form.taxId} onChange={(e) => setForm({ ...form, taxId: e.target.value })} className={inputClass} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-600">{t("companies.director")}</label>
            <input value={form.director} onChange={(e) => setForm({ ...form, director: e.target.value })} className={inputClass} />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={form.vatPayer} onChange={(e) => setForm({ ...form, vatPayer: e.target.checked })} />
          {t("companies.vatPayer")}
        </label>
        {form.vatPayer && (
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-600">{t("companies.vatNumber")}</label>
            <input value={form.vatNumber} onChange={(e) => setForm({ ...form, vatNumber: e.target.value })} className={inputClass} />
          </div>
        )}
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-600">{t("companies.legalAddress")}</label>
          <input value={form.legalAddress} onChange={(e) => setForm({ ...form, legalAddress: e.target.value })} className={inputClass} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-600">{t("companies.bankAccount")}</label>
            <input value={form.bankAccount} onChange={(e) => setForm({ ...form, bankAccount: e.target.value })} className={inputClass} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-600">{t("companies.bankName")}</label>
            <input value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} className={inputClass} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-600">{t("companies.activeFrom")}</label>
            <input type="date" required value={form.activeFrom} onChange={(e) => setForm({ ...form, activeFrom: e.target.value })} className={inputClass} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-600">{t("companies.activeTo")}</label>
            <input type="date" value={form.activeTo} onChange={(e) => setForm({ ...form, activeTo: e.target.value })} className={inputClass} />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onCancel} className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50">
            {t("common.cancel")}
          </button>
          <button type="submit" disabled={saving} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60">
            {saving ? t("common.saving") : submitLabel}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">{t("companies.title")}</h1>
          <p className="text-sm text-slate-400">{t("companies.subtitle")}</p>
        </div>
        <button onClick={openCreate} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
          + {t("companies.newCompany")}
        </button>
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-600">{error}</p>}

      <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-5 py-3">{t("companies.name")}</th>
                <th className="px-5 py-3">{t("companies.entityType")}</th>
                <th className="px-5 py-3">{t("companies.vat")}</th>
                <th className="px-5 py-3">{t("companies.period")}</th>
                <th className="px-5 py-3">{t("companies.owns")}</th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {companies.map((company) => (
                <tr key={company.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3">
                    <p className="font-medium text-slate-800">{company.name}</p>
                    <p className="text-xs text-slate-400">{company.legalName}</p>
                  </td>
                  <td className="px-5 py-3">
                    <Badge value={company.entityType} />
                  </td>
                  <td className="px-5 py-3 text-slate-500">
                    {company.vatPayer ? (
                      <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                        {t("companies.vatPayer")}
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500">
                        {t("companies.notVatPayer")}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-slate-500">
                    {formatDate(company.activeFrom, lang)} – {company.activeTo ? formatDate(company.activeTo, lang) : t("companies.ongoing")}
                    {!company.active && <span className="ml-1.5 text-xs text-slate-400">({t("companies.inactive")})</span>}
                  </td>
                  <td className="px-5 py-3 text-slate-500">
                    {(company._count?.properties ?? 0) + (company._count?.leases ?? 0) + (company._count?.documents ?? 0) || "—"}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="flex justify-end gap-3">
                      <button onClick={() => openEdit(company)} className="text-xs font-medium text-slate-500 hover:underline">
                        {t("common.edit")}
                      </button>
                      <button onClick={() => toggleActive(company)} className="text-xs font-medium text-amber-600 hover:underline">
                        {company.active ? t("companies.deactivate") : t("companies.activate")}
                      </button>
                      <button onClick={() => handleDelete(company.id)} className="text-xs font-medium text-rose-500 hover:underline">
                        {t("common.delete")}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {companies.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-center text-slate-400">
                    {t("companies.noCompanies")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showCreate && (
        <Modal title={t("companies.newCompany")} onClose={() => setShowCreate(false)} wide>
          <CompanyForm onSubmit={handleCreate} onCancel={() => setShowCreate(false)} submitLabel={t("common.create")} />
        </Modal>
      )}

      {editing && (
        <Modal title={t("companies.editCompany")} onClose={() => setEditing(null)} wide>
          <CompanyForm onSubmit={handleEdit} onCancel={() => setEditing(null)} submitLabel={t("common.save")} />
        </Modal>
      )}
    </div>
  );
}
