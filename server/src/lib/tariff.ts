export interface TariffComponentInput {
  name: string;
  nameRu?: string | null;
  calcType: string; // PER_UNIT | FIXED | PERCENT
  rate: number;
  sortOrder: number;
}

export interface CalculatedLine {
  name: string;
  nameRu: string | null;
  calcType: string;
  rate: number;
  quantity: number | null;
  amount: number;
  sortOrder: number;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Turns a provider's tariff components into concrete bill lines.
 *
 * Components are applied in `sortOrder`, and each type reads differently:
 *   PER_UNIT — rate × consumption (e.g. energy at 0.12/kWh, delivery at 0.04/kWh)
 *   FIXED    — a flat charge, consumption-independent (e.g. a 5.00 standing fee)
 *   PERCENT  — rate% of the running subtotal of every line before it
 *              (e.g. a 2% commission applied on top of energy + delivery)
 *
 * Because PERCENT reads the running subtotal, ordering is meaningful: a
 * commission placed after delivery includes delivery in its base, one placed
 * before it does not.
 */
export function calculateBillLines(components: TariffComponentInput[], consumption: number): CalculatedLine[] {
  const ordered = [...components].sort((a, b) => a.sortOrder - b.sortOrder);
  const lines: CalculatedLine[] = [];
  let runningTotal = 0;

  for (const component of ordered) {
    let amount = 0;
    let quantity: number | null = null;

    if (component.calcType === "PER_UNIT") {
      quantity = consumption;
      amount = component.rate * consumption;
    } else if (component.calcType === "FIXED") {
      amount = component.rate;
    } else if (component.calcType === "PERCENT") {
      quantity = round2(runningTotal); // the base the percentage was taken from
      amount = (runningTotal * component.rate) / 100;
    }

    amount = round2(amount);
    runningTotal = round2(runningTotal + amount);

    lines.push({
      name: component.name,
      nameRu: component.nameRu ?? null,
      calcType: component.calcType,
      rate: component.rate,
      quantity,
      amount,
      sortOrder: component.sortOrder,
    });
  }

  return lines;
}

export function sumLines(lines: { amount: number }[]): number {
  return round2(lines.reduce((sum, line) => sum + line.amount, 0));
}
