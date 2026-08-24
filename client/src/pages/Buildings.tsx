import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { Building } from "../types";
import { useLanguage } from "../context/LanguageContext";
import Modal from "../components/Modal";
import MapPicker from "../components/MapPicker";
import { formatCurrency } from "../utils/format";

const EMPTY_FORM = {
  name: "",
  address: "",
  city: "",
  totalAreaSqm: "",
  yearBuilt: "",
  description: "",
  latitude: null as number | null,
  longitude: null as number | null,
};

export default function Buildings() {
  const { t, lang } = useLanguage();
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await api.get<Building[]>("/buildings");
    setBuildings(res.data);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post("/buildings", {
        name: form.name,
        address: form.address,
        city: form.city,
        totalAreaSqm: form.totalAreaSqm ? Number(form.totalAreaSqm) : null,
        yearBuilt: form.yearBuilt ? Number(form.yearBuilt) : null,
        description: form.description || null,
        latitude: form.latitude,
        longitude: form.longitude,
      });
      setShowModal(false);
      setForm(EMPTY_FORM);
      load();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">{t("buildings.title")}</h1>
          <p className="text-sm text-slate-400">{t("buildings.subtitle")}</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          + {t("buildings.newBuilding")}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {buildings.map((building) => {
          const occupancyRate = building.unitCount > 0 ? (building.occupiedCount / building.unitCount) * 100 : 0;
          return (
            <Link
              key={building.id}
              to={`/buildings/${building.id}`}
              className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100 hover:ring-brand-200"
            >
              <h3 className="font-semibold text-slate-800">{building.name}</h3>
              <p className="text-sm text-slate-400">
                {building.address}, {building.city}
              </p>

              <div className="mt-3 flex items-center justify-between text-sm">
                <span className="text-slate-500">
                  {building.occupiedCount}/{building.unitCount} {t("buildings.occupied")}
                </span>
                <span className="font-medium text-slate-700">{occupancyRate.toFixed(0)}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${occupancyRate}%` }}
                />
              </div>

              <div className="mt-3 flex items-center justify-between text-sm">
                <span className="text-slate-400">{t("buildings.monthlyRent")}</span>
                <span className="font-semibold text-brand-700">{formatCurrency(building.monthlyRent, lang)}</span>
              </div>
              {building.totalAreaSqm != null && (
                <p className="mt-1 text-xs text-slate-400">
                  {building.leasedAreaSqm} / {building.totalAreaSqm} m²
                </p>
              )}
            </Link>
          );
        })}
        {buildings.length === 0 && <p className="text-sm text-slate-400">{t("buildings.noBuildings")}</p>}
      </div>

      {showModal && (
        <Modal title={t("buildings.newBuilding")} onClose={() => setShowModal(false)} wide>
          <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("buildings.name")}</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("properties.addressField")}</label>
              <input
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("properties.city")}</label>
              <input
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("buildings.totalArea")}</label>
              <input
                type="number"
                min="0"
                value={form.totalAreaSqm}
                onChange={(e) => setForm({ ...form, totalAreaSqm: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("properties.description")}</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("properties.location")}</label>
              <MapPicker
                latitude={form.latitude}
                longitude={form.longitude}
                onChange={(lat, lng) => setForm({ ...form, latitude: lat, longitude: lng })}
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
