import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api/client";
import { Building } from "../types";
import { useLanguage } from "../context/LanguageContext";
import Badge from "../components/Badge";
import { formatCurrency } from "../utils/format";

export default function BuildingDetail() {
  const { id } = useParams();
  const { t, lang } = useLanguage();
  const [building, setBuilding] = useState<Building | null>(null);

  useEffect(() => {
    api.get<Building>(`/buildings/${id}`).then((res) => setBuilding(res.data));
  }, [id]);

  if (!building) return <p className="text-slate-400">{t("common.loading")}</p>;

  const occupancyRate = building.units.length > 0
    ? (building.units.filter((u) => u.leases.length > 0).length / building.units.length) * 100
    : 0;

  return (
    <div className="space-y-6">
      <Link to="/buildings" className="text-sm text-brand-600 hover:underline">
        ← {t("buildings.backToBuildings")}
      </Link>

      <div className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-slate-800">{building.name}</h1>
            <p className="text-sm text-slate-400">
              {building.address}, {building.city}
            </p>
            {building.description && <p className="mt-2 text-sm text-slate-600">{building.description}</p>}
          </div>
          <div className="text-right">
            <p className="text-2xl font-semibold text-brand-700">{occupancyRate.toFixed(0)}%</p>
            <p className="text-xs text-slate-400">{t("buildings.occupancy")}</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-4">
          <div>
            <p className="text-xs text-slate-400">{t("buildings.units")}</p>
            <p className="font-medium text-slate-700">{building.units.length}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">{t("buildings.monthlyRent")}</p>
            <p className="font-medium text-slate-700">{formatCurrency(building.monthlyRent, lang)}</p>
          </div>
          {building.totalAreaSqm != null && (
            <div>
              <p className="text-xs text-slate-400">{t("buildings.totalArea")}</p>
              <p className="font-medium text-slate-700">{building.totalAreaSqm} m²</p>
            </div>
          )}
          <div>
            <p className="text-xs text-slate-400">{t("buildings.leasedArea")}</p>
            <p className="font-medium text-slate-700">{building.leasedAreaSqm} m²</p>
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h2 className="mb-4 text-sm font-semibold text-slate-700">{t("buildings.units")}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-400">
              <tr>
                <th className="py-2 pr-4">#</th>
                <th className="py-2 pr-4">{t("properties.propertyTitle")}</th>
                <th className="py-2 pr-4">{t("properties.type")}</th>
                <th className="py-2 pr-4">{t("properties.area")}</th>
                <th className="py-2 pr-4">{t("clients.status")}</th>
                <th className="py-2 pr-4">{t("leases.tenant")}</th>
                <th className="py-2">{t("leases.rentAmount")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {building.units.map((unit) => (
                <tr key={unit.id}>
                  <td className="py-2 pr-4 font-mono text-xs text-slate-500">{unit.unitNumber ?? "—"}</td>
                  <td className="py-2 pr-4">
                    <Link to={`/properties/${unit.id}`} className="font-medium text-slate-700 hover:text-brand-600">
                      {unit.title}
                    </Link>
                    <p className="text-xs text-slate-400">{unit.referenceCode}</p>
                  </td>
                  <td className="py-2 pr-4">
                    <Badge value={unit.type} />
                  </td>
                  <td className="py-2 pr-4 text-slate-600">{unit.areaSqm ?? "—"} m²</td>
                  <td className="py-2 pr-4">
                    <Badge value={unit.status} />
                  </td>
                  <td className="py-2 pr-4 text-slate-600">
                    {unit.leases[0]?.tenant.name ?? <span className="text-slate-400">{t("buildings.vacant")}</span>}
                  </td>
                  <td className="py-2 text-slate-600">
                    {unit.leases[0] ? formatCurrency(unit.leases[0].rentAmount, lang) : "—"}
                  </td>
                </tr>
              ))}
              {building.units.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    {t("buildings.noUnits")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {building.units.length === 0 && <p className="mt-2 text-xs text-slate-400">{t("buildings.addUnit")}</p>}
      </div>

      <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h2 className="mb-4 text-sm font-semibold text-slate-700">{t("buildings.sharedMeterBills")}</h2>
        <div className="space-y-3">
          {(!building.utilityBills || building.utilityBills.length === 0) && (
            <p className="text-sm text-slate-400">{t("buildings.noSharedBills")}</p>
          )}
          {building.utilityBills?.map((bill) => (
            <div key={bill.id} className="rounded-lg border border-slate-100 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge value={bill.type} />
                  <span className="text-sm text-slate-600">{bill.period}</span>
                  {bill.allocationMethod && (
                    <span className="text-xs text-slate-400">
                      · {bill.allocationMethod === "BY_AREA" ? t("bills.byArea") : t("bills.equalSplit")}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Badge value={bill.status} />
                  <span className="font-semibold text-slate-700">{formatCurrency(bill.amount, lang)}</span>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {bill.children?.map((child) => (
                  <Link
                    key={child.id}
                    to={`/properties/${child.property.id}`}
                    className="rounded-lg bg-slate-50 p-2 text-xs hover:bg-slate-100"
                  >
                    <p className="font-medium text-slate-700">
                      {child.property.unitNumber ? `#${child.property.unitNumber}` : child.property.title}
                    </p>
                    <p className="text-slate-500">{formatCurrency(child.amount, lang)}</p>
                    <Badge value={child.status} />
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
