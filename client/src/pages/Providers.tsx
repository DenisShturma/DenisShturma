import { FormEvent, useEffect, useState } from "react";
import { api } from "../api/client";
import { TariffPreview, UtilityProvider } from "../types";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import Modal from "../components/Modal";
import Badge from "../components/Badge";
import { formatCurrency } from "../utils/format";

const UTILITY_TYPES = ["ELECTRICITY", "WATER", "GAS", "HEATING", "INTERNET", "TRASH", "OTHER"];
const CALC_TYPES = ["PER_UNIT", "FIXED", "PERCENT"];

const EMPTY_PROVIDER = {
  name: "",
  type: "ELECTRICITY",
  accountNumber: "",
  contactPhone: "",
  contactEmail: "",
  website: "",
  unitLabel: "kWh",
  notes: "",
};

const EMPTY_COMPONENT = { name: "", nameRu: "", calcType: "PER_UNIT", rate: "" };

export default function Providers() {
  const { t, tEnum, lang } = useLanguage();
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  const [providers, setProviders] = useState<UtilityProvider[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<UtilityProvider | null>(null);
  const [form, setForm] = useState(EMPTY_PROVIDER);
  const [componentForm, setComponentForm] = useState(EMPTY_COMPONENT);
  const [saving, setSaving] = useState(false);
  const [previewUnits, setPreviewUnits] = useState("100");
  const [preview, setPreview] = useState<TariffPreview | null>(null);

  async function load() {
    const res = await api.get<UtilityProvider[]>("/providers");
    setProviders(res.data);
    if (!selectedId && res.data.length > 0) setSelectedId(res.data[0].id);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selected = providers.find((p) => p.id === selectedId) ?? null;

  // Recompute the live estimate whenever the tariff or test consumption moves.
  useEffect(() => {
    if (!selected) {
      setPreview(null);
      return;
    }
    api
      .get<TariffPreview>(`/providers/${selected.id}/preview`, { params: { consumption: Number(previewUnits) || 0 } })
      .then((res) => setPreview(res.data))
      .catch(() => setPreview(null));
  }, [selected, previewUnits]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_PROVIDER);
    setShowModal(true);
  }

  function openEdit(provider: UtilityProvider) {
    setEditing(provider);
    setForm({
      name: provider.name,
      type: provider.type,
      accountNumber: provider.accountNumber || "",
      contactPhone: provider.contactPhone || "",
      contactEmail: provider.contactEmail || "",
      website: provider.website || "",
      unitLabel: provider.unitLabel,
      notes: provider.notes || "",
    });
    setShowModal(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/providers/${editing.id}`, form);
      } else {
        const res = await api.post<UtilityProvider>("/providers", form);
        setSelectedId(res.data.id);
      }
      setShowModal(false);
      load();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProvider(id: string) {
    if (!confirm(t("providers.deleteConfirm"))) return;
    await api.delete(`/providers/${id}`);
    setSelectedId(null);
    load();
  }

  async function handleAddComponent(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      await api.post(`/providers/${selected.id}/components`, {
        name: componentForm.name,
        nameRu: componentForm.nameRu || null,
        calcType: componentForm.calcType,
        rate: Number(componentForm.rate),
      });
      setComponentForm(EMPTY_COMPONENT);
      load();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteComponent(componentId: string) {
    if (!selected) return;
    await api.delete(`/providers/${selected.id}/components/${componentId}`);
    load();
  }

  async function moveComponent(index: number, direction: -1 | 1) {
    if (!selected) return;
    const items = [...selected.components];
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    // Swap sort order so PERCENT components can be positioned relative to the
    // charges they should be calculated on.
    await Promise.all([
      api.put(`/providers/${selected.id}/components/${items[index].id}`, { sortOrder: target }),
      api.put(`/providers/${selected.id}/components/${items[target].id}`, { sortOrder: index }),
    ]);
    load();
  }

  function rateLabel(calcType: string, rate: number, unitLabel: string) {
    if (calcType === "PERCENT") return `${rate}%`;
    if (calcType === "PER_UNIT") return `${rate} / ${unitLabel}`;
    return formatCurrency(rate, lang);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">{t("providers.title")}</h1>
          <p className="text-sm text-slate-400">{t("providers.subtitle")}</p>
        </div>
        {isAdmin && (
          <button
            onClick={openCreate}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            + {t("providers.newProvider")}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Provider list */}
        <div className="space-y-2">
          {providers.map((provider) => (
            <button
              key={provider.id}
              onClick={() => setSelectedId(provider.id)}
              className={`w-full rounded-xl p-4 text-left shadow-sm ring-1 transition-colors ${
                provider.id === selectedId ? "bg-brand-50 ring-brand-200" : "bg-white ring-slate-100 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-800">{provider.name}</p>
                  <p className="text-xs text-slate-400">
                    {provider.components.length} × {t("providers.tariff").toLowerCase()} ·{" "}
                    {provider._count?.bills ?? 0} {t("providers.billsIssued")}
                  </p>
                </div>
                <Badge value={provider.type} />
              </div>
            </button>
          ))}
          {providers.length === 0 && <p className="text-sm text-slate-400">{t("providers.noProviders")}</p>}
        </div>

        {/* Tariff editor */}
        {selected && (
          <div className="space-y-6 lg:col-span-2">
            <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
              <div className="mb-4 flex items-start justify-between">
                <div>
                  <h2 className="font-semibold text-slate-800">{selected.name}</h2>
                  <p className="text-xs text-slate-400">
                    {selected.accountNumber && `${t("providers.accountNumber")}: ${selected.accountNumber} · `}
                    {t("providers.unitLabel")}: {selected.unitLabel}
                  </p>
                </div>
                {isAdmin && (
                  <div className="flex gap-3">
                    <button onClick={() => openEdit(selected)} className="text-xs font-medium text-slate-500 hover:underline">
                      {t("common.edit")}
                    </button>
                    <button
                      onClick={() => handleDeleteProvider(selected.id)}
                      className="text-xs font-medium text-rose-500 hover:underline"
                    >
                      {t("common.delete")}
                    </button>
                  </div>
                )}
              </div>

              <h3 className="text-sm font-semibold text-slate-700">{t("providers.tariff")}</h3>
              <p className="mb-3 text-xs text-slate-400">{t("providers.tariffHint")}</p>

              <div className="space-y-2">
                {selected.components.map((component, index) => (
                  <div
                    key={component.id}
                    className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-100 p-3"
                  >
                    <span className="w-5 text-xs font-medium text-slate-400">{index + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-700">
                        {lang === "ru" && component.nameRu ? component.nameRu : component.name}
                      </p>
                      <Badge value={component.calcType} />
                    </div>
                    <span className="text-sm font-medium text-slate-700">
                      {rateLabel(component.calcType, component.rate, selected.unitLabel)}
                    </span>
                    {isAdmin && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => moveComponent(index, -1)}
                          disabled={index === 0}
                          className="text-xs text-slate-400 hover:text-slate-600 disabled:opacity-30"
                          title={t("providers.moveUp")}
                        >
                          ↑
                        </button>
                        <button
                          onClick={() => moveComponent(index, 1)}
                          disabled={index === selected.components.length - 1}
                          className="text-xs text-slate-400 hover:text-slate-600 disabled:opacity-30"
                          title={t("providers.moveDown")}
                        >
                          ↓
                        </button>
                        <button
                          onClick={() => handleDeleteComponent(component.id)}
                          className="text-xs font-medium text-rose-500 hover:underline"
                        >
                          ✕
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                {selected.components.length === 0 && (
                  <p className="text-sm text-slate-400">{t("providers.noComponents")}</p>
                )}
              </div>

              {isAdmin && (
                <form onSubmit={handleAddComponent} className="mt-4 flex flex-wrap gap-2 rounded-lg bg-slate-50 p-3">
                  <input
                    required
                    placeholder={t("providers.componentName")}
                    value={componentForm.name}
                    onChange={(e) => setComponentForm({ ...componentForm, name: e.target.value })}
                    className="min-w-[140px] flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                  />
                  <input
                    placeholder={t("providers.componentNameRu")}
                    value={componentForm.nameRu}
                    onChange={(e) => setComponentForm({ ...componentForm, nameRu: e.target.value })}
                    className="min-w-[140px] flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                  />
                  <select
                    value={componentForm.calcType}
                    onChange={(e) => setComponentForm({ ...componentForm, calcType: e.target.value })}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                  >
                    {CALC_TYPES.map((c) => (
                      <option key={c} value={c}>
                        {tEnum(c)}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    type="number"
                    step="0.001"
                    placeholder={t("providers.rate")}
                    value={componentForm.rate}
                    onChange={(e) => setComponentForm({ ...componentForm, rate: e.target.value })}
                    className="w-28 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                  >
                    {t("providers.addComponent")}
                  </button>
                </form>
              )}
            </div>

            {/* Live formula preview */}
            <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-slate-700">{t("providers.preview")}</h3>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-400">{t("providers.previewHint")}</label>
                  <input
                    type="number"
                    min="0"
                    value={previewUnits}
                    onChange={(e) => setPreviewUnits(e.target.value)}
                    className="w-24 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                  />
                  <span className="text-xs text-slate-400">{selected.unitLabel}</span>
                </div>
              </div>

              {preview && preview.lines.length > 0 ? (
                <table className="w-full text-left text-sm">
                  <tbody className="divide-y divide-slate-100">
                    {preview.lines.map((line, i) => (
                      <tr key={i}>
                        <td className="py-2 text-slate-600">
                          {lang === "ru" && line.nameRu ? line.nameRu : line.name}
                          <span className="ml-2 text-xs text-slate-400">
                            {line.calcType === "PER_UNIT" && `${line.rate} × ${line.quantity} ${selected.unitLabel}`}
                            {line.calcType === "PERCENT" &&
                              `${line.rate}% ${t("bills.base")} ${formatCurrency(line.quantity ?? 0, lang)}`}
                            {line.calcType === "FIXED" && t("providers.fixed")}
                          </span>
                        </td>
                        <td className="py-2 text-right font-medium text-slate-700">
                          {formatCurrency(line.amount, lang)}
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t-2 border-slate-200">
                      <td className="py-2 font-semibold text-slate-800">{t("bills.calculatedTotal")}</td>
                      <td className="py-2 text-right text-lg font-semibold text-brand-700">
                        {formatCurrency(preview.total, lang)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              ) : (
                <p className="text-sm text-slate-400">{t("providers.noComponents")}</p>
              )}
            </div>
          </div>
        )}
      </div>

      {showModal && (
        <Modal
          title={editing ? t("providers.editProvider") : t("providers.newProvider")}
          onClose={() => setShowModal(false)}
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("providers.name")}</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("providers.type")}</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  {UTILITY_TYPES.map((tp) => (
                    <option key={tp} value={tp}>
                      {tEnum(tp)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("providers.unitLabel")}</label>
                <input
                  value={form.unitLabel}
                  onChange={(e) => setForm({ ...form, unitLabel: e.target.value })}
                  placeholder={t("providers.unitLabelHint")}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("providers.accountNumber")}</label>
                <input
                  value={form.accountNumber}
                  onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("providers.contactPhone")}</label>
                <input
                  value={form.contactPhone}
                  onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("providers.contactEmail")}</label>
              <input
                type="email"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("providers.notes")}</label>
              <textarea
                rows={2}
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
                {saving ? t("common.saving") : editing ? t("common.save") : t("common.create")}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
