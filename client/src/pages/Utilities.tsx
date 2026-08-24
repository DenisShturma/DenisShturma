import { Fragment, FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { Building, Paginated, Property, TariffPreview, UtilityBill, UtilityProvider } from "../types";
import { useLanguage } from "../context/LanguageContext";
import Modal from "../components/Modal";
import Badge from "../components/Badge";
import PaymentPanel from "../components/PaymentPanel";
import ExportButton, { downloadDocx } from "../components/ExportButton";
import { formatCurrency, formatDate } from "../utils/format";

const EMPTY_FORM = {
  target: "single" as "single" | "building",
  propertyId: "",
  buildingId: "",
  allocationMethod: "BY_AREA" as "BY_AREA" | "EQUAL",
  providerId: "",
  type: "ELECTRICITY",
  period: "",
  dueDate: "",
  previousReading: "",
  currentReading: "",
  amount: "",
};

const UTILITY_TYPES = ["ELECTRICITY", "WATER", "GAS", "HEATING", "INTERNET", "TRASH", "OTHER"];

interface BillsResponse {
  data: UtilityBill[];
  confirmationsRequired: number;
}

export default function Utilities() {
  const { t, tEnum, lang } = useLanguage();
  const [bills, setBills] = useState<UtilityBill[]>([]);
  const [confirmationsRequired, setConfirmationsRequired] = useState(2);
  const [properties, setProperties] = useState<Property[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [providers, setProviders] = useState<UtilityProvider[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [preview, setPreview] = useState<TariffPreview | null>(null);
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  async function load() {
    const params: Record<string, string> = {};
    if (statusFilter) params.status = statusFilter;
    if (typeFilter) params.type = typeFilter;
    const [billsRes, propertiesRes, providersRes, buildingsRes] = await Promise.all([
      api.get<BillsResponse>("/utility-bills", { params }),
      api.get<Paginated<Property>>("/properties", { params: { pageSize: 100 } }),
      api.get<UtilityProvider[]>("/providers"),
      api.get<Building[]>("/buildings"),
    ]);
    setBills(billsRes.data.data);
    setConfirmationsRequired(billsRes.data.confirmationsRequired);
    setProperties(propertiesRes.data.data);
    setProviders(providersRes.data);
    setBuildings(buildingsRes.data);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, typeFilter]);

  const selectedProvider = providers.find((p) => p.id === form.providerId) ?? null;
  const consumption =
    form.currentReading && form.previousReading
      ? Math.max(0, Number(form.currentReading) - Number(form.previousReading))
      : 0;

  // Live cost estimate as the readings are typed in.
  useEffect(() => {
    if (!form.providerId) {
      setPreview(null);
      return;
    }
    api
      .get<TariffPreview>(`/providers/${form.providerId}/preview`, { params: { consumption } })
      .then((res) => setPreview(res.data))
      .catch(() => setPreview(null));
  }, [form.providerId, consumption]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post("/utility-bills", {
        propertyId: form.target === "single" ? form.propertyId : undefined,
        buildingId: form.target === "building" ? form.buildingId : undefined,
        allocationMethod: form.target === "building" ? form.allocationMethod : undefined,
        providerId: form.providerId || null,
        type: selectedProvider ? selectedProvider.type : form.type,
        period: form.period,
        dueDate: new Date(form.dueDate).toISOString(),
        previousReading: form.previousReading ? Number(form.previousReading) : null,
        currentReading: form.currentReading ? Number(form.currentReading) : null,
        amount: form.providerId ? undefined : Number(form.amount || 0),
      });
      setShowModal(false);
      setForm(EMPTY_FORM);
      load();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm(t("utilities.deleteConfirm"))) return;
    await api.delete(`/utility-bills/${id}`);
    load();
  }

  const outstanding = bills.filter((b) => b.status !== "PAID");
  const outstandingTotal = outstanding.reduce((sum, b) => sum + b.amount, 0);
  const overdueCount = bills.filter((b) => b.status === "OVERDUE").length;
  const awaitingCount = bills.filter((b) => b.status === "AWAITING_CONFIRMATION").length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">{t("utilities.title")}</h1>
          <p className="text-sm text-slate-400">{t("utilities.subtitle")}</p>
        </div>
        <div className="flex gap-2">
          <ExportButton entity="utility-bills" query={{ status: statusFilter, type: typeFilter }} />
          <button
            onClick={() => setShowModal(true)}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            + {t("utilities.newBill")}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
          <p className="text-sm text-slate-500">{t("utilities.outstandingTotal")}</p>
          <p className="text-xl font-semibold text-slate-800">{formatCurrency(outstandingTotal, lang)}</p>
        </div>
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
          <p className="text-sm text-slate-500">{t("utilities.overdueCount")}</p>
          <p className="text-xl font-semibold text-rose-600">{overdueCount}</p>
        </div>
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
          <p className="text-sm text-slate-500">{t("payments.awaitingConfirmation")}</p>
          <p className="text-xl font-semibold text-indigo-600">{awaitingCount}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        >
          <option value="">{t("utilities.allStatuses")}</option>
          {["UNPAID", "AWAITING_CONFIRMATION", "PAID", "OVERDUE"].map((s) => (
            <option key={s} value={s}>
              {tEnum(s)}
            </option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        >
          <option value="">{t("utilities.allTypes")}</option>
          {UTILITY_TYPES.map((tp) => (
            <option key={tp} value={tp}>
              {tEnum(tp)}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3">{t("utilities.property")}</th>
                <th className="px-4 py-3">{t("bills.provider")}</th>
                <th className="px-4 py-3">{t("utilities.period")}</th>
                <th className="px-4 py-3">{t("bills.consumption")}</th>
                <th className="px-4 py-3">{t("utilities.amount")}</th>
                <th className="px-4 py-3">{t("utilities.status")}</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bills.map((bill) => {
                const isOpen = expanded === bill.id;
                const confirmCount = bill.confirmations?.length ?? 0;
                const isBuildingParent = Boolean(bill.buildingId && !bill.parentBillId);
                const isShare = Boolean(bill.parentBillId);
                return (
                  <Fragment key={bill.id}>
                    <tr className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 text-slate-700">
                        {isBuildingParent ? (
                          <>
                            <p className="font-medium">{bill.building?.name}</p>
                            <span className="inline-flex items-center rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                              {t("bills.sharedBill")}
                            </span>
                          </>
                        ) : (
                          <>
                            <p className="font-mono text-xs">{bill.property?.referenceCode}</p>
                            <p className="text-xs text-slate-400">
                              {bill.property?.unitNumber ? `#${bill.property.unitNumber} ` : ""}
                              {bill.property?.title}
                            </p>
                          </>
                        )}
                        {isShare && (
                          <Link
                            to={`/buildings/${bill.buildingId}`}
                            className="text-xs text-brand-600 hover:underline"
                            title={bill.shareInfo ?? undefined}
                          >
                            {t("bills.parentBill")}
                          </Link>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge value={bill.type} />
                        {bill.provider && <p className="mt-1 text-xs text-slate-400">{bill.provider.name}</p>}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">{bill.period}</td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {bill.consumption != null ? `${bill.consumption} ${bill.provider?.unitLabel ?? ""}` : "—"}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-700">{formatCurrency(bill.amount, lang)}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <Badge value={bill.status} />
                          {bill.status !== "PAID" && confirmCount > 0 && (
                            <span className="text-xs text-slate-400">
                              {confirmCount}/{confirmationsRequired}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex justify-end gap-3">
                          <button
                            onClick={() => setExpanded(isOpen ? null : bill.id)}
                            className="text-xs font-medium text-brand-600 hover:underline"
                          >
                            {isOpen ? t("common.close") : isBuildingParent ? t("bills.viewAllShares") : t("payments.managePayment")}
                          </button>
                          <button
                            onClick={() => handleDelete(bill.id)}
                            className="text-xs font-medium text-rose-500 hover:underline"
                          >
                            {t("common.delete")}
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isOpen && (
                      <tr>
                        <td colSpan={7} className="bg-slate-50/50 px-4 pb-4">
                          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                            {/* Cost breakdown from the provider's tariff formula */}
                            <div className="rounded-lg bg-white p-4 ring-1 ring-slate-100">
                              <div className="mb-2 flex items-center justify-between">
                                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                  {t("bills.breakdown")}
                                </h4>
                                <button
                                  onClick={() => downloadDocx(`/utility-bills/${bill.id}/invoice.docx`, `invoice-${bill.period}.docx`)}
                                  className="text-xs font-medium text-brand-600 hover:underline"
                                >
                                  📄 {t("bills.downloadInvoice")}
                                </button>
                              </div>
                              {bill.lines && bill.lines.length > 0 ? (
                                <table className="w-full text-sm">
                                  <tbody className="divide-y divide-slate-100">
                                    {bill.lines.map((line) => (
                                      <tr key={line.id}>
                                        <td className="py-1.5 text-slate-600">
                                          {lang === "ru" && line.nameRu ? line.nameRu : line.name}
                                          <span className="ml-2 text-xs text-slate-400">
                                            {line.calcType === "PER_UNIT" &&
                                              `${line.rate} × ${line.quantity} ${bill.provider?.unitLabel ?? ""}`}
                                            {line.calcType === "PERCENT" &&
                                              `${line.rate}% ${t("bills.base")} ${formatCurrency(line.quantity ?? 0, lang)}`}
                                            {line.calcType === "FIXED" && tEnum("FIXED")}
                                          </span>
                                        </td>
                                        <td className="py-1.5 text-right text-slate-700">
                                          {formatCurrency(line.amount, lang)}
                                        </td>
                                      </tr>
                                    ))}
                                    <tr className="border-t-2 border-slate-200">
                                      <td className="py-1.5 font-semibold text-slate-800">
                                        {t("bills.calculatedTotal")}
                                      </td>
                                      <td className="py-1.5 text-right font-semibold text-brand-700">
                                        {formatCurrency(bill.amount, lang)}
                                      </td>
                                    </tr>
                                  </tbody>
                                </table>
                              ) : (
                                <p className="text-sm text-slate-400">{t("bills.noBreakdown")}</p>
                              )}
                              {bill.previousReading != null && bill.currentReading != null && (
                                <p className="mt-3 border-t border-slate-100 pt-2 text-xs text-slate-400">
                                  {t("bills.previousReading")}: {bill.previousReading} · {t("bills.currentReading")}:{" "}
                                  {bill.currentReading}
                                </p>
                              )}
                            </div>

                            {isBuildingParent ? (
                              <div className="rounded-lg bg-white p-4 ring-1 ring-slate-100">
                                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                  {t("bills.viewAllShares")}
                                </h4>
                                <div className="space-y-1.5">
                                  {bill.children?.map((child) => (
                                    <Link
                                      key={child.id}
                                      to={`/properties/${child.property.id}`}
                                      className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 text-sm hover:bg-slate-100"
                                    >
                                      <span className="text-slate-700">
                                        {child.property.unitNumber ? `#${child.property.unitNumber}` : child.property.title}
                                        {child.shareInfo && <span className="ml-2 text-xs text-slate-400">{child.shareInfo}</span>}
                                      </span>
                                      <span className="flex items-center gap-2">
                                        <Badge value={child.status} />
                                        <span className="font-medium text-slate-700">{formatCurrency(child.amount, lang)}</span>
                                      </span>
                                    </Link>
                                  ))}
                                </div>
                              </div>
                            ) : (
                              <PaymentPanel
                                kind="utility"
                                paymentId={bill.id}
                                status={bill.status}
                                proofs={bill.proofs ?? []}
                                confirmations={bill.confirmations ?? []}
                                confirmationsRequired={confirmationsRequired}
                                onChange={load}
                              />
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
              {bills.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-400">
                    {t("utilities.noBills")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <Modal title={t("utilities.newBill")} onClose={() => setShowModal(false)} wide>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("bills.target")}</label>
              <div className="flex rounded-lg bg-slate-100 p-0.5 text-sm">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, target: "single" })}
                  className={`flex-1 rounded-md py-1.5 ${form.target === "single" ? "bg-white font-medium text-slate-800 shadow-sm" : "text-slate-500"}`}
                >
                  {t("bills.singleUnit")}
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, target: "building" })}
                  className={`flex-1 rounded-md py-1.5 ${form.target === "building" ? "bg-white font-medium text-slate-800 shadow-sm" : "text-slate-500"}`}
                >
                  {t("bills.wholeBuilding")}
                </button>
              </div>
            </div>

            {form.target === "single" ? (
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("utilities.property")}</label>
                <select
                  required
                  value={form.propertyId}
                  onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="">{t("utilities.selectProperty")}</option>
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.referenceCode ? `${p.referenceCode} — ` : ""}
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-600">{t("properties.building")}</label>
                  <select
                    required
                    value={form.buildingId}
                    onChange={(e) => setForm({ ...form, buildingId: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="">{t("properties.selectBuildingRequired")}</option>
                    {buildings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.occupiedCount}/{b.unitCount})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-600">{t("bills.allocationMethod")}</label>
                  <select
                    value={form.allocationMethod}
                    onChange={(e) => setForm({ ...form, allocationMethod: e.target.value as "BY_AREA" | "EQUAL" })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="BY_AREA">{t("bills.byArea")}</option>
                    <option value="EQUAL">{t("bills.equalSplit")}</option>
                  </select>
                </div>
                <p className="col-span-2 text-xs text-slate-400">
                  {form.allocationMethod === "BY_AREA" ? t("bills.byAreaHint") : t("bills.equalSplitHint")}
                </p>
              </div>
            )}

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("bills.provider")}</label>
              <select
                value={form.providerId}
                onChange={(e) => setForm({ ...form, providerId: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">{t("bills.noProvider")}</option>
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({tEnum(p.type)})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {!selectedProvider && (
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-600">{t("utilities.type")}</label>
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
              )}
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("utilities.period")}</label>
                <input
                  required
                  placeholder="2026-08"
                  value={form.period}
                  onChange={(e) => setForm({ ...form, period: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("utilities.dueDate")}</label>
                <input
                  required
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {selectedProvider ? (
              <>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-600">
                      {t("bills.previousReading")}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={form.previousReading}
                      onChange={(e) => setForm({ ...form, previousReading: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-600">{t("bills.currentReading")}</label>
                    <input
                      type="number"
                      step="0.01"
                      value={form.currentReading}
                      onChange={(e) => setForm({ ...form, currentReading: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-600">{t("bills.consumption")}</label>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                      {consumption} {selectedProvider.unitLabel}
                    </div>
                  </div>
                </div>

                {preview && preview.lines.length > 0 && (
                  <div className="rounded-lg bg-slate-50 p-3">
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {t("bills.breakdown")}
                    </h4>
                    <table className="w-full text-sm">
                      <tbody className="divide-y divide-slate-200">
                        {preview.lines.map((line, i) => (
                          <tr key={i}>
                            <td className="py-1 text-slate-600">
                              {lang === "ru" && line.nameRu ? line.nameRu : line.name}
                            </td>
                            <td className="py-1 text-right text-slate-700">{formatCurrency(line.amount, lang)}</td>
                          </tr>
                        ))}
                        <tr className="border-t-2 border-slate-300">
                          <td className="py-1 font-semibold text-slate-800">{t("bills.calculatedTotal")}</td>
                          <td className="py-1 text-right font-semibold text-brand-700">
                            {formatCurrency(preview.total, lang)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            ) : (
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("bills.manualAmount")}</label>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            )}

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
