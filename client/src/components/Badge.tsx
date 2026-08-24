import { labelize } from "../utils/format";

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
};

export default function Badge({ value }: { value: string }) {
  const classes = COLOR_MAP[value] || "bg-slate-100 text-slate-600";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${classes}`}>
      {labelize(value)}
    </span>
  );
}
