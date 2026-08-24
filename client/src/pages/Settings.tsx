import { FormEvent, useEffect, useState } from "react";
import { api } from "../api/client";
import { AppSettings } from "../types";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
      <h2 className="mb-4 text-sm font-semibold text-slate-700">{title}</h2>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 accent-brand-600"
      />
      <span>
        <span className="block text-sm font-medium text-slate-700">{label}</span>
        <span className="block text-xs text-slate-400">{hint}</span>
      </span>
    </label>
  );
}

export default function Settings() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get<AppSettings>("/settings").then((res) => setSettings(res.data));
  }, []);

  function patch<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    setSettings((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setError(null);
    try {
      const res = await api.put<AppSettings>("/settings", settings);
      setSettings(res.data);
      setSavedAt(Date.now());
    } catch (err: any) {
      setError(err.response?.data?.error ?? "Save failed");
    } finally {
      setSaving(false);
    }
  }

  if (!settings) return <p className="text-slate-400">{t("common.loading")}</p>;

  const inputClass = "w-full rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50 disabled:text-slate-400";

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-800">{t("settings.title")}</h1>
        <p className="text-sm text-slate-400">{t("settings.subtitle")}</p>
      </div>

      {!isAdmin && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-700">{t("common.adminOnly")}</p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Section title={t("settings.company")}>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-600">{t("settings.companyName")}</label>
            <input
              value={settings.companyName}
              disabled={!isAdmin}
              onChange={(e) => patch("companyName", e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("settings.companyEmail")}</label>
              <input
                type="email"
                value={settings.companyEmail}
                disabled={!isAdmin}
                onChange={(e) => patch("companyEmail", e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("settings.companyPhone")}</label>
              <input
                value={settings.companyPhone}
                disabled={!isAdmin}
                onChange={(e) => patch("companyPhone", e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("settings.currency")}</label>
              <select
                value={settings.currency}
                disabled={!isAdmin}
                onChange={(e) => patch("currency", e.target.value)}
                className={inputClass}
              >
                {["USD", "EUR", "UAH", "GBP", "PLN"].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("settings.defaultLanguage")}</label>
              <select
                value={settings.defaultLanguage}
                disabled={!isAdmin}
                onChange={(e) => patch("defaultLanguage", e.target.value)}
                className={inputClass}
              >
                <option value="en">English</option>
                <option value="ru">Русский</option>
              </select>
            </div>
          </div>
        </Section>

        <Section title={t("settings.paymentControls")}>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-600">
              {t("settings.confirmationsRequired")}
            </label>
            <input
              type="number"
              min={1}
              max={5}
              value={settings.paymentConfirmationsRequired}
              disabled={!isAdmin}
              onChange={(e) => patch("paymentConfirmationsRequired", Number(e.target.value))}
              className={inputClass}
            />
            <p className="mt-1 text-xs text-slate-400">{t("settings.confirmationsHint")}</p>
          </div>
          <Toggle
            label={t("settings.requireProof")}
            hint={t("settings.requireProofHint")}
            checked={settings.requireProofForPayment}
            disabled={!isAdmin}
            onChange={(v) => patch("requireProofForPayment", v)}
          />
          <Toggle
            label={t("settings.allowSelfConfirmation")}
            hint={t("settings.allowSelfConfirmationHint")}
            checked={settings.allowSelfConfirmation}
            disabled={!isAdmin}
            onChange={(v) => patch("allowSelfConfirmation", v)}
          />
        </Section>

        <Section title={t("settings.defaults")}>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("settings.defaultPaymentDay")}</label>
              <input
                type="number"
                min={1}
                max={28}
                value={settings.defaultPaymentDay}
                disabled={!isAdmin}
                onChange={(e) => patch("defaultPaymentDay", Number(e.target.value))}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("settings.lateFeePercent")}</label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.1"
                value={settings.lateFeePercent}
                disabled={!isAdmin}
                onChange={(e) => patch("lateFeePercent", Number(e.target.value))}
                className={inputClass}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-600">
              {t("settings.leaseExpiryWarningDays")}
            </label>
            <input
              type="number"
              min={1}
              max={365}
              value={settings.leaseExpiryWarningDays}
              disabled={!isAdmin}
              onChange={(e) => patch("leaseExpiryWarningDays", Number(e.target.value))}
              className={inputClass}
            />
          </div>
        </Section>
      </div>

      {error && <p className="text-sm text-rose-600">{error}</p>}

      {isAdmin && (
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {saving ? t("common.saving") : t("settings.saveSettings")}
          </button>
          {savedAt && <span className="text-sm text-emerald-600">{t("settings.savedMessage")}</span>}
        </div>
      )}
    </form>
  );
}
