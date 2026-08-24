import { Language } from "../i18n/translations";

const LOCALE: Record<Language, string> = { en: "en-US", ru: "ru-RU" };

/**
 * Money formatter. Whole amounts print without decimals (rent, deposits),
 * but anything with a fractional part keeps its cents — utility tariff lines
 * are routinely sub-dollar, and rounding them to 0 dp made a $0.41 commission
 * read as "$0".
 */
export function formatCurrency(value: number | null | undefined, lang: Language = "en"): string {
  if (value === null || value === undefined) return "—";
  const hasCents = Math.abs(value % 1) > 0.0001;
  return new Intl.NumberFormat(LOCALE[lang], {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  }).format(value);
}

export function formatDate(value: string | null | undefined, lang: Language = "en"): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(LOCALE[lang], { month: "short", day: "numeric", year: "numeric" });
}

export function formatUAH(value: number | null, lang: Language = "en"): string {
  if (value === null) return "—";
  return new Intl.NumberFormat(LOCALE[lang], {
    style: "currency",
    currency: "UAH",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function labelize(value: string): string {
  return value
    .split("_")
    .map((word) => word[0] + word.slice(1).toLowerCase())
    .join(" ");
}
