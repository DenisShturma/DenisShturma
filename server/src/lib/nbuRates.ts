// Official exchange rates from the National Bank of Ukraine.
// Public JSON API, no key required:
//   https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?valcode=USD&json
// Response item: { r030, txt, rate, cc, exchangedate: "24.08.2026" }
// `rate` is UAH per 1 unit of the currency.

export interface NbuRate {
  cc: string; // "USD"
  rate: number; // UAH per 1 unit
  exchangedate: string; // "24.08.2026"
}

export interface RatesPayload {
  available: boolean;
  base: "UAH";
  rates: Record<string, { rate: number; date: string }>;
  fetchedAt: string | null;
  error?: string;
}

const CURRENCIES = ["USD", "EUR", "PLN"];
const CACHE_TTL_MS = 60 * 60 * 1000; // NBU sets one official rate per day; 1h is plenty.
const FETCH_TIMEOUT_MS = 8000;

let cache: { payload: RatesPayload; fetchedAt: number } | null = null;

async function fetchOne(code: string): Promise<NbuRate | null> {
  const url = `https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?valcode=${code}&json`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const data = (await res.json()) as NbuRate[];
    const entry = Array.isArray(data) ? data[0] : null;
    if (!entry || typeof entry.rate !== "number") return null;
    return entry;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Today's official NBU rates, cached in memory for an hour. When the bank's
 * API is unreachable the last good payload is served as long as we have one
 * (marked with its original fetch time); with no cache at all the payload
 * comes back `available: false` and the UI simply hides UAH equivalents —
 * better no conversion than a stale invented one.
 */
export async function getNbuRates(): Promise<RatesPayload> {
  if (cache && Date.now() - cache.fetchedAt < CACHE_TTL_MS) {
    return cache.payload;
  }

  const results = await Promise.all(CURRENCIES.map(fetchOne));
  const rates: RatesPayload["rates"] = {};
  results.forEach((entry, i) => {
    if (entry) rates[CURRENCIES[i]] = { rate: entry.rate, date: entry.exchangedate };
  });

  if (rates.USD) {
    const payload: RatesPayload = {
      available: true,
      base: "UAH",
      rates,
      fetchedAt: new Date().toISOString(),
    };
    cache = { payload, fetchedAt: Date.now() };
    return payload;
  }

  // Fetch failed — fall back to the previous good payload if there is one.
  if (cache) return cache.payload;

  return {
    available: false,
    base: "UAH",
    rates: {},
    fetchedAt: null,
    error: "NBU exchange service is unreachable",
  };
}
