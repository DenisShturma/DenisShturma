export interface AllocatableUnit {
  id: string;
  title: string;
  areaSqm: number | null;
}

export interface UnitShare {
  propertyId: string;
  amount: number;
  shareInfo: string;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Splits a building-level bill total across its units.
 *
 * BY_AREA — proportional to each unit's floor area, the standard practice for
 * a shared meter in a Ukrainian business center or market row (an 82 m² shop
 * in a 640 m² building carries 12.8% of the bill). Every unit must have an
 * area on record, otherwise the caller should fall back to EQUAL.
 *
 * EQUAL — a flat 1/N split.
 *
 * Rounding: shares are rounded to kopiykas and the residual cent goes to the
 * largest share, so the children always sum exactly to the parent total.
 */
export function allocateBill(total: number, units: AllocatableUnit[], method: "BY_AREA" | "EQUAL"): UnitShare[] {
  if (units.length === 0) return [];

  let shares: UnitShare[];

  if (method === "BY_AREA") {
    const missing = units.filter((u) => u.areaSqm == null || u.areaSqm <= 0);
    if (missing.length > 0) {
      throw new AllocationError(
        `Cannot allocate by area: ${missing.map((u) => u.title).join(", ")} ${
          missing.length === 1 ? "has" : "have"
        } no floor area on record`
      );
    }
    const totalArea = units.reduce((sum, u) => sum + (u.areaSqm as number), 0);
    shares = units.map((unit) => {
      const fraction = (unit.areaSqm as number) / totalArea;
      return {
        propertyId: unit.id,
        amount: round2(total * fraction),
        shareInfo: `${unit.areaSqm} m² / ${round2(totalArea)} m² (${(fraction * 100).toFixed(1)}%)`,
      };
    });
  } else {
    const each = round2(total / units.length);
    shares = units.map((unit) => ({
      propertyId: unit.id,
      amount: each,
      shareInfo: `1/${units.length} (${(100 / units.length).toFixed(1)}%)`,
    }));
  }

  // Push the rounding residue onto the largest share so the sum is exact.
  const allocated = round2(shares.reduce((sum, s) => sum + s.amount, 0));
  const residue = round2(total - allocated);
  if (residue !== 0) {
    const largest = shares.reduce((max, s) => (s.amount > max.amount ? s : max), shares[0]);
    largest.amount = round2(largest.amount + residue);
  }

  return shares;
}

export class AllocationError extends Error {}
