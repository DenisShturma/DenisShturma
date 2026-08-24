import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";
import { Property } from "../types";
import { useLanguage } from "../context/LanguageContext";
import { formatCurrency, formatDate } from "../utils/format";
import Badge from "../components/Badge";
import MapPicker from "../components/MapPicker";
import DocumentList from "../components/DocumentList";

export default function PropertyDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, lang } = useLanguage();
  const [property, setProperty] = useState<Property | null>(null);
  const [coords, setCoords] = useState<{ lat: number | null; lng: number | null }>({ lat: null, lng: null });
  const [savingLocation, setSavingLocation] = useState(false);

  async function load() {
    const res = await api.get<Property>(`/properties/${id}`);
    setProperty(res.data);
    setCoords({ lat: res.data.latitude ?? null, lng: res.data.longitude ?? null });
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function saveLocation() {
    if (coords.lat == null || coords.lng == null) return;
    setSavingLocation(true);
    try {
      await api.put(`/properties/${id}`, { latitude: coords.lat, longitude: coords.lng });
      load();
    } finally {
      setSavingLocation(false);
    }
  }

  async function handleDelete() {
    if (!confirm(t("properties.deleteConfirm"))) return;
    await api.delete(`/properties/${id}`);
    navigate("/properties");
  }

  if (!property) return <p className="text-slate-400">{t("common.loading")}</p>;

  return (
    <div className="space-y-6">
      <Link to="/properties" className="text-sm text-brand-600 hover:underline">
        ← {t("common.backTo")} {t("properties.title").toLowerCase()}
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{property.referenceCode}</p>
          <h1 className="text-xl font-semibold text-slate-800">{property.title}</h1>
          <p className="text-sm text-slate-400">
            {property.address}, {property.city}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge value={property.status} />
            <Badge value={property.type} />
            <Badge value={property.listingType} />
            {property.featured && <span title="Featured">⭐</span>}
          </div>
        </div>
        <div className="text-right">
          <p className="text-2xl font-semibold text-brand-700">
            {formatCurrency(property.price, lang)}
            {property.listingType === "RENT" && <span className="text-sm font-normal text-slate-400">{t("properties.perMonth")}</span>}
          </p>
          <button onClick={handleDelete} className="mt-2 text-sm font-medium text-rose-500 hover:underline">
            {t("common.delete")}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
            <h2 className="mb-4 text-sm font-semibold text-slate-700">{t("properties.overview")}</h2>
            {property.description && <p className="mb-4 text-sm text-slate-600">{property.description}</p>}
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              {property.bedrooms != null && (
                <div>
                  <p className="text-xs text-slate-400">{t("properties.bedrooms")}</p>
                  <p className="font-medium text-slate-700">{property.bedrooms}</p>
                </div>
              )}
              {property.bathrooms != null && (
                <div>
                  <p className="text-xs text-slate-400">{t("properties.bathrooms")}</p>
                  <p className="font-medium text-slate-700">{property.bathrooms}</p>
                </div>
              )}
              {property.areaSqft != null && (
                <div>
                  <p className="text-xs text-slate-400">{t("properties.area")}</p>
                  <p className="font-medium text-slate-700">{property.areaSqft}</p>
                </div>
              )}
              {property.yearBuilt != null && (
                <div>
                  <p className="text-xs text-slate-400">{t("properties.yearBuilt")}</p>
                  <p className="font-medium text-slate-700">{property.yearBuilt}</p>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
            <h2 className="mb-4 text-sm font-semibold text-slate-700">{t("properties.leases")}</h2>
            <div className="space-y-2">
              {(!property.leases || property.leases.length === 0) && (
                <p className="text-sm text-slate-400">{t("leases.noLeases")}</p>
              )}
              {property.leases?.map((lease) => (
                <Link
                  key={lease.id}
                  to={`/leases/${lease.id}`}
                  className="flex items-center justify-between rounded-lg border border-slate-100 p-3 hover:bg-slate-50"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-700">{(lease as any).tenant?.name}</p>
                    <p className="text-xs text-slate-400">
                      {formatDate(lease.startDate, lang)} – {formatDate(lease.endDate, lang)}
                    </p>
                  </div>
                  <div className="text-right">
                    <Badge value={lease.status} />
                    <p className="mt-1 text-sm text-slate-600">{formatCurrency(lease.rentAmount, lang)}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
            <h2 className="mb-4 text-sm font-semibold text-slate-700">{t("properties.utilityBills")}</h2>
            <div className="space-y-2">
              {(!property.utilityBills || property.utilityBills.length === 0) && (
                <p className="text-sm text-slate-400">{t("utilities.noBills")}</p>
              )}
              {property.utilityBills?.map((bill) => (
                <div key={bill.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-3">
                  <div className="flex items-center gap-2">
                    <Badge value={bill.type} />
                    <span className="text-sm text-slate-600">{bill.period}</span>
                  </div>
                  <div className="text-right">
                    <Badge value={bill.status} />
                    <p className="mt-1 text-sm text-slate-600">{formatCurrency(bill.amount, lang)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
            <h2 className="mb-3 text-sm font-semibold text-slate-700">{t("properties.location")}</h2>
            <MapPicker
              latitude={coords.lat}
              longitude={coords.lng}
              onChange={(lat, lng) => setCoords({ lat, lng })}
            />
            <button
              onClick={saveLocation}
              disabled={savingLocation || coords.lat == null}
              className="mt-3 w-full rounded-lg bg-brand-600 py-1.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {savingLocation ? t("common.saving") : t("common.save")}
            </button>
          </div>

          <DocumentList
            propertyId={property.id}
            documents={property.documents ?? []}
            onChange={load}
          />
        </div>
      </div>
    </div>
  );
}
