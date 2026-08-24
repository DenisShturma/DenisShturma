import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { api } from "../api/client";
import { RatesPayload } from "../types";

interface RatesContextValue {
  rates: RatesPayload | null;
  loading: boolean;
  /** Converts a USD amount to UAH using today's official NBU rate. Returns null when the rate is unavailable. */
  toUAH: (usd: number) => number | null;
}

const RatesContext = createContext<RatesContextValue | undefined>(undefined);

export function RatesProvider({ children }: { children: ReactNode }) {
  const [rates, setRates] = useState<RatesPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<RatesPayload>("/rates")
      .then((res) => setRates(res.data))
      .catch(() => setRates(null))
      .finally(() => setLoading(false));
  }, []);

  function toUAH(usd: number): number | null {
    const usdRate = rates?.rates?.USD?.rate;
    if (!rates?.available || !usdRate) return null;
    return usd * usdRate;
  }

  return <RatesContext.Provider value={{ rates, loading, toUAH }}>{children}</RatesContext.Provider>;
}

export function useRates() {
  const ctx = useContext(RatesContext);
  if (!ctx) throw new Error("useRates must be used within RatesProvider");
  return ctx;
}
