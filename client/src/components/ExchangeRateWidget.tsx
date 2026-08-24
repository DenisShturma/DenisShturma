import { useState } from "react";
import { useRates } from "../context/RatesContext";
import { useLanguage } from "../context/LanguageContext";
import { formatUAH } from "../utils/format";

const CURRENCY_FLAG: Record<string, string> = { USD: "🇺🇸", EUR: "🇪🇺", PLN: "🇵🇱" };

/**
 * Today's official NBU exchange rates plus a quick USD→UAH converter — the
 * kind of thing a Ukrainian property manager checks daily when quoting rent
 * or reconciling a bank transfer against a USD-denominated lease.
 */
export default function ExchangeRateWidget() {
  const { rates, loading } = useRates();
  const { t, lang } = useLanguage();
  const [amount, setAmount] = useState("1000");

  const usdRate = rates?.rates?.USD?.rate ?? null;
  const converted = usdRate != null ? Number(amount || 0) * usdRate : null;

  return (
    <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700">{t("rates.title")}</h2>
        {rates?.rates?.USD?.date && <span className="text-xs text-slate-400">{rates.rates.USD.date}</span>}
      </div>

      {loading && <p className="text-sm text-slate-400">{t("common.loading")}</p>}

      {!loading && !rates?.available && (
        <p className="text-sm text-slate-400">{t("rates.unavailable")}</p>
      )}

      {!loading && rates?.available && (
        <>
          <div className="mb-4 grid grid-cols-3 gap-2">
            {Object.entries(rates.rates).map(([code, r]) => (
              <div key={code} className="rounded-lg bg-slate-50 p-2 text-center">
                <p className="text-xs text-slate-400">
                  {CURRENCY_FLAG[code] ?? ""} {code}
                </p>
                <p className="text-sm font-semibold text-slate-800">₴{r.rate.toFixed(2)}</p>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-500">$</span>
            <input
              type="number"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-24 rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
            />
            <span className="text-slate-400">=</span>
            <span className="text-sm font-semibold text-slate-800">{formatUAH(converted, lang)}</span>
          </div>
        </>
      )}
    </div>
  );
}
