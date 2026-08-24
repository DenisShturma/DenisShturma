import { useLanguage } from "../context/LanguageContext";

const COLOR_MAP: Record<string, string> = {
  LEAD: "bg-amber-100 text-amber-700",
  ACTIVE: "bg-emerald-100 text-emerald-700",
  CLOSED: "bg-slate-200 text-slate-600",
  LOST: "bg-rose-100 text-rose-700",
  AVAILABLE: "bg-emerald-100 text-emerald-700",
  PENDING: "bg-amber-100 text-amber-700",
  SOLD: "bg-slate-200 text-slate-600",
  RENTED: "bg-sky-100 text-sky-700",
  OFF_MARKET: "bg-rose-100 text-rose-700",
  BUYER: "bg-sky-100 text-sky-700",
  SELLER: "bg-purple-100 text-purple-700",
  RENTER: "bg-teal-100 text-teal-700",
  LANDLORD: "bg-indigo-100 text-indigo-700",
  SALE: "bg-brand-100 text-brand-700",
  RENT: "bg-teal-100 text-teal-700",
  LOW: "bg-slate-100 text-slate-600",
  MEDIUM: "bg-amber-100 text-amber-700",
  HIGH: "bg-rose-100 text-rose-700",
  NEW: "bg-slate-200 text-slate-600",
  CONTACTED: "bg-sky-100 text-sky-700",
  NEGOTIATION: "bg-amber-100 text-amber-700",
  UNDER_CONTRACT: "bg-purple-100 text-purple-700",
  CLOSED_WON: "bg-emerald-100 text-emerald-700",
  CLOSED_LOST: "bg-rose-100 text-rose-700",
  EXPIRED: "bg-slate-200 text-slate-600",
  TERMINATED: "bg-rose-100 text-rose-700",
  PAID: "bg-emerald-100 text-emerald-700",
  UNPAID: "bg-amber-100 text-amber-700",
  AWAITING_CONFIRMATION: "bg-indigo-100 text-indigo-700",
  PAYMENT_PROOF: "bg-emerald-100 text-emerald-700",
  PER_UNIT: "bg-sky-100 text-sky-700",
  PERCENT: "bg-purple-100 text-purple-700",
  CASH: "bg-slate-100 text-slate-600",
  BANK_TRANSFER: "bg-sky-100 text-sky-700",
  CARD: "bg-purple-100 text-purple-700",
  ELECTRICITY: "bg-amber-100 text-amber-700",
  WATER: "bg-sky-100 text-sky-700",
  GAS: "bg-orange-100 text-orange-700",
  HEATING: "bg-rose-100 text-rose-700",
  INTERNET: "bg-indigo-100 text-indigo-700",
  TRASH: "bg-slate-100 text-slate-600",
  CONTRACT: "bg-brand-100 text-brand-700",
  ID: "bg-purple-100 text-purple-700",
  INSURANCE: "bg-teal-100 text-teal-700",
  INSPECTION: "bg-amber-100 text-amber-700",
  INVOICE: "bg-sky-100 text-sky-700",
};

export default function Badge({ value }: { value: string }) {
  const { tEnum } = useLanguage();
  const classes = COLOR_MAP[value] || "bg-slate-100 text-slate-600";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${classes}`}>
      {tEnum(value)}
    </span>
  );
}
