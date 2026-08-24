import { DragEvent, FormEvent, useEffect, useState } from "react";
import { api } from "../api/client";
import { Client, Deal, DealStage, Property } from "../types";
import Modal from "../components/Modal";
import { formatCurrency } from "../utils/format";

const STAGES: { key: DealStage; label: string }[] = [
  { key: "NEW", label: "New" },
  { key: "CONTACTED", label: "Contacted" },
  { key: "NEGOTIATION", label: "Negotiation" },
  { key: "UNDER_CONTRACT", label: "Under Contract" },
  { key: "CLOSED_WON", label: "Closed Won" },
  { key: "CLOSED_LOST", label: "Closed Lost" },
];

const EMPTY_FORM = { title: "", value: "", commission: "", clientId: "", propertyId: "" };

export default function Deals() {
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
      api.get<Property[]>("/properties"),
    ]);
    setDeals(dealsRes.data);
    setClients(clientsRes.data);
    setProperties(propertiesRes.data);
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
          <h1 className="text-2xl font-semibold text-slate-800">Deals Pipeline</h1>
          <p className="text-sm text-slate-400">Drag cards between stages to update progress</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          + New Deal
        </button>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4">
        {STAGES.map((stage) => {
          const stageDeals = deals.filter((d) => d.stage === stage.key);
          const stageValue = stageDeals.reduce((sum, d) => sum + d.value, 0);
          return (
            <div
              key={stage.key}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverStage(stage.key);
              }}
              onDragLeave={() => setDragOverStage(null)}
              onDrop={(e) => handleDrop(e, stage.key)}
              className={`flex w-72 shrink-0 flex-col rounded-xl border-2 border-dashed p-3 transition-colors ${
                dragOverStage === stage.key ? "border-brand-400 bg-brand-50" : "border-transparent bg-slate-100"
              }`}
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <h3 className="text-sm font-semibold text-slate-700">{stage.label}</h3>
                <span className="text-xs text-slate-400">{stageDeals.length}</span>
              </div>
              <p className="mb-3 px-1 text-xs text-slate-400">{formatCurrency(stageValue)}</p>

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
                    <p className="mt-2 text-sm font-semibold text-brand-700">{formatCurrency(deal.value)}</p>
                  </div>
                ))}
                {stageDeals.length === 0 && (
                  <p className="px-1 text-xs text-slate-300">Drop deals here</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {showModal && (
        <Modal title="New Deal" onClose={() => setShowModal(false)}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">Title</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">Client</label>
              <select
                required
                value={form.clientId}
                onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">Select a client…</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">Property (optional)</label>
              <select
                value={form.propertyId}
                onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">No property linked</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} — {p.address}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">Deal Value</label>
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
                <label className="mb-1 block text-sm font-medium text-slate-600">Commission</label>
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
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {saving ? "Saving…" : "Create Deal"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
