import { FormEvent, useEffect, useState } from "react";
import { api } from "../api/client";
import { DocumentTemplate, DocumentTemplateType } from "../types";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import Modal from "../components/Modal";
import { formatDate } from "../utils/format";

const LEASE_PLACEHOLDERS = [
  "today", "companyName", "companyEmail", "companyPhone",
  "tenantName", "tenantEmail", "tenantPhone",
  "propertyTitle", "propertyAddress", "propertyCity", "unitNumber", "areaSqm",
  "leaseCode", "startDate", "endDate", "rentAmount", "depositAmount",
  "paymentDay", "frequency", "terms",
];

const INVOICE_PLACEHOLDERS = [
  "today", "companyName", "companyEmail", "companyPhone",
  "targetLabel", "providerName", "billType", "period", "dueDate",
  "previousReading", "currentReading", "consumption", "unitLabel", "amount", "status",
];

const PARTY_PLACEHOLDERS = [
  "companyLegalName", "companyEntityType", "companyTaxId", "companyVatNumber",
  "companyLegalAddress", "companyBankAccount", "companyBankName", "companyDirector",
  "tenantLegalName", "tenantEntityType", "tenantTaxId", "tenantVatNumber",
];

const RENT_INVOICE_PLACEHOLDERS = [
  "today", "invoiceNumber", ...PARTY_PLACEHOLDERS, "tenantName",
  "propertyTitle", "propertyAddress", "period", "dueDate", "amount", "currency",
  "exchangeRate", "exchangeRateDate", "uahAmount", "vatNote",
];

const ACT_PLACEHOLDERS = [
  "today", "actNumber", ...PARTY_PLACEHOLDERS, "tenantName",
  "propertyTitle", "propertyAddress", "period", "amount", "currency", "uahAmount", "vatNote",
];

const EMPTY_FORM = { type: "LEASE_AGREEMENT" as DocumentTemplateType, name: "", content: "", isDefault: false };

export default function Templates() {
  const { t, lang } = useLanguage();
  const { user: me } = useAuth();
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState<DocumentTemplateType | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editing, setEditing] = useState<DocumentTemplate | null>(null);
  const [editForm, setEditForm] = useState({ name: "", content: "", isDefault: false });
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await api.get<DocumentTemplate[]>("/templates");
    setTemplates(res.data);
  }

  useEffect(() => {
    load();
  }, []);

  function openCreate(type: DocumentTemplateType) {
    setForm({ ...EMPTY_FORM, type });
    setShowCreate(type);
    setError(null);
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post("/templates", form);
      setShowCreate(null);
      load();
    } catch (err: any) {
      setError(err.response?.data?.error ?? "Failed to create template");
    } finally {
      setSaving(false);
    }
  }

  function openEdit(template: DocumentTemplate) {
    setEditing(template);
    setEditForm({ name: template.name, content: template.content, isDefault: template.isDefault });
    setError(null);
  }

  async function handleEdit(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      await api.put(`/templates/${editing.id}`, editForm);
      setEditing(null);
      load();
    } catch (err: any) {
      setError(err.response?.data?.error ?? "Failed to update template");
    } finally {
      setSaving(false);
    }
  }

  async function setDefault(template: DocumentTemplate) {
    setError(null);
    try {
      await api.put(`/templates/${template.id}`, { isDefault: true });
      load();
    } catch (err: any) {
      setError(err.response?.data?.error ?? "Failed to update template");
    }
  }

  async function handleDelete(id: string) {
    if (!confirm(t("templates.deleteConfirm"))) return;
    setError(null);
    try {
      await api.delete(`/templates/${id}`);
      load();
    } catch (err: any) {
      setError(err.response?.data?.error ?? "Failed to delete template");
    }
  }

  if (me && me.role !== "ADMIN") {
    return <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-700">{t("common.adminOnly")}</p>;
  }

  const inputClass = "w-full rounded-lg border border-slate-200 px-3 py-2 text-sm";

  function Section({ type, placeholders }: { type: DocumentTemplateType; placeholders: string[] }) {
    const items = templates.filter((tpl) => tpl.type === type);
    return (
      <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-700">
            {
              {
                LEASE_AGREEMENT: t("templates.leaseAgreement"),
                UTILITY_INVOICE: t("templates.utilityInvoice"),
                RENT_INVOICE: t("templates.rentInvoice"),
                ACT_OF_ACCEPTANCE: t("templates.actOfAcceptance"),
              }[type]
            }
          </h2>
          <button onClick={() => openCreate(type)} className="text-xs font-medium text-brand-600 hover:underline">
            + {t("templates.newTemplate")}
          </button>
        </div>

        {items.length === 0 ? (
          <p className="text-sm text-slate-400">{t("templates.noTemplates")}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((tpl) => (
              <li key={tpl.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-medium text-slate-800">
                    {tpl.name}
                    {tpl.isDefault && (
                      <span className="ml-2 inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
                        {t("templates.default")}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-400">{formatDate(tpl.createdAt, lang)}</p>
                </div>
                <div className="flex gap-3">
                  {!tpl.isDefault && (
                    <button onClick={() => setDefault(tpl)} className="text-xs font-medium text-slate-500 hover:underline">
                      {t("templates.setDefault")}
                    </button>
                  )}
                  <button onClick={() => openEdit(tpl)} className="text-xs font-medium text-slate-500 hover:underline">
                    {t("common.edit")}
                  </button>
                  <button onClick={() => handleDelete(tpl.id)} className="text-xs font-medium text-rose-500 hover:underline">
                    {t("common.delete")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <p className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-400">
          {t("templates.placeholdersHelp")}{" "}
          {placeholders.map((p) => (
            <code key={p} className="mr-1 rounded bg-slate-100 px-1 py-0.5 text-slate-600">{`{{${p}}}`}</code>
          ))}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-800">{t("templates.title")}</h1>
        <p className="text-sm text-slate-400">{t("templates.subtitle")}</p>
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-600">{error}</p>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Section type="LEASE_AGREEMENT" placeholders={LEASE_PLACEHOLDERS} />
        <Section type="UTILITY_INVOICE" placeholders={INVOICE_PLACEHOLDERS} />
        <Section type="RENT_INVOICE" placeholders={RENT_INVOICE_PLACEHOLDERS} />
        <Section type="ACT_OF_ACCEPTANCE" placeholders={ACT_PLACEHOLDERS} />
      </div>

      {showCreate && (
        <Modal title={t("templates.newTemplate")} onClose={() => setShowCreate(null)} wide>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("templates.name")}</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("templates.content")}</label>
              <textarea
                required
                rows={14}
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                className={`${inputClass} font-mono text-xs`}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
              />
              {t("templates.setDefault")}
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreate(null)}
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

      {editing && (
        <Modal title={t("templates.editTemplate")} onClose={() => setEditing(null)} wide>
          <form onSubmit={handleEdit} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("templates.name")}</label>
              <input
                required
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("templates.content")}</label>
              <textarea
                required
                rows={14}
                value={editForm.content}
                onChange={(e) => setEditForm({ ...editForm, content: e.target.value })}
                className={`${inputClass} font-mono text-xs`}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={editForm.isDefault}
                onChange={(e) => setEditForm({ ...editForm, isDefault: e.target.checked })}
              />
              {t("templates.setDefault")}
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {saving ? t("common.saving") : t("common.save")}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
