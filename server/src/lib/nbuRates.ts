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
const dateRateCache = new Map<string, NbuRate | null>();

async function fetchOne(code: string, dateParam?: string): Promise<NbuRate | null> {
  const url = `https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?valcode=${code}${
    dateParam ? `&date=${dateParam}` : ""
  }&json`;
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

  const results = await Promise.all(CURRENCIES.map((code) => fetchOne(code)));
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

/**
 * The official NBU rate for `code` on a specific calendar date (used to
 * freeze a UAH invoice amount on its exact generation date). Past dates are
 * cached indefinitely in memory since a historical rate never changes;
 * today's date is not cached here so a same-day retry can recover from a
 * transient failure. Returns null (never a fabricated rate) if the bank's
 * API can't be reached.
 */
export async function getNbuRateForDate(code: string, date: Date): Promise<NbuRate | null> {
  if (code === "UAH") return { cc: "UAH", rate: 1, exchangedate: "" };

  const dateParam = `${String(date.getDate()).padStart(2, "0")}${String(date.getMonth() + 1).padStart(2, "0")}${date.getFullYear()}`;
  const cacheKey = `${code}_${dateParam}`;
  const isToday = dateParam === `${String(new Date().getDate()).padStart(2, "0")}${String(new Date().getMonth() + 1).padStart(2, "0")}${new Date().getFullYear()}`;

  if (!isToday && dateRateCache.has(cacheKey)) {
    return dateRateCache.get(cacheKey)!;
  }

  const entry = await fetchOne(code, dateParam);
  if (!isToday) dateRateCache.set(cacheKey, entry);
  return entry;
}
