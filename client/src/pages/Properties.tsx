import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { api } from "../api/client";
import { Building, InternalCompany, Paginated, Property } from "../types";
import { useLanguage } from "../context/LanguageContext";
import Modal from "../components/Modal";
import Badge from "../components/Badge";
import MapPicker from "../components/MapPicker";
import ExportButton from "../components/ExportButton";
import { formatCurrency } from "../utils/format";

const PROPERTY_TYPES = ["OFFICE", "SHOP", "RESTAURANT", "CAFE", "WAREHOUSE", "SALON", "MEDICAL", "GYM", "KIOSK", "OTHER"];

const EMPTY_FORM = {
  referenceCode: "",
  title: "",
  address: "",
  city: "",
  state: "",
  zipCode: "",
  price: "",
  type: "SHOP",
  listingType: "RENT",
  status: "AVAILABLE",
  areaSqm: "",
  description: "",
  latitude: null as number | null,
  longitude: null as number | null,
  buildingId: "",
  unitNumber: "",
  companyId: "",
};

const PAGE_SIZE = 12;

export default function Properties() {
  const { t, lang } = useLanguage();
  const [result, setResult] = useState<Paginated<Property> | null>(null);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [companies, setCompanies] = useState<InternalCompany[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [page, setPage] = useState(1);
  const [view, setView] = useState<"table" | "grid">("table");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Property | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function load() {
    const params: Record<string, string | number> = { page, pageSize: PAGE_SIZE };
    if (search) params.search = search;
    if (statusFilter) params.status = statusFilter;
    if (typeFilter) params.type = typeFilter;
    const res = await api.get<Paginated<Property>>("/properties", { params });
    setResult(res.data);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, statusFilter, typeFilter, page]);

  useEffect(() => {
    api.get<Building[]>("/buildings").then((res) => setBuildings(res.data));
    api.get<InternalCompany[]>("/companies").then((res) => setCompanies(res.data));
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, typeFilter]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  }

  function openEdit(property: Property) {
    setEditing(property);
    setForm({
      referenceCode: property.referenceCode || "",
      title: property.title,
      address: property.address,
      city: property.city,
      state: property.state || "",
      zipCode: property.zipCode || "",
      price: String(property.price),
      type: property.type,
      listingType: property.listingType,
      status: property.status,
      areaSqm: property.areaSqm?.toString() || "",
      description: property.description || "",
      latitude: property.latitude ?? null,
      longitude: property.longitude ?? null,
      buildingId: property.buildingId || "",
      unitNumber: property.unitNumber || "",
      companyId: property.companyId || "",
    });
    setShowModal(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        referenceCode: form.referenceCode || null,
        price: Number(form.price),
        areaSqm: form.areaSqm ? Number(form.areaSqm) : null,
        buildingId: form.buildingId || null,
        unitNumber: form.buildingId ? form.unitNumber || null : null,
      };
      if (editing) {
        await api.put(`/properties/${editing.id}`, payload);
      } else {
        await api.post("/properties", payload);
      }
      setShowModal(false);
      load();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm(t("properties.deleteConfirm"))) return;
    await api.delete(`/properties/${id}`);
    load();
  }

  const properties = result?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">{t("properties.title")}</h1>
          <p className="text-sm text-slate-400">{t("properties.subtitle")}</p>
        </div>
        <div className="flex gap-2">
          <ExportButton entity="properties" query={{ search, status: statusFilter, type: typeFilter }} />
          <button
            onClick={openCreate}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            + {t("properties.addProperty")}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          placeholder={t("properties.searchPlaceholder")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-64 rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        >
          <option value="">{t("properties.allStatuses")}</option>
          {["AVAILABLE", "PENDING", "SOLD", "RENTED", "OFF_MARKET"].map((s) => (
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
          <option value="">{t("properties.allTypes")}</option>
          {PROPERTY_TYPES.map((tp) => (
            <option key={tp} value={tp}>
              {tp}
            </option>
          ))}
        </select>

        <div className="ml-auto flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
          <button
            onClick={() => setView("table")}
            className={clsx("rounded-md px-3 py-1.5", view === "table" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500")}
          >
            {t("properties.viewTable")}
          </button>
          <button
            onClick={() => setView("grid")}
            className={clsx("rounded-md px-3 py-1.5", view === "grid" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500")}
          >
            {t("properties.viewGrid")}
          </button>
        </div>
      </div>

      {result && (
        <p className="text-xs text-slate-400">
          {t("common.total")}: {result.total}
        </p>
      )}

      {view === "table" ? (
        <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">{t("properties.referenceCode")}</th>
                  <th className="px-4 py-3">{t("properties.propertyTitle")}</th>
                  <th className="px-4 py-3">{t("properties.city")}</th>
                  <th className="px-4 py-3">{t("properties.type")}</th>
                  <th className="px-4 py-3">{t("properties.status")}</th>
                  <th className="px-4 py-3">{t("properties.price")}</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {properties.map((property) => (
                  <tr key={property.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-500">{property.referenceCode || "—"}</td>
                    <td className="px-4 py-2.5">
                      <Link to={`/properties/${property.id}`} className="font-medium text-slate-800 hover:text-brand-600">
                        {property.title}
                      </Link>
                      <p className="text-xs text-slate-400">
                        {property.building ? `${property.building.name}${property.unitNumber ? ` · #${property.unitNumber}` : ""}` : property.address}
                      </p>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{property.city}</td>
                    <td className="px-4 py-2.5">
                      <Badge value={property.type} />
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge value={property.status} />
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {formatCurrency(property.price, lang)}
                      {property.listingType === "RENT" && <span className="text-xs text-slate-400">{t("properties.perMonth")}</span>}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex justify-end gap-3">
                        <button onClick={() => openEdit(property)} className="text-xs font-medium text-slate-500 hover:underline">
                          {t("common.edit")}
                        </button>
                        <button onClick={() => handleDelete(property.id)} className="text-xs font-medium text-rose-500 hover:underline">
                          {t("common.delete")}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {properties.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-slate-400">
                      {t("properties.noProperties")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {properties.map((property) => (
            <div key={property.id} className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
              <div className="mb-2 flex items-start justify-between">
                <div>
                  <p className="font-mono text-xs text-slate-400">{property.referenceCode}</p>
                  <Link to={`/properties/${property.id}`} className="font-semibold text-slate-800 hover:text-brand-600">
                    {property.title}
                  </Link>
                  <p className="text-sm text-slate-400">
                    {property.address}, {property.city}
                  </p>
                </div>
                {property.featured && <span title="Featured">⭐</span>}
              </div>

              <p className="mb-3 text-xl font-semibold text-brand-700">
                {formatCurrency(property.price, lang)}
                {property.listingType === "RENT" && <span className="text-sm font-normal text-slate-400">{t("properties.perMonth")}</span>}
              </p>

              <div className="mb-3 flex flex-wrap gap-2">
                <Badge value={property.status} />
                <Badge value={property.type} />
                <Badge value={property.listingType} />
              </div>

              <div className="mb-4 flex gap-4 text-sm text-slate-500">
                {property.areaSqm != null && <span>{property.areaSqm} m²</span>}
                {property.building && (
                  <span>
                    {property.building.name}
                    {property.unitNumber && ` #${property.unitNumber}`}
                  </span>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => openEdit(property)}
                  className="flex-1 rounded-lg border border-slate-200 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                >
                  {t("common.edit")}
                </button>
                <button
                  onClick={() => handleDelete(property.id)}
                  className="flex-1 rounded-lg border border-rose-200 py-1.5 text-sm text-rose-600 hover:bg-rose-50"
                >
                  {t("common.delete")}
                </button>
              </div>
            </div>
          ))}
          {properties.length === 0 && <p className="text-sm text-slate-400">{t("properties.noProperties")}</p>}
        </div>
      )}

      {result && result.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-600 disabled:opacity-40"
          >
            {t("common.previous")}
          </button>
          <span className="text-sm text-slate-500">
            {t("common.page")} {result.page} {t("common.of")} {result.totalPages}
          </span>
          <button
            disabled={page >= result.totalPages}
            onClick={() => setPage((p) => Math.min(result.totalPages, p + 1))}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-600 disabled:opacity-40"
          >
            {t("common.next")}
          </button>
        </div>
      )}

      {showModal && (
        <Modal title={editing ? t("properties.editProperty") : t("properties.newProperty")} onClose={() => setShowModal(false)} wide>
          <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("properties.referenceCode")}</label>
              <input
                value={form.referenceCode}
                onChange={(e) => setForm({ ...form, referenceCode: e.target.value })}
                placeholder="PM-1001"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("properties.propertyTitle")}</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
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
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("properties.stateField")}</label>
              <input
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("properties.price")}</label>
              <input
                required
                type="number"
                min="0"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("properties.zipCode")}</label>
              <input
                value={form.zipCode}
                onChange={(e) => setForm({ ...form, zipCode: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("properties.type")}</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                {PROPERTY_TYPES.map((tp) => (
                  <option key={tp} value={tp}>
                    {tp}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("properties.listingType")}</label>
              <select
                value={form.listingType}
                onChange={(e) => setForm({ ...form, listingType: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="SALE">SALE</option>
                <option value="RENT">RENT</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("properties.status")}</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                {["AVAILABLE", "PENDING", "SOLD", "RENTED", "OFF_MARKET"].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("properties.area")}</label>
              <input
                type="number"
                min="0"
                value={form.areaSqm}
                onChange={(e) => setForm({ ...form, areaSqm: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("properties.building")}</label>
              <select
                value={form.buildingId}
                onChange={(e) => setForm({ ...form, buildingId: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">{t("properties.selectBuilding")}</option>
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            {form.buildingId && (
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("properties.unitNumber")}</label>
                <input
                  value={form.unitNumber}
                  onChange={(e) => setForm({ ...form, unitNumber: e.target.value })}
                  placeholder="201"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("properties.company")}</label>
              <select
                value={form.companyId}
                onChange={(e) => setForm({ ...form, companyId: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">{t("properties.selectCompanyDefault")}</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("properties.description")}</label>
              <textarea
                rows={3}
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
                {saving ? t("common.saving") : editing ? t("common.save") : t("common.create")}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
