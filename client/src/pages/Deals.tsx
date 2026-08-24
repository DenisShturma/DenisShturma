import { DragEvent, FormEvent, useEffect, useState } from "react";
import { api } from "../api/client";
import { Client, Deal, DealStage, Paginated, Property } from "../types";
import { useLanguage } from "../context/LanguageContext";
import Modal from "../components/Modal";
import ExportButton from "../components/ExportButton";
import { formatCurrency } from "../utils/format";

const STAGES: DealStage[] = ["NEW", "CONTACTED", "NEGOTIATION", "UNDER_CONTRACT", "CLOSED_WON", "CLOSED_LOST"];

const EMPTY_FORM = { title: "", value: "", commission: "", clientId: "", propertyId: "" };

export default function Deals() {
  const { t, tEnum, lang } = useLanguage();
  const [deals, setDeals] = useState<Deal[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [dragOverStage, setDragOverStage] = useState<DealStage | null>(null);

  async function load() {
    const [dealsRes, clientsRes, propertiesRes] = await Promise.all([
      api.get<Deal[]>("/deals"),
      api.get<Client[]>("/clients"),
      api.get<Paginated<Property>>("/properties", { params: { pageSize: 100 } }),
    ]);
    setDeals(dealsRes.data);
    setClients(clientsRes.data);
    setProperties(propertiesRes.data.data);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post("/deals", {
        title: form.title,
        value: Number(form.value),
        commission: form.commission ? Number(form.commission) : null,
        clientId: form.clientId,
        propertyId: form.propertyId || null,
      });
      setShowModal(false);
      setForm(EMPTY_FORM);
      load();
    } finally {
      setSaving(false);
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>, stage: DealStage) {
    e.preventDefault();
    setDragOverStage(null);
    const dealId = e.dataTransfer.getData("text/plain");
    setDeals((prev) => prev.map((d) => (d.id === dealId ? { ...d, stage } : d)));
    api.patch(`/deals/${dealId}/stage`, { stage }).catch(() => load());
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">{t("deals.title")}</h1>
          <p className="text-sm text-slate-400">{t("deals.subtitle")}</p>
        </div>
        <div className="flex gap-2">
          <ExportButton entity="deals" />
          <button
            onClick={() => setShowModal(true)}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            + {t("deals.newDeal")}
          </button>
        </div>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4">
        {STAGES.map((stage) => {
          const stageDeals = deals.filter((d) => d.stage === stage);
          const stageValue = stageDeals.reduce((sum, d) => sum + d.value, 0);
          return (
            <div
              key={stage}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverStage(stage);
              }}
              onDragLeave={() => setDragOverStage(null)}
              onDrop={(e) => handleDrop(e, stage)}
              className={`flex w-72 shrink-0 flex-col rounded-xl border-2 border-dashed p-3 transition-colors ${
                dragOverStage === stage ? "border-brand-400 bg-brand-50" : "border-transparent bg-slate-100"
              }`}
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <h3 className="text-sm font-semibold text-slate-700">{tEnum(stage)}</h3>
                <span className="text-xs text-slate-400">{stageDeals.length}</span>
              </div>
              <p className="mb-3 px-1 text-xs text-slate-400">{formatCurrency(stageValue, lang)}</p>

              <div className="space-y-3">
                {stageDeals.map((deal) => (
                  <div
                    key={deal.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData("text/plain", deal.id)}
                    className="cursor-grab rounded-lg bg-white p-3 shadow-sm ring-1 ring-slate-100 active:cursor-grabbing"
                  >
                    <p className="text-sm font-medium text-slate-800">{deal.title}</p>
                    <p className="text-xs text-slate-400">{deal.client?.name}</p>
                    {deal.property && <p className="truncate text-xs text-slate-400">{deal.property.address}</p>}
                    <p className="mt-2 text-sm font-semibold text-brand-700">{formatCurrency(deal.value, lang)}</p>
                  </div>
                ))}
                {stageDeals.length === 0 && <p className="px-1 text-xs text-slate-300">{t("deals.dropHere")}</p>}
              </div>
            </div>
          );
        })}
      </div>

      {showModal && (
        <Modal title={t("deals.newDeal")} onClose={() => setShowModal(false)}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("deals.dealTitle")}</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("deals.client")}</label>
              <select
                required
                value={form.clientId}
                onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">{t("deals.selectClient")}</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("deals.property")}</label>
              <select
                value={form.propertyId}
                onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">{t("deals.noPropertyLinked")}</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} — {p.address}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("deals.dealValue")}</label>
                <input
                  required
                  type="number"
                  min="0"
                  value={form.value}
                  onChange={(e) => setForm({ ...form, value: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("deals.commission")}</label>
                <input
                  type="number"
                  min="0"
                  value={form.commission}
                  onChange={(e) => setForm({ ...form, commission: e.target.value })}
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
