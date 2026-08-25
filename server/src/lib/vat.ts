import { prisma } from "./prisma";

export interface VatableLine {
  name: string;
  nameRu?: string | null;
  calcType: string;
  rate: number;
  quantity?: number | null;
  amount: number;
  sortOrder: number;
}

/** Whether the InternalCompany that owns the given unit is a VAT payer. */
export async function resolvePropertyVatPayer(propertyId: string): Promise<boolean> {
  const property = await prisma.property.findUnique({
    where: { id: propertyId },
    select: { company: { select: { vatPayer: true } } },
  });
  return property?.company.vatPayer ?? false;
}

/**
 * Appends a frozen 20% VAT line on top of the given charge lines/amount when
 * the owning company is a VAT payer — the standard Ukrainian rule: a VAT
 * payer must itemize and charge 20% ПДВ on what it re-bills; a non-payer
 * charges the amount as-is with no VAT line.
 */
export function applyVat(lines: VatableLine[], amount: number, vatPayer: boolean): { lines: VatableLine[]; amount: number } {
  if (!vatPayer) return { lines, amount };
  const vatAmount = Math.round(amount * 0.2 * 100) / 100;
  const vatLine: VatableLine = {
    name: "VAT (20%)",
    nameRu: "ПДВ (20%)",
    calcType: "PERCENT",
    rate: 20,
    quantity: amount,
    amount: vatAmount,
    sortOrder: lines.length,
  };
  return { lines: [...lines, vatLine], amount: amount + vatAmount };
}
